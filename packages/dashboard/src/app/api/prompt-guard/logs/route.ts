import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { initSchema } from '@/lib/schema'
import { maybeSeed } from '@/lib/seed'

initSchema()
maybeSeed()

export async function GET(request: NextRequest) {
  const db = getDb()
  const sp = request.nextUrl.searchParams

  const limit = Math.min(Math.max(parseInt(sp.get('limit') ?? '50', 10) || 50, 1), 500)
  const offset = Math.max(parseInt(sp.get('offset') ?? '0', 10) || 0, 0)
  const severity = sp.get('severity')
  const attackType = sp.get('attack_type')
  const action = sp.get('action')
  const searchTerm = sp.get('search')

  const conditions: string[] = []
  const params: unknown[] = []

  if (severity) {
    conditions.push('severity = ?')
    params.push(severity)
  }

  if (attackType) {
    conditions.push('attack_type = ?')
    params.push(attackType)
  }

  if (action) {
    conditions.push('action = ?')
    params.push(action)
  }

  if (searchTerm) {
    conditions.push(
      '(input_text LIKE ? OR matched_rule LIKE ? OR details LIKE ? OR source LIKE ?)',
    )
    const likeTerm = `%${searchTerm}%`
    params.push(likeTerm, likeTerm, likeTerm, likeTerm)
  }

  const where = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : ''

  params.push(limit, offset)

  const rows = db
    .prepare(
      `SELECT id, timestamp, source, attack_type, severity,
              input_text, matched_rule, action, details
       FROM prompt_guard_logs
       ${where}
       ORDER BY timestamp DESC
       LIMIT ? OFFSET ?`,
    )
    .all(...params) as Array<{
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

  return NextResponse.json(rows)
}
