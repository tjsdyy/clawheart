import type { Provider, UsageRecord } from '../types.js'

/** Model cost table: [input_cost_per_token, output_cost_per_token] */
const MODEL_COSTS: Record<string, [number, number]> = {
  'claude-sonnet-4-20250514': [0.003 / 1000, 0.015 / 1000],
  'claude-haiku-4-5-20251001': [0.001 / 1000, 0.005 / 1000],
  'claude-opus-4-20250514': [0.015 / 1000, 0.075 / 1000],
  'gpt-4o': [0.005 / 1000, 0.015 / 1000],
  'gpt-4o-mini': [0.00015 / 1000, 0.0006 / 1000],
  'gpt-4-turbo': [0.01 / 1000, 0.03 / 1000],
}

/** Default cost per token when model is unknown. */
const DEFAULT_COST: [number, number] = [0.003 / 1000, 0.015 / 1000]

/** Extract token usage from an Anthropic response body. */
function extractAnthropicTokens(body: Record<string, unknown>): { input: number; output: number } {
  const usage = body.usage as Record<string, number> | undefined
  return {
    input: usage?.input_tokens ?? 0,
    output: usage?.output_tokens ?? 0,
  }
}

/** Extract token usage from an OpenAI response body. */
function extractOpenAITokens(body: Record<string, unknown>): { input: number; output: number } {
  const usage = body.usage as Record<string, number> | undefined
  return {
    input: usage?.prompt_tokens ?? 0,
    output: usage?.completion_tokens ?? 0,
  }
}

/** Calculate cost from token counts and model. */
export function calculateCost(
  provider: Provider,
  model: string,
  responseBody: Record<string, unknown>,
): UsageRecord {
  const tokens = provider === 'anthropic'
    ? extractAnthropicTokens(responseBody)
    : extractOpenAITokens(responseBody)

  const [inputCost, outputCost] = MODEL_COSTS[model] ?? DEFAULT_COST
  const cost = tokens.input * inputCost + tokens.output * outputCost

  return {
    provider,
    model,
    input_tokens: tokens.input,
    output_tokens: tokens.output,
    cost_usd: Math.round(cost * 1_000_000) / 1_000_000,
    timestamp: new Date().toISOString(),
  }
}

/** Report usage to the dashboard (fail-open). */
export async function reportUsage(
  dashboardUrl: string,
  record: UsageRecord,
  timeout = 3000,
): Promise<void> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)

  try {
    await fetch(`${dashboardUrl.replace(/\/+$/, '')}/api/cost/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
      signal: controller.signal,
    })
  } catch {
    // fail-open
  } finally {
    clearTimeout(timer)
  }
}
