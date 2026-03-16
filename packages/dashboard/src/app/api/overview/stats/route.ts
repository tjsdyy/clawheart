import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { initSchema } from '@/lib/schema'
import { maybeSeed } from '@/lib/seed'

initSchema()
maybeSeed()

// Severity deduction table (points lost per finding)
const SEVERITY_DEDUCTIONS: Record<string, number> = {
  critical: 15,
  high: 10,
  medium: 5,
  low: 2,
}

/** Calculate composite security score (0-100) using 4 weighted components. */
function calculateSecurityScore(): number {
  const db = getDb()

  // 1. Scan findings severity (40% weight)
  let scanScore = 100
  const scanRow = db
    .prepare(
      `SELECT findings_json FROM scan_results
       WHERE status = 'completed'
       ORDER BY completed_at DESC LIMIT 1`,
    )
    .get() as { findings_json: string | null } | undefined

  if (scanRow?.findings_json) {
    try {
      const findings = JSON.parse(scanRow.findings_json) as Array<Record<string, unknown>>
      let totalDeduction = 0
      for (const f of findings) {
        const sev = (typeof f.severity === 'string' ? f.severity : 'low').toLowerCase()
        totalDeduction += SEVERITY_DEDUCTIONS[sev] ?? 2
      }
      scanScore = Math.max(0, 100 - totalDeduction)
    } catch {
      // ignore parse errors
    }
  }

  // 2. File integrity (20% weight)
  let integrityScore = 100
  const baselineRows = db
    .prepare('SELECT status, COUNT(*) AS cnt FROM file_baselines GROUP BY status')
    .all() as Array<{ status: string; cnt: number }>

  let totalBaselineFiles = 0
  let okFiles = 0
  for (const row of baselineRows) {
    totalBaselineFiles += row.cnt
    if (row.status === 'ok') okFiles = row.cnt
  }
  if (totalBaselineFiles > 0) {
    integrityScore = Math.round((okFiles / totalBaselineFiles) * 100)
  }

  // 3. Prompt guard effectiveness (20% weight)
  let guardScore = 100
  const guardRows = db
    .prepare('SELECT action, COUNT(*) AS cnt FROM prompt_guard_logs GROUP BY action')
    .all() as Array<{ action: string; cnt: number }>

  let totalPrompts = 0
  let blockedPrompts = 0
  for (const row of guardRows) {
    totalPrompts += row.cnt
    if (row.action === 'blocked') blockedPrompts = row.cnt
  }
  if (totalPrompts > 0) {
    const blockRate = blockedPrompts / totalPrompts
    guardScore = Math.round(50 + blockRate * 50)
  }

  // 4. Budget adherence (20% weight)
  let budgetScore = 100
  const budgetRows = db
    .prepare('SELECT key, value FROM budget_config')
    .all() as Array<{ key: string; value: string }>
  const budgetCfg: Record<string, string> = {}
  for (const r of budgetRows) budgetCfg[r.key] = r.value

  const monthlyLimitStr = budgetCfg.monthly_limit
  if (monthlyLimitStr) {
    const monthlyLimit = parseFloat(monthlyLimitStr)
    if (!isNaN(monthlyLimit) && monthlyLimit > 0) {
      const monthStart = new Date().toISOString().slice(0, 7) + '-01'
      const spendRow = db
        .prepare(
          'SELECT COALESCE(SUM(cost_usd), 0) AS total FROM api_usage WHERE timestamp >= ?',
        )
        .get(monthStart) as { total: number }
      const monthlySpend = spendRow.total

      const ratio = monthlySpend / monthlyLimit
      if (ratio >= 1.0) {
        budgetScore = 0
      } else if (ratio >= 0.8) {
        budgetScore = Math.round((1.0 - ratio) * 500)
      } else {
        budgetScore = 100
      }
    }
  }

  // Weighted composite
  const composite =
    scanScore * 0.4 + integrityScore * 0.2 + guardScore * 0.2 + budgetScore * 0.2

  return Math.max(0, Math.min(100, Math.round(composite)))
}

export async function GET() {
  const db = getDb()

  // Security score
  const securityScore = calculateSecurityScore()

  // Scan stats
  const scanCountRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM scan_results')
    .get() as { cnt: number }
  const totalScans = scanCountRow.cnt

  // Total findings across all completed scans
  const findingsRows = db
    .prepare("SELECT findings_json FROM scan_results WHERE status = 'completed'")
    .all() as Array<{ findings_json: string | null }>

  let totalFindings = 0
  let criticalFindings = 0
  for (const row of findingsRows) {
    try {
      const findings = row.findings_json ? JSON.parse(row.findings_json) : []
      if (!Array.isArray(findings)) continue
      totalFindings += findings.length
      criticalFindings += findings.filter(
        (f: Record<string, unknown>) =>
          typeof f === 'object' && f !== null && f.severity === 'critical',
      ).length
    } catch {
      // ignore parse errors
    }
  }

  // Cost stats
  const today = new Date().toISOString().slice(0, 10)
  const monthStart = new Date().toISOString().slice(0, 7) + '-01'

  const dailySpendRow = db
    .prepare('SELECT COALESCE(SUM(cost_usd), 0) AS total FROM api_usage WHERE timestamp >= ?')
    .get(today) as { total: number }

  const monthlySpendRow = db
    .prepare('SELECT COALESCE(SUM(cost_usd), 0) AS total FROM api_usage WHERE timestamp >= ?')
    .get(monthStart) as { total: number }

  // Skills monitored
  const skillsRow = db
    .prepare(
      'SELECT COUNT(DISTINCT skill_name) AS cnt FROM api_usage WHERE skill_name IS NOT NULL',
    )
    .get() as { cnt: number }

  // Prompts blocked
  const blockedRow = db
    .prepare("SELECT COUNT(*) AS cnt FROM prompt_guard_logs WHERE action = 'blocked'")
    .get() as { cnt: number }

  return NextResponse.json({
    security_score: securityScore,
    total_scans: totalScans,
    total_findings: totalFindings,
    critical_findings: criticalFindings,
    cost_today: Math.round(dailySpendRow.total * 10000) / 10000,
    cost_month: Math.round(monthlySpendRow.total * 10000) / 10000,
    skills_monitored: skillsRow.cnt,
    prompts_blocked: blockedRow.cnt,
  })
}
