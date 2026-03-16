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

  // Action counts
  const actionRows = db
    .prepare(
      `SELECT action, COUNT(*) AS cnt
       FROM prompt_guard_logs
       WHERE timestamp >= ?
       GROUP BY action`,
    )
    .all(cutoff) as Array<{ action: string | null; cnt: number }>

  let totalChecked = 0
  let totalBlocked = 0
  let totalFlagged = 0
  for (const row of actionRows) {
    totalChecked += row.cnt
    if (row.action === 'blocked') totalBlocked = row.cnt
    else if (row.action === 'flagged') totalFlagged = row.cnt
  }

  const blockRate = totalChecked > 0 ? Math.round((totalBlocked / totalChecked) * 10000) / 10000 : 0

  // Attack type distribution
  const typeRows = db
    .prepare(
      `SELECT COALESCE(attack_type, 'unknown') AS atype, COUNT(*) AS cnt
       FROM prompt_guard_logs
       WHERE timestamp >= ?
       GROUP BY attack_type
       ORDER BY cnt DESC`,
    )
    .all(cutoff) as Array<{ atype: string; cnt: number }>

  const attackTypeDistribution: Record<string, number> = {}
  for (const row of typeRows) {
    attackTypeDistribution[row.atype] = row.cnt
  }

  // Severity distribution
  const severityRows = db
    .prepare(
      `SELECT COALESCE(severity, 'unknown') AS sev, COUNT(*) AS cnt
       FROM prompt_guard_logs
       WHERE timestamp >= ?
       GROUP BY severity
       ORDER BY cnt DESC`,
    )
    .all(cutoff) as Array<{ sev: string; cnt: number }>

  const severityDistribution: Record<string, number> = {}
  for (const row of severityRows) {
    severityDistribution[row.sev] = row.cnt
  }

  // Daily trend
  const trendRows = db
    .prepare(
      `SELECT DATE(timestamp) AS day, action, COUNT(*) AS cnt
       FROM prompt_guard_logs
       WHERE timestamp >= ?
       GROUP BY day, action
       ORDER BY day ASC`,
    )
    .all(cutoff) as Array<{ day: string; action: string | null; cnt: number }>

  const dailyMap: Record<string, { blocked: number; flagged: number; allowed: number }> = {}
  for (const row of trendRows) {
    if (!dailyMap[row.day]) {
      dailyMap[row.day] = { blocked: 0, flagged: 0, allowed: 0 }
    }
    const actionVal = row.action ?? 'allowed'
    if (actionVal in dailyMap[row.day]) {
      dailyMap[row.day][actionVal as 'blocked' | 'flagged' | 'allowed'] = row.cnt
    }
  }

  const dailyTrend = Object.entries(dailyMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, counts]) => ({ date, ...counts }))

  return NextResponse.json({
    total_checked: totalChecked,
    total_blocked: totalBlocked,
    total_flagged: totalFlagged,
    block_rate: blockRate,
    attack_type_distribution: attackTypeDistribution,
    severity_distribution: severityDistribution,
    daily_trend: dailyTrend,
  })
}
