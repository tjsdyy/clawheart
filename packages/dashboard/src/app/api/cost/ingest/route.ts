import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { initSchema } from '@/lib/schema'
import { maybeSeed } from '@/lib/seed'

initSchema()
maybeSeed()

/**
 * POST /api/cost/ingest
 *
 * Accept gateway usage reports. Inserts one or more records into api_usage.
 *
 * Body (single record):
 * { session_id, skill_name, model, input_tokens, output_tokens, cost_usd, timestamp }
 *
 * Body (batch):
 * { records: [{ session_id, ... }, ...] }
 */
export async function POST(request: NextRequest) {
  const db = getDb()

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  // Normalise to an array of records
  let records: Array<Record<string, unknown>>
  if (Array.isArray(body.records)) {
    records = body.records as Array<Record<string, unknown>>
  } else {
    records = [body]
  }

  const insert = db.prepare(
    `INSERT INTO api_usage
       (session_id, skill_name, model, input_tokens, output_tokens, cost_usd, timestamp)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )

  const insertMany = db.transaction((recs: Array<Record<string, unknown>>) => {
    let count = 0
    for (const rec of recs) {
      insert.run(
        rec.session_id ?? null,
        rec.skill_name ?? null,
        rec.model ?? null,
        typeof rec.input_tokens === 'number' ? rec.input_tokens : 0,
        typeof rec.output_tokens === 'number' ? rec.output_tokens : 0,
        typeof rec.cost_usd === 'number' ? rec.cost_usd : 0,
        rec.timestamp ?? new Date().toISOString(),
      )
      count++
    }
    return count
  })

  const inserted = insertMany(records)

  return NextResponse.json({ inserted })
}
