import { PromptGuard } from '@clawheart/prompt-guard'
import type { Severity } from '@clawheart/prompt-guard'
import type { NormalizedRequest } from '../types.js'
import { extractText } from '../protocols/base.js'

export interface GuardResult {
  blocked: boolean
  action: string
  severity: Severity | null
  message: string | null
}

/**
 * Run prompt guard checks on the normalized request.
 * Returns whether the request should be blocked.
 */
export function checkGuard(req: NormalizedRequest, blockThreshold: Severity): GuardResult {
  const guard = new PromptGuard(blockThreshold)
  const text = extractText(req.messages)
  const result = guard.check(text)

  return {
    blocked: result.blocked,
    action: result.action,
    severity: result.severity,
    message: result.blocked
      ? `Prompt blocked: ${result.matches.map((m) => m.description).join('; ')}`
      : null,
  }
}
