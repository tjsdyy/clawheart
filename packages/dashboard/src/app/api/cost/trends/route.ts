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

  const rows = db
    .prepare(
      `SELECT DATE(timestamp) AS day,
              COALESCE(SUM(cost_usd), 0) AS cost
       FROM api_usage
       WHERE timestamp >= ?
       GROUP BY day
       ORDER BY day ASC`,
    )
    .all(cutoff) as Array<{ day: string; cost: number }>

  const result = rows.map((row) => ({
    date: row.day,
    cost: Math.round(row.cost * 1e6) / 1e6,
  }))

  return NextResponse.json(result)
}
