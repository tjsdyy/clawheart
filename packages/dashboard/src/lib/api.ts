// ---------------------------------------------------------------------------
// TypeScript interfaces matching backend models
// ---------------------------------------------------------------------------

export interface OverviewStats {
  security_score: number
  total_scans: number
  total_findings: number
  critical_findings: number
  cost_today: number
  cost_month: number
  skills_monitored: number
  prompts_blocked: number
}

export interface Alert {
  id: string
  type: string
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info'
  message: string
  timestamp: string
}

export interface Finding {
  file_path: string
  line_number: number
  category: string
  severity: string
  pattern_name: string
  matched_text: string
  context_lines: string[]
  description: string
  // Extended fields used by the scanner results UI
  id?: string
  title?: string
  location?: string
  recommendation?: string
}

export interface ScanResult {
  id: string
  scan_type: string
  status: string
  target_dir: string | null
  total_files: number
  files_scanned: number
  findings: Finding[]
  started_at: string | null
  completed_at: string | null
  duration_ms: number | null
  // Computed summary available on detailed results
  summary?: {
    total: number
    critical: number
    high: number
    medium: number
    low: number
  }
}

export interface ScanStatus {
  id: string
  status: string
  total_files: number
  files_scanned: number
  progress: number
  // Extended fields used by the scanner UI
  scan_id?: string
  current_phase?: string
  estimated_completion?: string
}

export interface ScanHistoryItem {
  id: string
  scan_type: string
  status: string
  total_files: number
  findings_count: number
  started_at: string | null
  duration_ms: number | null
  // Extended fields used by the UI
  scan_id?: string
  target?: string
  critical_count?: number
  high_count?: number
}

export interface SeverityDistribution {
  critical: number
  high: number
  medium: number
  low: number
}

export interface UsageGroup {
  group_key: string
  name: string
  total_cost: number
  total_input_tokens: number
  total_output_tokens: number
  total_tokens: number
  request_count: number
  count: number
}

export interface CostTrendPoint {
  date: string
  cost: number
}

export interface BudgetConfig {
  daily_limit: number | null
  monthly_limit: number | null
  alert_threshold: number
  current_daily_spend: number
  current_monthly_spend: number
}

export interface PromptGuardLog {
  id: number
  timestamp: string | null
  source: string | null
  attack_type: string | null
  severity: string | null
  input_text: string | null
  matched_rule: string | null
  action: string | null
  details: string | null
}

export interface PromptGuardStats {
  total_checked: number
  total_blocked: number
  total_flagged: number
  block_rate: number
  attack_type_distribution: Record<string, number>
  severity_distribution: Record<string, number>
  daily_trend: Array<{ date: string; blocked: number; flagged: number; allowed: number }>
}

export interface AttackSummary {
  total_attacks: number
  critical_count: number
  high_count: number
  medium_count: number
  low_count: number
  top_attack_types: Array<{ type: string; count: number }>
  recent_attacks: PromptGuardLog[]
}

export interface AttackTimelinePoint {
  date: string
  critical: number
  high: number
  medium: number
  low: number
}

export interface CostSuggestion {
  type: string
  severity: string
  title: string
  description: string
  potential_savings_pct: number
}

export interface PromptCheckResponse {
  id: number
  action: string
  severity: string | null
  matches: Array<Record<string, unknown>>
  timestamp: string
}

// ---------------------------------------------------------------------------
// API client
// ---------------------------------------------------------------------------

const API_BASE = '/api'

async function fetchApi<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
    ...options,
  })
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`API error ${res.status}: ${body || res.statusText}`)
  }
  return res.json()
}

// -- Overview ---------------------------------------------------------------

export function getOverviewStats(): Promise<OverviewStats> {
  return fetchApi<OverviewStats>('/overview/stats')
}

export function getAlerts(): Promise<Alert[]> {
  return fetchApi<Alert[]>('/overview/alerts')
}

// -- Scanner ----------------------------------------------------------------

