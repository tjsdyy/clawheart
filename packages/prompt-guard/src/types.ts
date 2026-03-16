/** Severity levels, from lowest to highest. */
export type Severity = 'low' | 'medium' | 'high' | 'critical'

/** Action taken on a prompt. */
export type Action = 'allowed' | 'flagged' | 'blocked'

/** Attack category matching backend engine categories. */
export type Category =
  | 'jailbreak'
  | 'injection'
  | 'role_play'
  | 'instruction_override'
  | 'encoding_bypass'
  | 'data_extraction'
  | 'dangerous_command'

/** A single detection rule. */
export interface GuardRule {
  name: string
  category: Category
  severity: Severity
  pattern: RegExp
  description: string
}

/** A single match result from a rule check. */
export interface RuleMatch {
  rule_name: string
  category: Category
  severity: Severity
  matched_text: string
  description: string
}

/** Result of checking a prompt through the guard. */
export interface CheckResult {
  id: string | null
  action: Action
  severity: Severity | null
  matches: RuleMatch[]
  timestamp: string
  blocked: boolean
  source: string | null
}

/** Options for creating a prompt guard hook. */
export interface HookOptions {
  /** Dashboard URL to report results to (e.g. 'http://localhost:18790'). Optional. */
  dashboardUrl?: string
  /** Severity at or above which prompts are blocked. Default: 'high'. */
  blockThreshold?: Severity
  /** Severity at or above which prompts are flagged. Default: 'medium'. */
  flagThreshold?: Severity
  /** Called whenever a detection occurs (match found). */
  onDetection?: (result: CheckResult) => void
  /** Timeout in ms for dashboard HTTP calls. Default: 3000. */
  reportTimeout?: number
}

/** The prompt guard hook instance. */
export interface PromptGuardHook {
  /** Check a prompt and return the result. */
  check(input: string, options?: { source?: string }): Promise<CheckResult>
  /** Run a local-only check (no dashboard reporting). */
  checkLocal(input: string, options?: { source?: string }): CheckResult
}

/** Request body sent to POST /api/prompt-guard/check. */
export interface PromptCheckRequest {
  input_text: string
  source: string
  metadata?: Record<string, unknown>
}

/** Response from POST /api/prompt-guard/check. */
export interface PromptCheckResponse {
  id: number
  action: Action
  severity: Severity | null
  matches: RuleMatch[]
  timestamp: string
}
