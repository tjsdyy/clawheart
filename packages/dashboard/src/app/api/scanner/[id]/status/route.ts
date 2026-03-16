import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { initSchema } from '@/lib/schema'
import { maybeSeed } from '@/lib/seed'

initSchema()
maybeSeed()

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const db = getDb()

  const row = db
    .prepare(
      `SELECT id, status, total_files, files_scanned
       FROM scan_results WHERE id = ?`,
    )
    .get(id) as {
    id: string
    status: string
    total_files: number
    files_scanned: number
  } | undefined

  if (!row) {
    return NextResponse.json(
      { error: `Scan '${id}' not found` },
      { status: 404 },
    )
  }

  const progress =
    row.total_files > 0 ? row.files_scanned / row.total_files : row.status === 'completed' ? 1.0 : 0.0

  return NextResponse.json({
    id: row.id,
    status: row.status,
    total_files: row.total_files,
    files_scanned: row.files_scanned,
    progress: Math.round(progress * 100) / 100,
  })
}
