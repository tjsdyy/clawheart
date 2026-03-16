import type { PromptCheckRequest, PromptCheckResponse } from './types.js'

/**
 * Reports prompt check results to the OpenClaw dashboard via
 * POST /api/prompt-guard/check.
 *
 * Fail-open: if the dashboard is unreachable, returns null instead of throwing.
 */
export class DashboardReporter {
  private baseUrl: string
  private timeout: number

  constructor(baseUrl: string, timeout = 3000) {
    // Strip trailing slash
    this.baseUrl = baseUrl.replace(/\/+$/, '')
    this.timeout = timeout
  }

  async report(request: PromptCheckRequest): Promise<PromptCheckResponse | null> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), this.timeout)

    try {
      const res = await fetch(`${this.baseUrl}/api/prompt-guard/check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
        signal: controller.signal,
      })

      if (!res.ok) {
        return null
      }

      return (await res.json()) as PromptCheckResponse
    } catch {
      // Fail-open: network error, timeout, etc.
      return null
    } finally {
      clearTimeout(timer)
    }
  }
}
