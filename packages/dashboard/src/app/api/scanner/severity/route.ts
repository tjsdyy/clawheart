import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { initSchema } from '@/lib/schema'
import { maybeSeed } from '@/lib/seed'

initSchema()
maybeSeed()

export async function GET() {
  const db = getDb()

  const row = db
    .prepare(
      `SELECT findings_json FROM scan_results
       WHERE status = 'completed'
       ORDER BY completed_at DESC
       LIMIT 1`,
    )
    .get() as { findings_json: string | null } | undefined

  const counts: Record<string, number> = { critical: 0, high: 0, medium: 0, low: 0 }

  if (row?.findings_json) {
    try {
      const findings = JSON.parse(row.findings_json)
      if (Array.isArray(findings)) {
        for (const f of findings) {
          if (typeof f === 'object' && f !== null) {
            const severity = (typeof f.severity === 'string' ? f.severity : 'low').toLowerCase()
            if (severity in counts) {
              counts[severity]++
            }
          }
        }
      }
    } catch {
      // ignore
    }
  }

  return NextResponse.json(counts)
}
