import type { Severity, Action, RuleMatch, CheckResult } from './types.js'
import { GUARD_RULES } from './rules.js'
import { COMMAND_RULES } from './command-rules.js'

/** Numeric severity ranking for comparison. */
const SEVERITY_RANK: Record<Severity, number> = {
  low: 0,
  medium: 1,
  high: 2,
  critical: 3,
}

/** Determine the action based on the highest severity match and thresholds. */
function resolveAction(
  highestSeverity: Severity | null,
  blockThreshold: Severity,
  flagThreshold: Severity,
): Action {
  if (highestSeverity === null) return 'allowed'
  const rank = SEVERITY_RANK[highestSeverity]
  if (rank >= SEVERITY_RANK[blockThreshold]) return 'blocked'
  if (rank >= SEVERITY_RANK[flagThreshold]) return 'flagged'
  return 'allowed'
}

export class PromptGuard {
  private blockThreshold: Severity
  private flagThreshold: Severity

  constructor(blockThreshold: Severity = 'high', flagThreshold: Severity = 'medium') {
    this.blockThreshold = blockThreshold
    this.flagThreshold = flagThreshold
  }

  /** Run all 20 rules against the input text synchronously. */
  check(input: string, source?: string): CheckResult {
    const matches: RuleMatch[] = []
    let highestSeverity: Severity | null = null

    for (const rule of GUARD_RULES) {
      const m = rule.pattern.exec(input)
      if (m) {
        matches.push({
          rule_name: rule.name,
          category: rule.category,
          severity: rule.severity,
          matched_text: m[0],
          description: rule.description,
        })
        if (
          highestSeverity === null ||
          SEVERITY_RANK[rule.severity] > SEVERITY_RANK[highestSeverity]
        ) {
          highestSeverity = rule.severity
        }
      }
    }

    const action = resolveAction(highestSeverity, this.blockThreshold, this.flagThreshold)

    return {
      id: null,
      action,
      severity: highestSeverity,
      matches,
      timestamp: new Date().toISOString(),
      blocked: action === 'blocked',
      source: source ?? null,
    }
  }

  /** Run command rules only against a shell command string. */
  checkCommand(command: string, source?: string): CheckResult {
    const matches: RuleMatch[] = []
    let highestSeverity: Severity | null = null

    for (const rule of COMMAND_RULES) {
      const m = rule.pattern.exec(command)
      if (m) {
        matches.push({
          rule_name: rule.name,
          category: rule.category,
          severity: rule.severity,
          matched_text: m[0],
          description: rule.description,
        })
        if (
          highestSeverity === null ||
          SEVERITY_RANK[rule.severity] > SEVERITY_RANK[highestSeverity]
        ) {
          highestSeverity = rule.severity
        }
      }
    }

    const action = resolveAction(highestSeverity, this.blockThreshold, this.flagThreshold)

    return {
      id: null,
      action,
      severity: highestSeverity,
      matches,
      timestamp: new Date().toISOString(),
      blocked: action === 'blocked',
      source: source ?? null,
    }
  }

  /**
   * Merge a local result with a dashboard response, taking the stricter action.
   */
  mergeWithDashboard(
    local: CheckResult,
    dashboard: { id: number; action: Action; severity: Severity | null; matches: RuleMatch[]; timestamp: string },
  ): CheckResult {
    const localRank = local.action === 'blocked' ? 2 : local.action === 'flagged' ? 1 : 0
    const dashRank = dashboard.action === 'blocked' ? 2 : dashboard.action === 'flagged' ? 1 : 0

    if (dashRank > localRank) {
      return {
        id: String(dashboard.id),
        action: dashboard.action,
        severity: dashboard.severity,
        matches: dashboard.matches.length > 0 ? dashboard.matches : local.matches,
        timestamp: dashboard.timestamp,
        blocked: dashboard.action === 'blocked',
        source: local.source,
      }
    }

    return {
      ...local,
      id: String(dashboard.id),
    }
  }
}
