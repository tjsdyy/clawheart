import type { HookOptions, PromptGuardHook, CheckResult } from './types.js'
import { PromptGuard } from './prompt-guard.js'
import { DashboardReporter } from './reporter.js'

/**
 * Factory function to create a prompt guard hook instance.
 *
 * @example
 * ```ts
 * const guard = createHook({
 *   dashboardUrl: 'http://localhost:18790',
 *   blockThreshold: 'high',
 *   flagThreshold: 'medium',
 *   onDetection: (result) => console.log(result),
 * })
 *
 * const result = await guard.check('some prompt text', { source: 'chat_ui' })
 * if (result.blocked) throw new Error('Prompt blocked')
 * ```
 */
export function createHook(options: HookOptions = {}): PromptGuardHook {
  const {
    dashboardUrl,
    blockThreshold = 'high',
    flagThreshold = 'medium',
    onDetection,
    reportTimeout = 3000,
  } = options

  const guard = new PromptGuard(blockThreshold, flagThreshold)
  const reporter = dashboardUrl ? new DashboardReporter(dashboardUrl, reportTimeout) : null

  return {
    checkLocal(input: string, opts?: { source?: string }): CheckResult {
      const result = guard.check(input, opts?.source)
      if (result.matches.length > 0 && onDetection) {
        onDetection(result)
      }
      return result
    },

    async check(input: string, opts?: { source?: string }): Promise<CheckResult> {
      // Step 1: local check (synchronous, sub-ms)
      const local = guard.check(input, opts?.source)

      // Step 2: report to dashboard (async, fail-open)
      if (reporter) {
        const dashResponse = await reporter.report({
          input_text: input,
          source: opts?.source ?? 'hook',
          metadata: {},
        })

        if (dashResponse) {
          const merged = guard.mergeWithDashboard(local, dashResponse)
          if (merged.matches.length > 0 && onDetection) {
            onDetection(merged)
          }
          return merged
        }
      }

      // No dashboard or dashboard unreachable — return local result
      if (local.matches.length > 0 && onDetection) {
        onDetection(local)
      }
      return local
    },
  }
}
