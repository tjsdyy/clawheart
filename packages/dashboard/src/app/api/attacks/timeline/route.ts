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

  // Prompt-guard attacks by day and severity
  const guardRows = db
    .prepare(
      `SELECT DATE(timestamp) AS day, severity, COUNT(*) AS cnt
       FROM prompt_guard_logs
       WHERE timestamp >= ? AND action IN ('blocked', 'flagged')
       GROUP BY day, severity
       ORDER BY day ASC`,
    )
    .all(cutoff) as Array<{ day: string; severity: string | null; cnt: number }>

  const dailyMap: Record<string, Record<string, number>> = {}
  for (const row of guardRows) {
    if (!dailyMap[row.day]) {
      dailyMap[row.day] = { critical: 0, high: 0, medium: 0, low: 0 }
    }
    const sev = (row.severity ?? 'low').toLowerCase()
    if (sev in dailyMap[row.day]) {
      dailyMap[row.day][sev] += row.cnt
    }
  }

  // Add scan findings by completed_at date
  const scanRows = db
    .prepare(
      `SELECT DATE(completed_at) AS day, findings_json
       FROM scan_results
       WHERE status = 'completed' AND completed_at >= ?`,
    )
    .all(cutoff) as Array<{ day: string | null; findings_json: string | null }>

  for (const sr of scanRows) {
    if (!sr.day) continue
    let findings: Array<Record<string, unknown>> = []
    try {
      findings = sr.findings_json ? JSON.parse(sr.findings_json) : []
      if (!Array.isArray(findings)) findings = []
    } catch {
      findings = []
    }

    if (!dailyMap[sr.day]) {
      dailyMap[sr.day] = { critical: 0, high: 0, medium: 0, low: 0 }
    }

    for (const f of findings) {
      if (typeof f === 'object' && f !== null) {
        const sev = (typeof f.severity === 'string' ? f.severity : 'low').toLowerCase()
        if (sev in dailyMap[sr.day]) {
          dailyMap[sr.day][sev]++
        }
      }
    }
  }

  const timeline = Object.entries(dailyMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, counts]) => ({
      date,
      critical: counts.critical,
      high: counts.high,
      medium: counts.medium,
      low: counts.low,
    }))

  return NextResponse.json(timeline)
}
