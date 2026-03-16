import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { initSchema } from '@/lib/schema'
import { maybeSeed } from '@/lib/seed'

initSchema()
maybeSeed()

export async function GET() {
  const db = getDb()
  const suggestions: Array<{
    type: string
    severity: string
    title: string
    description: string
    potential_savings_pct: number
  }> = []

  const cutoff = new Date(Date.now() - 30 * 86400_000).toISOString()

  // 1. Identify expensive models that could be downgraded
  const modelRows = db
    .prepare(
      `SELECT model,
              COALESCE(SUM(cost_usd), 0) AS total_cost,
              COUNT(*) AS call_count,
              COALESCE(AVG(input_tokens + output_tokens), 0) AS avg_tokens
       FROM api_usage
       WHERE timestamp >= ?
       GROUP BY model
       ORDER BY total_cost DESC`,
    )
    .all(cutoff) as Array<{
    model: string | null
    total_cost: number
    call_count: number
    avg_tokens: number
  }>

  const expensiveModels = ['gpt-4', 'gpt-4-turbo', 'claude-3-opus', 'claude-opus-4', 'claude-sonnet-4']
  for (const row of modelRows) {
    const modelName = (row.model ?? '').toLowerCase()
    if (expensiveModels.some((em) => modelName.includes(em)) && row.avg_tokens < 500) {
      suggestions.push({
        type: 'model_downgrade',
        severity: 'medium',
        title: `Consider a cheaper model instead of ${row.model}`,
        description:
          `You made ${row.call_count} calls to ${row.model} with an average of ` +
          `${Math.round(row.avg_tokens)} tokens per call. For short tasks, a smaller ` +
          `model (e.g. GPT-3.5-turbo or Claude Haiku) would be significantly cheaper.`,
        potential_savings_pct: 60,
      })
    }
  }

  // 2. Detect high token output that could be trimmed
  const verboseRows = db
    .prepare(
      `SELECT skill_name,
              COALESCE(AVG(output_tokens), 0) AS avg_out,
              COUNT(*) AS call_count
       FROM api_usage
       WHERE timestamp >= ? AND output_tokens > 0
       GROUP BY skill_name
       HAVING avg_out > 2000
       ORDER BY avg_out DESC
       LIMIT 5`,
    )
    .all(cutoff) as Array<{
    skill_name: string | null
    avg_out: number
    call_count: number
  }>

  for (const row of verboseRows) {
    suggestions.push({
      type: 'reduce_output_tokens',
      severity: 'low',
      title: `Reduce output verbosity for skill '${row.skill_name}'`,
      description:
        `Skill '${row.skill_name}' averages ${Math.round(row.avg_out)} output tokens per call ` +
        `over ${row.call_count} calls. Adding a 'be concise' instruction or ` +
        `max_tokens cap could cut costs.`,
      potential_savings_pct: 30,
    })
  }

  // 3. Detect batchable request patterns
  const batchRows = db
    .prepare(
      `SELECT skill_name,
              COUNT(*) AS call_count,
              COALESCE(SUM(cost_usd), 0) AS total_cost
       FROM api_usage
       WHERE timestamp >= ?
       GROUP BY skill_name
       HAVING call_count > 50
       ORDER BY call_count DESC
       LIMIT 3`,
    )
    .all(cutoff) as Array<{
    skill_name: string | null
    call_count: number
    total_cost: number
  }>

  for (const row of batchRows) {
    suggestions.push({
      type: 'batch_requests',
      severity: 'low',
      title: `Batch requests for skill '${row.skill_name}'`,
      description:
        `Skill '${row.skill_name}' made ${row.call_count} API calls ($${row.total_cost.toFixed(4)} total). ` +
        `Batching similar requests into fewer calls could reduce overhead.`,
      potential_savings_pct: 20,
    })
  }

  // 4. Budget utilisation warning
  const budgetRows = db
    .prepare('SELECT key, value FROM budget_config')
    .all() as Array<{ key: string; value: string }>
  const cfg: Record<string, string> = {}
  for (const r of budgetRows) cfg[r.key] = r.value

  const monthlyLimit = cfg.monthly_limit ? parseFloat(cfg.monthly_limit) : null
  const alertThreshold = parseFloat(cfg.alert_threshold ?? '0.8')

  if (monthlyLimit !== null && monthlyLimit > 0) {
    const monthStart = new Date().toISOString().slice(0, 7) + '-01'
    const spendRow = db
      .prepare('SELECT COALESCE(SUM(cost_usd), 0) AS total FROM api_usage WHERE timestamp >= ?')
      .get(monthStart) as { total: number }

    if (spendRow.total >= monthlyLimit) {
      suggestions.push({
        type: 'budget_exceeded',
        severity: 'critical',
        title: 'Monthly budget exceeded',
        description: `Monthly spend $${spendRow.total.toFixed(4)} has exceeded the limit of $${monthlyLimit.toFixed(2)}.`,
        potential_savings_pct: 0,
      })
    } else if (spendRow.total >= monthlyLimit * alertThreshold) {
      suggestions.push({
        type: 'budget_warning',
        severity: 'high',
        title: 'Approaching monthly budget limit',
        description: `Monthly spend $${spendRow.total.toFixed(4)} is approaching the limit of $${monthlyLimit.toFixed(2)}.`,
        potential_savings_pct: 0,
      })
    }
  }

  return NextResponse.json(suggestions)
}
