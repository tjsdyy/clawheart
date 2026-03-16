import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { initSchema } from '@/lib/schema'
import { maybeSeed } from '@/lib/seed'

initSchema()
maybeSeed()

function getSpend(db: ReturnType<typeof getDb>) {
  const today = new Date().toISOString().slice(0, 10)
  const monthStart = new Date().toISOString().slice(0, 7) + '-01'

  const dailyRow = db
    .prepare('SELECT COALESCE(SUM(cost_usd), 0) AS total FROM api_usage WHERE timestamp >= ?')
    .get(today + 'T00:00:00') as { total: number }

  const monthlyRow = db
    .prepare('SELECT COALESCE(SUM(cost_usd), 0) AS total FROM api_usage WHERE timestamp >= ?')
    .get(monthStart + 'T00:00:00') as { total: number }

  return {
    current_daily_spend: Math.round(dailyRow.total * 10000) / 10000,
    current_monthly_spend: Math.round(monthlyRow.total * 10000) / 10000,
  }
}

export async function GET() {
  const db = getDb()

  const rows = db
    .prepare('SELECT key, value FROM budget_config')
    .all() as Array<{ key: string; value: string }>

  const cfg: Record<string, string> = {}
  for (const r of rows) cfg[r.key] = r.value

  const spend = getSpend(db)

  return NextResponse.json({
    daily_limit: cfg.daily_limit ? parseFloat(cfg.daily_limit) : null,
    monthly_limit: cfg.monthly_limit ? parseFloat(cfg.monthly_limit) : null,
    alert_threshold: parseFloat(cfg.alert_threshold ?? '0.8'),
    ...spend,
  })
}

export async function PUT(request: NextRequest) {
  const db = getDb()

  let body: { daily_limit?: number | null; monthly_limit?: number | null; alert_threshold?: number } = {}
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const pairs: [string, string | null][] = [
    ['daily_limit', body.daily_limit != null ? String(body.daily_limit) : null],
    ['monthly_limit', body.monthly_limit != null ? String(body.monthly_limit) : null],
    ['alert_threshold', String(body.alert_threshold ?? 0.8)],
  ]

  const upsert = db.prepare(
    `INSERT INTO budget_config (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  )
  const del = db.prepare('DELETE FROM budget_config WHERE key = ?')

  for (const [key, value] of pairs) {
    if (value !== null) {
      upsert.run(key, value)
    } else {
      del.run(key)
    }
  }

  // Return updated config
  const rows = db
    .prepare('SELECT key, value FROM budget_config')
    .all() as Array<{ key: string; value: string }>

  const cfg: Record<string, string> = {}
  for (const r of rows) cfg[r.key] = r.value

  const spend = getSpend(db)

  return NextResponse.json({
    daily_limit: cfg.daily_limit ? parseFloat(cfg.daily_limit) : null,
    monthly_limit: cfg.monthly_limit ? parseFloat(cfg.monthly_limit) : null,
    alert_threshold: parseFloat(cfg.alert_threshold ?? '0.8'),
    ...spend,
  })
}
