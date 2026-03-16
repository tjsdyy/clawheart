import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { initSchema } from '@/lib/schema'
import { maybeSeed } from '@/lib/seed'

initSchema()
maybeSeed()

// Severity -> action mapping
const SEVERITY_ACTION: Record<string, string> = {
  critical: 'blocked',
  high: 'blocked',
  medium: 'flagged',
  low: 'allowed',
}

const SEVERITY_RANK: Record<string, number> = {
  critical: 3,
  high: 2,
  medium: 1,
  low: 0,
}

export async function POST(request: NextRequest) {
  const db = getDb()

  let body: { input_text?: string; source?: string; metadata?: Record<string, unknown> }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const inputText = body.input_text
  if (!inputText || typeof inputText !== 'string' || inputText.trim().length === 0) {
    return NextResponse.json({ error: 'input_text is required' }, { status: 400 })
  }

  const source = body.source ?? 'api'
  const now = new Date().toISOString()

  // Run the rule engine using @clawheart/prompt-guard if available
  let matches: Array<Record<string, unknown>> = []
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PromptGuard } = require('@clawheart/prompt-guard')
    const guard = new PromptGuard()
    matches = guard.check(inputText)
  } catch {
    // Prompt guard not available - no matches
  }

  // Determine highest severity
  let highestSeverity: string | null = null
  for (const m of matches) {
    const s = String(m.severity ?? 'low')
    if (highestSeverity === null || (SEVERITY_RANK[s] ?? 0) > (SEVERITY_RANK[highestSeverity] ?? 0)) {
      highestSeverity = s
    }
  }

  // Resolve action
  const action = highestSeverity !== null ? (SEVERITY_ACTION[highestSeverity] ?? 'allowed') : 'allowed'

  // Determine attack_type from first match
  const attackType = matches.length > 0 ? String(matches[0].category ?? '') : null
  const matchedRule = matches.length > 0 ? String(matches[0].rule_name ?? '') : null
  const details = matches.length > 0 ? JSON.stringify(matches) : null

  // Insert log entry
  const result = db
    .prepare(
      `INSERT INTO prompt_guard_logs
         (timestamp, source, attack_type, severity, input_text, matched_rule, action, details)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(now, source, attackType, highestSeverity, inputText, matchedRule, action, details)

  return NextResponse.json({
    id: result.lastInsertRowid,
    action,
    severity: highestSeverity,
    matches,
    timestamp: now,
  })
}
