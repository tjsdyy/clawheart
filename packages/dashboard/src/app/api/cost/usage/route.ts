import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { initSchema } from '@/lib/schema'
import { maybeSeed } from '@/lib/seed'

initSchema()
maybeSeed()

const COLUMN_MAP: Record<string, string> = {
  skill: 'skill_name',
  model: 'model',
  session: 'session_id',
  day: 'DATE(timestamp)',
}

export async function GET(request: NextRequest) {
  const db = getDb()
  const sp = request.nextUrl.searchParams

  const groupBy = sp.get('group_by') ?? 'skill'
  const days = Math.min(Math.max(parseInt(sp.get('days') ?? '30', 10) || 30, 1), 365)

  const col = COLUMN_MAP[groupBy] ?? 'skill_name'
  const cutoff = new Date(Date.now() - days * 86400_000).toISOString()

  // We must use string interpolation for the column name since it's not a value.
  // The column name is validated against COLUMN_MAP so this is safe.
  const rows = db
    .prepare(
      `SELECT ${col} AS group_key,
              COALESCE(SUM(cost_usd), 0) AS total_cost,
              COALESCE(SUM(input_tokens), 0) AS total_input_tokens,
              COALESCE(SUM(output_tokens), 0) AS total_output_tokens,
              COUNT(*) AS count
       FROM api_usage
       WHERE timestamp >= ?
       GROUP BY ${col}
       ORDER BY total_cost DESC`,
    )
    .all(cutoff) as Array<{
    group_key: string | null
    total_cost: number
    total_input_tokens: number
    total_output_tokens: number
    count: number
  }>

  const result = rows.map((row) => ({
    group_key: row.group_key ?? 'unknown',
    name: row.group_key ?? 'unknown',
    total_cost: Math.round(row.total_cost * 1e6) / 1e6,
    total_input_tokens: row.total_input_tokens,
    total_output_tokens: row.total_output_tokens,
    total_tokens: row.total_input_tokens + row.total_output_tokens,
    request_count: row.count,
    count: row.count,
  }))

  return NextResponse.json(result)
}
