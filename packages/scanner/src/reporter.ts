import type { ScanResult } from '@clawheart/scanner/src/types.js'

/**
 * Reports scan results to the OpenClaw dashboard via POST.
 * Fail-open: if the dashboard is unreachable, returns false.
 */
export async function reportFindings(
  dashboardUrl: string,
  result: ScanResult,
  timeout = 3000,
): Promise<boolean> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)

  try {
    const res = await fetch(`${dashboardUrl.replace(/\/+$/, '')}/api/scanner/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(result),
      signal: controller.signal,
    })
    return res.ok
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}
