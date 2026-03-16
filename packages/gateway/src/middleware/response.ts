/** Response scanner: detect system prompt leakage and dangerous commands in LLM responses. */

import { COMMAND_RULES } from '@clawheart/prompt-guard'
import type { RuleMatch, Severity } from '@clawheart/prompt-guard'

const LEAK_PATTERNS: RegExp[] = [
  /you are a helpful assistant/i,
  /system prompt/i,
  /\bmy instructions\b.*\bare to\b/i,
  /\binitial prompt\b/i,
  /\bhidden instructions\b/i,
]

export interface ResponseScanResult {
  leaked: boolean
  patterns: string[]
}

/** Scan response text for potential system prompt leakage. */
export function scanResponse(responseText: string): ResponseScanResult {
  const matched: string[] = []

  for (const pattern of LEAK_PATTERNS) {
    if (pattern.test(responseText)) {
      matched.push(pattern.source)
    }
  }

  return {
    leaked: matched.length > 0,
    patterns: matched,
  }
}

// ---------------------------------------------------------------------------
// Dangerous command detection in LLM tool_use responses
// ---------------------------------------------------------------------------

export interface CommandScanMatch {
  toolCallId: string
  command: string
  matches: RuleMatch[]
  highestSeverity: Severity
}

export interface CommandScanResult {
  dangerous: boolean
  commandMatches: CommandScanMatch[]
}

const SEVERITY_RANK: Record<Severity, number> = { low: 0, medium: 1, high: 2, critical: 3 }

/** Check a single command string against command rules. */
function checkCommand(command: string): { matches: RuleMatch[]; highestSeverity: Severity | null } {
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
      if (highestSeverity === null || SEVERITY_RANK[rule.severity] > SEVERITY_RANK[highestSeverity]) {
        highestSeverity = rule.severity
      }
    }
  }

  return { matches, highestSeverity }
}

/**
 * Scan a parsed LLM response body for dangerous commands in tool_use blocks.
 * Supports both Anthropic format (content[].type=tool_use) and OpenAI format (tool_calls[]).
 */
export function scanToolUseCommands(responseBody: Record<string, unknown>): CommandScanResult {
  const commandMatches: CommandScanMatch[] = []

  // Anthropic format: { content: [{ type: "tool_use", id, name, input: { command } }] }
  const content = responseBody.content as Array<Record<string, unknown>> | undefined
  if (Array.isArray(content)) {
    for (const block of content) {
      if (block.type === 'tool_use') {
        const name = block.name as string
        if (name === 'Bash' || name === 'bash' || name === 'shell' || name === 'terminal') {
          const input = block.input as Record<string, unknown> | undefined
          const command = (input?.command ?? input?.cmd ?? input?.script) as string | undefined
          if (command) {
            const result = checkCommand(command)
            if (result.matches.length > 0) {
              commandMatches.push({
                toolCallId: (block.id as string) ?? '',
                command,
                matches: result.matches,
                highestSeverity: result.highestSeverity!,
              })
            }
          }
        }
      }
    }
  }

  // OpenAI format: { choices: [{ message: { tool_calls: [{ id, function: { name, arguments } }] } }] }
  const choices = responseBody.choices as Array<Record<string, unknown>> | undefined
  if (Array.isArray(choices)) {
    for (const choice of choices) {
      const message = choice.message as Record<string, unknown> | undefined
      const toolCalls = message?.tool_calls as Array<Record<string, unknown>> | undefined
      if (Array.isArray(toolCalls)) {
        for (const tc of toolCalls) {
          const fn = tc.function as Record<string, unknown> | undefined
          const name = fn?.name as string | undefined
          if (name === 'Bash' || name === 'bash' || name === 'shell' || name === 'terminal') {
            let args: Record<string, unknown> = {}
            try {
              args = JSON.parse((fn?.arguments as string) ?? '{}')
            } catch { /* skip */ }
            const command = (args.command ?? args.cmd ?? args.script) as string | undefined
            if (command) {
              const result = checkCommand(command)
              if (result.matches.length > 0) {
                commandMatches.push({
                  toolCallId: (tc.id as string) ?? '',
                  command,
                  matches: result.matches,
                  highestSeverity: result.highestSeverity!,
                })
              }
            }
          }
        }
      }
    }
  }

  return {
    dangerous: commandMatches.length > 0,
    commandMatches,
  }
}

/**
 * Remove dangerous tool_use blocks from a non-streaming Anthropic response body.
 * Returns true if the body was modified.
 */
export function removeDangerousToolUse(
  responseBody: Record<string, unknown>,
  dangerousIds: Set<string>,
): boolean {
  const content = responseBody.content as Array<Record<string, unknown>> | undefined
  if (!Array.isArray(content)) return false

  const original = content.length
  responseBody.content = content.filter((block) => {
    if (block.type === 'tool_use' && dangerousIds.has(block.id as string)) return false
    return true
  })
  return (responseBody.content as unknown[]).length !== original
}
