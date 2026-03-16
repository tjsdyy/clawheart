/**
 * Reports security data to the OpenClaw dashboard.
 * Fail-open: if the dashboard is unreachable, returns false.
 */
export async function reportScore(
  dashboardUrl: string,
  score: number,
  timeout = 3000,
): Promise<boolean> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)

  try {
    const res = await fetch(`${dashboardUrl.replace(/\/+$/, '')}/api/security/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ score, timestamp: new Date().toISOString() }),
      signal: controller.signal,
    })
    return res.ok
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}
