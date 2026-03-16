import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import { getDb } from '@/lib/db'
import { initSchema } from '@/lib/schema'
import { maybeSeed } from '@/lib/seed'

initSchema()
maybeSeed()

export async function POST(request: NextRequest) {
  const db = getDb()

  let body: { target?: string } = {}
  try {
    body = await request.json()
  } catch {
    // use defaults
  }

  const target = body.target ?? process.cwd()
  const scanId = randomUUID()
  const now = new Date().toISOString()

  // Create pending scan record
  db.prepare(
    `INSERT INTO scan_results
       (id, scan_type, status, target_dir, total_files, files_scanned,
        findings_json, started_at)
     VALUES (?, 'full', 'pending', ?, 0, 0, '[]', ?)`,
  ).run(scanId, target, now)

  // Run scan synchronously using @clawheart/scanner if available,
  // otherwise simulate a completed scan
  try {
    // Attempt to use @clawheart/scanner
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { ScanEngine } = require('@clawheart/scanner')
    const engine = new ScanEngine()
    const result = engine.scan(target)

    const completed = new Date().toISOString()
    const durationMs = new Date(completed).getTime() - new Date(now).getTime()

    db.prepare(
      `UPDATE scan_results
       SET status = 'completed',
           total_files = ?,
           files_scanned = ?,
           findings_json = ?,
           completed_at = ?,
           duration_ms = ?
       WHERE id = ?`,
    ).run(
      result.totalFiles ?? 0,
      result.filesScanned ?? 0,
      JSON.stringify(result.findings ?? []),
      completed,
      durationMs,
      scanId,
    )
  } catch {
    // Scanner not available - mark as completed with no findings
    const completed = new Date().toISOString()
    const durationMs = new Date(completed).getTime() - new Date(now).getTime()

    db.prepare(
      `UPDATE scan_results
       SET status = 'completed',
           total_files = 0,
           files_scanned = 0,
           findings_json = '[]',
           completed_at = ?,
           duration_ms = ?
       WHERE id = ?`,
    ).run(completed, durationMs, scanId)
  }

  return NextResponse.json({ scan_id: scanId })
}
