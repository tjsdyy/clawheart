import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { initSchema } from '@/lib/schema'
import { maybeSeed } from '@/lib/seed'

initSchema()
maybeSeed()

export async function GET(request: NextRequest) {
  const db = getDb()
  const sp = request.nextUrl.searchParams

  const limit = Math.min(Math.max(parseInt(sp.get('limit') ?? '20', 10) || 20, 1), 100)

  const rows = db
    .prepare(
      `SELECT id, scan_type, status, total_files, findings_json,
              started_at, duration_ms
       FROM scan_results
       ORDER BY started_at DESC
       LIMIT ?`,
    )
    .all(limit) as Array<{
    id: string
    scan_type: string
    status: string
    total_files: number
    findings_json: string | null
    started_at: string | null
    duration_ms: number | null
  }>

  const items = rows.map((row) => {
    let findingsCount = 0
    try {
      const findings = row.findings_json ? JSON.parse(row.findings_json) : []
      if (Array.isArray(findings)) findingsCount = findings.length
    } catch {
      // ignore
    }

    return {
      id: row.id,
      scan_type: row.scan_type,
      status: row.status,
      total_files: row.total_files ?? 0,
      findings_count: findingsCount,
      started_at: row.started_at,
      duration_ms: row.duration_ms,
    }
  })

  return NextResponse.json(items)
}
