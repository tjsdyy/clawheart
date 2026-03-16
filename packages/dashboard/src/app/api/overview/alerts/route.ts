import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import { getDb } from '@/lib/db'
import { initSchema } from '@/lib/schema'
import { maybeSeed } from '@/lib/seed'

initSchema()
maybeSeed()

/** Check current spending against budget limits. */
function checkBudget() {
  const db = getDb()

  const budgetRows = db
    .prepare('SELECT key, value FROM budget_config')
    .all() as Array<{ key: string; value: string }>
  const cfg: Record<string, string> = {}
  for (const r of budgetRows) cfg[r.key] = r.value

  const dailyLimit = cfg.daily_limit ? parseFloat(cfg.daily_limit) : null
  const monthlyLimit = cfg.monthly_limit ? parseFloat(cfg.monthly_limit) : null
  const alertThreshold = parseFloat(cfg.alert_threshold ?? '0.8')

  const today = new Date().toISOString().slice(0, 10)
  const monthStart = new Date().toISOString().slice(0, 7) + '-01'

  const dailyRow = db
    .prepare('SELECT COALESCE(SUM(cost_usd), 0) AS total FROM api_usage WHERE timestamp >= ?')
    .get(today) as { total: number }
  const dailySpend = Math.round(dailyRow.total * 1e6) / 1e6

  const monthlyRow = db
    .prepare('SELECT COALESCE(SUM(cost_usd), 0) AS total FROM api_usage WHERE timestamp >= ?')
    .get(monthStart) as { total: number }
  const monthlySpend = Math.round(monthlyRow.total * 1e6) / 1e6

  function status(spend: number, limit: number | null): string {
    if (limit === null) return 'ok'
    if (spend >= limit) return 'exceeded'
    if (spend >= limit * alertThreshold) return 'warning'
    return 'ok'
  }

  return {
    daily_spend: dailySpend,
    monthly_spend: monthlySpend,
    daily_limit: dailyLimit,
    monthly_limit: monthlyLimit,
    daily_status: status(dailySpend, dailyLimit),
    monthly_status: status(monthlySpend, monthlyLimit),
    alert_threshold: alertThreshold,
  }
}

export async function GET(request: NextRequest) {
  const db = getDb()
  const limitParam = request.nextUrl.searchParams.get('limit')
  const limit = limitParam ? Math.min(Math.max(parseInt(limitParam, 10) || 10, 1), 100) : 10

  const alerts: Array<{
    id: string
    type: string
    severity: string
    message: string
    timestamp: string
  }> = []

  // 1. Critical / high scan findings from the most recent completed scan
  const scanRow = db
    .prepare(
      `SELECT id, findings_json, completed_at
       FROM scan_results
       WHERE status = 'completed'
       ORDER BY completed_at DESC
       LIMIT 1`,
    )
    .get() as { id: string; findings_json: string | null; completed_at: string | null } | undefined

  if (scanRow) {
    const completedAt = scanRow.completed_at ?? new Date().toISOString()
    let findings: Array<Record<string, unknown>> = []
    try {
      findings = scanRow.findings_json ? JSON.parse(scanRow.findings_json) : []
    } catch {
      // ignore
    }

    for (const f of findings) {
      if (typeof f !== 'object' || f === null) continue
      const severity = String(f.severity ?? 'low')
      if (severity !== 'critical' && severity !== 'high') continue
      alerts.push({
        id: randomUUID(),
        type: 'scan_finding',
        severity,
        message: `${severity.toUpperCase()} finding in ${f.file_path ?? '?'}: ${f.pattern_name ?? 'unknown'} (${f.category ?? ''})`,
        timestamp: completedAt,
      })
    }
  }

  // 2. Budget warnings
  const budgetStatus = checkBudget()
  const now = new Date().toISOString()

  if (budgetStatus.daily_status === 'exceeded') {
    alerts.push({
      id: randomUUID(),
      type: 'budget',
      severity: 'critical',
      message: `Daily budget exceeded: $${budgetStatus.daily_spend.toFixed(4)} / $${budgetStatus.daily_limit!.toFixed(2)}`,
      timestamp: now,
    })
  } else if (budgetStatus.daily_status === 'warning') {
    alerts.push({
      id: randomUUID(),
      type: 'budget',
      severity: 'high',
      message: `Daily budget warning: $${budgetStatus.daily_spend.toFixed(4)} / $${budgetStatus.daily_limit!.toFixed(2)}`,
      timestamp: now,
    })
  }

  if (budgetStatus.monthly_status === 'exceeded') {
    alerts.push({
      id: randomUUID(),
      type: 'budget',
      severity: 'critical',
      message: `Monthly budget exceeded: $${budgetStatus.monthly_spend.toFixed(4)} / $${budgetStatus.monthly_limit!.toFixed(2)}`,
      timestamp: now,
    })
  } else if (budgetStatus.monthly_status === 'warning') {
    alerts.push({
      id: randomUUID(),
      type: 'budget',
      severity: 'high',
      message: `Monthly budget warning: $${budgetStatus.monthly_spend.toFixed(4)} / $${budgetStatus.monthly_limit!.toFixed(2)}`,
      timestamp: now,
    })
  }

  // 3. Recent prompt blocks
  const blockRows = db
    .prepare(
      `SELECT id, timestamp, attack_type, severity, source
       FROM prompt_guard_logs
       WHERE action = 'blocked'
       ORDER BY timestamp DESC
       LIMIT ?`,
    )
    .all(limit) as Array<{
    id: number
    timestamp: string | null
    attack_type: string | null
    severity: string | null
    source: string | null
  }>

  for (const row of blockRows) {
    alerts.push({
      id: String(row.id),
      type: 'prompt_block',
      severity: row.severity ?? 'medium',
      message: `Prompt blocked: ${row.attack_type ?? 'unknown'} attack from ${row.source ?? 'unknown source'}`,
      timestamp: row.timestamp ?? now,
    })
  }

  // Sort by timestamp descending, then cap at limit
  alerts.sort((a, b) => b.timestamp.localeCompare(a.timestamp))

  return NextResponse.json(alerts.slice(0, limit))
}