export function startScan(target: string): Promise<{ scan_id: string }> {
  return fetchApi<{ scan_id: string }>('/scanner/scan', {
    method: 'POST',
    body: JSON.stringify({ target }),
  })
}

export function getScanStatus(scanId: string): Promise<ScanStatus> {
  return fetchApi<ScanStatus>(`/scanner/${scanId}/status`)
}

export function getScanResults(params?: string | {
  limit?: number
  offset?: number
}): Promise<ScanResult[]> {
  const search = new URLSearchParams()
  if (typeof params === 'string') {
    // If a scan ID is passed, fetch results for that scan
    return fetchApi<ScanResult[]>(`/scanner/results?scan_id=${encodeURIComponent(params)}`)
  }
  if (params?.limit) search.set('limit', String(params.limit))
  if (params?.offset) search.set('offset', String(params.offset))
  const qs = search.toString()
  return fetchApi<ScanResult[]>(`/scanner/results${qs ? `?${qs}` : ''}`)
}

export function getScanHistory(): Promise<ScanHistoryItem[]> {
  return fetchApi<ScanHistoryItem[]>('/scanner/history')
}

export function getSeverityDistribution(): Promise<SeverityDistribution> {
  return fetchApi<SeverityDistribution>('/scanner/severity')
}

// -- Cost -------------------------------------------------------------------

export function getUsage(params?: {
  group_by?: string
  days?: number
}): Promise<UsageGroup[]> {
  const search = new URLSearchParams()
  if (params?.group_by) search.set('group_by', params.group_by)
  if (params?.days) search.set('days', String(params.days))
  const qs = search.toString()
  return fetchApi<UsageGroup[]>(`/cost/usage${qs ? `?${qs}` : ''}`)
}

export function getCostTrends(days?: number): Promise<CostTrendPoint[]> {
  const qs = days ? `?days=${days}` : ''
  return fetchApi<CostTrendPoint[]>(`/cost/trends${qs}`)
}

export function getBudget(): Promise<BudgetConfig> {
  return fetchApi<BudgetConfig>('/cost/budget')
}

export function updateBudget(config: Partial<BudgetConfig>): Promise<BudgetConfig> {
  return fetchApi<BudgetConfig>('/cost/budget', {
    method: 'PUT',
    body: JSON.stringify(config),
  })
}

export function getSuggestions(): Promise<CostSuggestion[]> {
  return fetchApi<CostSuggestion[]>('/cost/suggestions')
}

// -- Prompt Guard ------------------------------------------------------------

export function getPromptGuardLogs(params?: {
  limit?: number
  offset?: number
  severity?: string
  attack_type?: string
  action?: string
  search?: string
}): Promise<PromptGuardLog[]> {
  const search = new URLSearchParams()
  if (params?.limit) search.set('limit', String(params.limit))
  if (params?.offset) search.set('offset', String(params.offset))
  if (params?.severity) search.set('severity', params.severity)
  if (params?.attack_type) search.set('attack_type', params.attack_type)
  if (params?.action) search.set('action', params.action)
  if (params?.search) search.set('search', params.search)
  const qs = search.toString()
  return fetchApi<PromptGuardLog[]>(`/prompt-guard/logs${qs ? `?${qs}` : ''}`)
}

export function getPromptGuardStats(): Promise<PromptGuardStats> {
  return fetchApi<PromptGuardStats>('/prompt-guard/stats')
}

// -- Attacks ----------------------------------------------------------------

export function getAttackSummary(): Promise<AttackSummary> {
  return fetchApi<AttackSummary>('/attacks/summary')
}

export function getAttackTimeline(days?: number): Promise<AttackTimelinePoint[]> {
  const qs = days ? `?days=${days}` : ''
  return fetchApi<AttackTimelinePoint[]>(`/attacks/timeline${qs}`)
}

export function exportAttacks(format: 'json' | 'csv' = 'json'): Promise<Blob> {
  return fetch(`${API_BASE}/attacks/export?format=${format}`).then((res) => {
    if (!res.ok) throw new Error(`Export failed: ${res.status}`)
    return res.blob()
  })
}
