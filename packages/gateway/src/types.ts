import type { Severity } from '@clawheart/prompt-guard'

/** Provider identifier. */
export type Provider = 'anthropic' | 'openai'

/** Normalized representation of an LLM request (provider-agnostic). */
export interface NormalizedRequest {
  provider: Provider
  model: string
  messages: NormalizedMessage[]
  stream: boolean
  rawHeaders: Record<string, string>
  /** Original request path (after the provider prefix). */
  upstreamPath: string
}

export interface NormalizedMessage {
  role: string
  content: string
}

/** Provider-specific configuration for upstream forwarding. */
export interface ProviderConfig {
  name: Provider
  upstreamBase: string
  /** Path prefix that routes to this provider (e.g. '/anthropic'). */
  pathPrefix: string
}

/** Gateway configuration derived from environment variables. */
export interface GatewayConfig {
  port: number
  dashboardUrl: string | null
  anthropicUrl: string
  openaiUrl: string
  blockThreshold: Severity
}

/** Cost usage record sent to the dashboard. */
export interface UsageRecord {
  provider: Provider
  model: string
  input_tokens: number
  output_tokens: number
  cost_usd: number
  timestamp: string
}
