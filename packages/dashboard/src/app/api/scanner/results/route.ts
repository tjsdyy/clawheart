import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { initSchema } from '@/lib/schema'
import { maybeSeed } from '@/lib/seed'

initSchema()
maybeSeed()

export async function GET(request: NextRequest) {
  const db = getDb()
  const sp = request.nextUrl.searchParams

  const limit = Math.min(Math.max(parseInt(sp.get('limit') ?? '10', 10) || 10, 1), 100)
  const offset = Math.max(parseInt(sp.get('offset') ?? '0', 10) || 0, 0)

  const rows = db
    .prepare(
      `SELECT id, scan_type, status, target_dir, total_files, files_scanned,
              findings_json, started_at, completed_at, duration_ms
       FROM scan_results
       WHERE status = 'completed'
       ORDER BY completed_at DESC
       LIMIT ? OFFSET ?`,
    )
    .all(limit, offset) as Array<{
    id: string
    scan_type: string
    status: string
    target_dir: string | null
    total_files: number
    files_scanned: number
    findings_json: string | null
    started_at: string | null
    completed_at: string | null
    duration_ms: number | null
  }>

  const results = rows.map((row) => {
    let findings: Array<Record<string, unknown>> = []
    try {
      findings = row.findings_json ? JSON.parse(row.findings_json) : []
      if (!Array.isArray(findings)) findings = []
    } catch {
      findings = []
    }

    return {
      id: row.id,
      scan_type: row.scan_type,
      status: row.status,
      target_dir: row.target_dir,
      total_files: row.total_files ?? 0,
      files_scanned: row.files_scanned ?? 0,
      findings: findings.filter((f) => typeof f === 'object' && f !== null),
      started_at: row.started_at,
      completed_at: row.completed_at,
      duration_ms: row.duration_ms,
    }
  })

  return NextResponse.json(results)
}
