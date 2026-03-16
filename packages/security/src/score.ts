import type { ScoreInput, SeverityDeductions } from './types.js'

/** Default severity deduction table (points lost per finding). */
const DEFAULT_DEDUCTIONS: SeverityDeductions = {
  critical: 15,
  high: 10,
  medium: 5,
  low: 2,
}

/**
 * Calculate a scan score (0-100) from a list of finding severities.
 * Starts at 100, deducts points per finding based on severity.
 */
export function scanScoreFromFindings(
  severities: string[],
  deductions: SeverityDeductions = DEFAULT_DEDUCTIONS,
): number {
  let score = 100
  for (const sev of severities) {
    score -= (deductions as unknown as Record<string, number>)[sev] ?? 2
  }
  return Math.max(0, score)
}

/**
 * Calculate the integrity score (0-100) as the percentage of files with status 'ok'.
 */
export function integrityScoreFromCounts(okFiles: number, totalFiles: number): number {
  if (totalFiles <= 0) return 100
  return Math.round((okFiles / totalFiles) * 100)
}

/**
 * Calculate the prompt guard score (0-100).
 * Scale: 100% block rate → 100 score, 0% → 50 (guard is still deployed).
 * If nothing was checked, returns 100.
 */
export function guardScoreFromCounts(blockedPrompts: number, totalPrompts: number): number {
  if (totalPrompts <= 0) return 100
  const blockRate = blockedPrompts / totalPrompts
  return Math.round(50 + blockRate * 50)
}

/**
 * Calculate the budget adherence score (0-100).
 * - spend >= limit → 0
 * - spend >= 80% of limit → scaled 0-100
 * - spend < 80% → 100
 */
export function budgetScoreFromSpend(monthlySpend: number, monthlyLimit: number | null): number {
  if (monthlyLimit == null || monthlyLimit <= 0) return 100
  const ratio = monthlySpend / monthlyLimit
  if (ratio >= 1.0) return 0
  if (ratio >= 0.8) return Math.round((1.0 - ratio) * 500)
  return 100
}

/**
 * Calculate the composite security score (0-100) from four weighted components.
 *
 * Weights: scan 40%, integrity 20%, guard 20%, budget 20%
 * Missing components default to 100.
 */
export function calculateScore(input: ScoreInput = {}): number {
  const scan = input.scanScore ?? 100
  const integrity = input.integrityScore ?? 100
  const guard = input.guardScore ?? 100
  const budget = input.budgetScore ?? 100

  const composite = scan * 0.4 + integrity * 0.2 + guard * 0.2 + budget * 0.2

  return Math.max(0, Math.min(100, Math.round(composite)))
}
