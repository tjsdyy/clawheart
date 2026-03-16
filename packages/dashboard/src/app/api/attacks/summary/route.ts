import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { initSchema } from '@/lib/schema'
import { maybeSeed } from '@/lib/seed'

initSchema()
maybeSeed()

export async function GET(request: NextRequest) {
  const db = getDb()
  const sp = request.nextUrl.searchParams

  const days = Math.min(Math.max(parseInt(sp.get('days') ?? '30', 10) || 30, 1), 365)
  const cutoff = new Date(Date.now() - days * 86400_000).toISOString()

  // 1. Prompt-guard attacks (blocked + flagged)
  const guardSeverityRows = db
    .prepare(
      `SELECT severity, COUNT(*) AS cnt
       FROM prompt_guard_logs
       WHERE timestamp >= ? AND action IN ('blocked', 'flagged')
       GROUP BY severity`,
    )
    .all(cutoff) as Array<{ severity: string | null; cnt: number }>

  const severityCounts: Record<string, number> = { critical: 0, high: 0, medium: 0, low: 0 }
  for (const row of guardSeverityRows) {
    const sev = (row.severity ?? 'low').toLowerCase()
    if (sev in severityCounts) {
      severityCounts[sev] += row.cnt
    }
  }

  // 2. Scan findings from scans completed within the date range
  const scanRows = db
    .prepare(
      `SELECT findings_json FROM scan_results
       WHERE status = 'completed' AND completed_at >= ?`,
    )
    .all(cutoff) as Array<{ findings_json: string | null }>

  for (const sr of scanRows) {
    let findings: Array<Record<string, unknown>> = []
    try {
      findings = sr.findings_json ? JSON.parse(sr.findings_json) : []
      if (!Array.isArray(findings)) findings = []
    } catch {
      findings = []
    }
    for (const f of findings) {
      if (typeof f === 'object' && f !== null) {
        const sev = (typeof f.severity === 'string' ? f.severity : 'low').toLowerCase()
        if (sev in severityCounts) severityCounts[sev]++
      }
    }
  }

  const totalAttacks = Object.values(severityCounts).reduce((a, b) => a + b, 0)

  // 3. Top attack types
  const typeRows = db
    .prepare(
      `SELECT COALESCE(attack_type, 'unknown') AS atype, COUNT(*) AS cnt
       FROM prompt_guard_logs
       WHERE timestamp >= ? AND action IN ('blocked', 'flagged')
       GROUP BY atype
       ORDER BY cnt DESC
       LIMIT 10`,
    )
    .all(cutoff) as Array<{ atype: string; cnt: number }>

  const topAttackTypes: Array<{ type: string; count: number }> = typeRows.map((r) => ({
    type: r.atype,
    count: r.cnt,
  }))

  // Also include scan finding categories as attack types
  const categoryCounts: Record<string, number> = {}
  for (const sr of scanRows) {
    let findings: Array<Record<string, unknown>> = []
    try {
      findings = sr.findings_json ? JSON.parse(sr.findings_json) : []
      if (!Array.isArray(findings)) findings = []
    } catch {
      findings = []
    }
    for (const f of findings) {
      if (typeof f === 'object' && f !== null) {
        const cat = typeof f.category === 'string' ? f.category : 'unknown'
        categoryCounts[cat] = (categoryCounts[cat] ?? 0) + 1
      }
    }
  }

  for (const [cat, cnt] of Object.entries(categoryCounts).sort((a, b) => b[1] - a[1])) {
    topAttackTypes.push({ type: `scan:${cat}`, count: cnt })
  }

  // Re-sort and cap at 10
  topAttackTypes.sort((a, b) => b.count - a.count)
  topAttackTypes.splice(10)

  // 4. Recent attacks (most recent prompt-guard blocked/flagged)
  const recentRows = db
    .prepare(
      `SELECT id, timestamp, source, attack_type, severity,
              input_text, matched_rule, action, details
       FROM prompt_guard_logs
       WHERE timestamp >= ? AND action IN ('blocked', 'flagged')
       ORDER BY timestamp DESC
       LIMIT 10`,
    )
    .all(cutoff) as Array<{
    id: number
    timestamp: string | null
    source: string | null
    attack_type: string | null
    severity: string | null
    input_text: string | null
    matched_rule: string | null
    action: string | null
    details: string | null
  }>

  return NextResponse.json({
    total_attacks: totalAttacks,
    critical_count: severityCounts.critical,
    high_count: severityCounts.high,
    medium_count: severityCounts.medium,
    low_count: severityCounts.low,
    top_attack_types: topAttackTypes,
    recent_attacks: recentRows,
  })
}
