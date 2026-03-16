import type { Severity } from '@clawheart/prompt-guard'
import type { GatewayConfig } from './types.js'

export function loadConfig(): GatewayConfig {
  return {
    port: parseInt(process.env.OPENCLAW_GATEWAY_PORT ?? '18791', 10),
    dashboardUrl: process.env.OPENCLAW_DASHBOARD_URL || null,
    anthropicUrl: process.env.OPENCLAW_ANTHROPIC_URL ?? 'https://api.anthropic.com',
    openaiUrl: process.env.OPENCLAW_OPENAI_URL ?? 'https://api.openai.com',
    blockThreshold: (process.env.OPENCLAW_BLOCK_THRESHOLD as Severity) ?? 'high',
  }
}
