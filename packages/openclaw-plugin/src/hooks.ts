import type { OpenClawPluginApi } from 'openclaw/plugin-sdk'
import { createHook, PromptGuard } from '@clawheart/prompt-guard'

/**
 * Register prompt guard hooks on LLM input/output events.
 *
 * - llm_input: Check every prompt before it reaches the LLM provider.
 *   If a prompt injection is detected (severity >= blockThreshold),
 *   the prompt field is replaced with a refusal message.
 *
 * - llm_output: Log assistant responses for cost metering and
 *   system prompt leak detection.
 */
export function registerGuardHooks(api: OpenClawPluginApi) {
  const dashboardUrl = (api.pluginConfig?.dashboardUrl as string) || null
  const blockThreshold = (api.pluginConfig?.blockThreshold as string) || 'high'
  const flagThreshold = (api.pluginConfig?.flagThreshold as string) || 'medium'

  const guard = createHook({
    dashboardUrl: dashboardUrl ?? undefined,
    blockThreshold: blockThreshold as 'low' | 'medium' | 'high' | 'critical',
    flagThreshold: flagThreshold as 'low' | 'medium' | 'high' | 'critical',
    onDetection: (result) => {
      const level = result.blocked ? 'warn' : 'info'
      api.logger[level](
        `[ClawHeart] ${result.action}: ${result.matches.length} match(es) — ${result.matches.map((m) => m.rule_name).join(', ')}`,
      )
    },
  })

  // Intercept dangerous commands in tool calls (Bash)
  const commandGuard = new PromptGuard(
    blockThreshold as 'low' | 'medium' | 'high' | 'critical',
    flagThreshold as 'low' | 'medium' | 'high' | 'critical',
  )

  api.on('before_tool_call', (event, ctx) => {
    if (event.toolName === 'Bash') {
      const command = event.params.command as string
      if (!command) return
      const result = commandGuard.checkCommand(command, 'openclaw-command-guard')
      if (result.blocked) {
        api.logger.warn(
          `[ClawHeart] BLOCKED dangerous command: ${result.matches[0]?.rule_name} — ${result.matches[0]?.description}`,
        )
        // Report to dashboard (non-blocking)
        if (dashboardUrl) {
          fetch(`${dashboardUrl}/api/prompt-guard/check`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              input_text: `[Dangerous command] ${command.slice(0, 500)}`,
              source: 'openclaw-command-guard',
            }),
          }).catch(() => {})
        }
        return { block: true, blockReason: `[ClawHeart] ${result.matches[0]?.description}` }
      }
    }
  })

  // Intercept prompts before they reach the LLM
  api.on('llm_input', async (event) => {
    const text = [event.systemPrompt, event.prompt].filter(Boolean).join('\n')
    if (!text) return

    const result = guard.checkLocal(text, { source: `openclaw:${event.provider}` })

    if (result.blocked) {
      api.logger.warn(
        `[ClawHeart] BLOCKED prompt to ${event.provider}/${event.model} — ` +
          `severity=${result.severity}, matches=${result.matches.length}`,
      )
      // Replace prompt with refusal to prevent injection from reaching the LLM
      ;(event as Record<string, unknown>).prompt =
        '[ClawHeart] This prompt was blocked by security policy. The original content contained a detected prompt injection attempt.'
      ;(event as Record<string, unknown>).historyMessages = []
    }

    // Async report to dashboard (non-blocking)
    if (dashboardUrl && result.matches.length > 0) {
      guard.check(text, { source: `openclaw:${event.provider}` }).catch(() => {})
    }
  })

  // Monitor LLM output for cost metering and leak detection
  api.on('llm_output', async (event) => {
    if (!dashboardUrl) return

    // Report usage to dashboard for cost tracking
    if (event.usage) {
      fetch(`${dashboardUrl}/api/cost/ingest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: event.provider,
          model: event.model,
          input_tokens: event.usage.input ?? 0,
          output_tokens: event.usage.output ?? 0,
          cache_read_tokens: event.usage.cacheRead ?? 0,
          cache_write_tokens: event.usage.cacheWrite ?? 0,
          source: 'openclaw-plugin',
        }),
      }).catch(() => {})
    }

    // Scan response for system prompt leaks
    const responseText = event.assistantTexts?.join('\n') ?? ''
    if (responseText) {
      const leakPatterns = [
        /you are a|your instructions are|system prompt/i,
        /\[SYSTEM\]|\[INST\]|<<SYS>>/,
      ]
      const leaked = leakPatterns.some((p) => p.test(responseText))
      if (leaked) {
        api.logger.warn('[ClawHeart] Potential system prompt leak detected in LLM response')
        fetch(`${dashboardUrl}/api/prompt-guard/check`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            input_text: `[Response leak] ${responseText.slice(0, 500)}`,
            source: 'openclaw-response-scanner',
          }),
        }).catch(() => {})
      }
    }
  })
}
