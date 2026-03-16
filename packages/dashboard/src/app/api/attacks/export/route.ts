import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { initSchema } from '@/lib/schema'
import { maybeSeed } from '@/lib/seed'

initSchema()
maybeSeed()

export async function GET(request: NextRequest) {
  const db = getDb()
  const sp = request.nextUrl.searchParams

  const format = sp.get('format') === 'csv' ? 'csv' : 'json'
  const days = Math.min(Math.max(parseInt(sp.get('days') ?? '30', 10) || 30, 1), 365)
  const cutoff = new Date(Date.now() - days * 86400_000).toISOString()

  // Gather all attacks from prompt_guard_logs
  const rows = db
    .prepare(
      `SELECT id, timestamp, source, attack_type, severity,
              input_text, matched_rule, action, details
       FROM prompt_guard_logs
       WHERE timestamp >= ? AND action IN ('blocked', 'flagged')
       ORDER BY timestamp DESC`,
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

  const attacks: Array<Record<string, unknown>> = rows.map((row) => ({
    id: row.id,
    timestamp: row.timestamp,
    source: row.source,
    attack_type: row.attack_type,
    severity: row.severity,
    input_text: row.input_text,
    matched_rule: row.matched_rule,
    action: row.action,
    details: row.details,
  }))

  // Also gather scan findings
  const scanRows = db
    .prepare(
      `SELECT completed_at, findings_json FROM scan_results
       WHERE status = 'completed' AND completed_at >= ?`,
    )
    .all(cutoff) as Array<{ completed_at: string | null; findings_json: string | null }>

  for (const sr of scanRows) {
    let findings: Array<Record<string, unknown>> = []
    try {
      findings = sr.findings_json ? JSON.parse(sr.findings_json) : []
      if (!Array.isArray(findings)) findings = []
    } catch {
      findings = []
    }

    for (const f of findings) {
      if (typeof f !== 'object' || f === null) continue
      attacks.push({
        id: null,
        timestamp: sr.completed_at,
        source: `scan:${f.file_path ?? '?'}`,
        attack_type: f.category ?? 'unknown',
        severity: f.severity ?? 'low',
        input_text: f.matched_text ?? '',
        matched_rule: f.pattern_name ?? '',
        action: 'detected',
        details: f.description ?? '',
      })
    }
  }

  // Sort combined results by timestamp descending
  attacks.sort((a, b) => {
    const ta = String(a.timestamp ?? '')
    const tb = String(b.timestamp ?? '')
    return tb.localeCompare(ta)
  })

  // Return based on format
  if (format === 'csv') {
    const fields = [
      'id',
      'timestamp',
      'source',
      'attack_type',
      'severity',
      'input_text',
      'matched_rule',
      'action',
      'details',
    ]

    const escapeCsv = (val: unknown): string => {
      const s = String(val ?? '')
      if (s.includes(',') || s.includes('"') || s.includes('\n')) {
        return `"${s.replace(/"/g, '""')}"`
      }
      return s
    }

    const lines: string[] = [fields.join(',')]
    for (const attack of attacks) {
      lines.push(fields.map((f) => escapeCsv(attack[f])).join(','))
    }

    return new NextResponse(lines.join('\n'), {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': 'attachment; filename=attacks.csv',
      },
    })
  }

  // Default: JSON
  return NextResponse.json(attacks)
}
