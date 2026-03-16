'use client'

import { useState, useMemo, useCallback } from 'react'
import {
  Loader2,
  ShieldAlert,
  ShieldOff,
  ShieldCheck,
  Search,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Percent,
} from 'lucide-react'
import { useApi } from '@/hooks/use-api'
import * as api from '@/lib/api'
import { formatNumber, formatDateTime, severityColor, severityBgColor, cn } from '@/lib/utils'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { PieBreakdown } from '@/components/charts/PieBreakdown'
import { AttackTimeline } from '@/components/charts/AttackTimeline'

const SEVERITY_OPTIONS = [
  { value: 'all', label: 'All Severities' },
  { value: 'critical', label: 'Critical' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
]

const ATTACK_TYPE_OPTIONS = [
  { value: 'all', label: 'All Types' },
  { value: 'jailbreak', label: 'Jailbreak' },
  { value: 'injection', label: 'Injection' },
  { value: 'role_play', label: 'Role Play' },
  { value: 'instruction_override', label: 'Instruction Override' },
  { value: 'encoding_bypass', label: 'Encoding Bypass' },
  { value: 'data_extraction', label: 'Data Extraction' },
]

const ACTION_OPTIONS = [
  { value: 'all', label: 'All Actions' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'flagged', label: 'Flagged' },
  { value: 'allowed', label: 'Allowed' },
]

/** Human-readable label for attack_type categories. */
function formatAttackType(type: string | null): string {
  if (!type) return 'Unknown'
  return type
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

function actionBadgeClass(action: string): string {
  switch (action) {
    case 'blocked':
      return 'bg-red-500/20 text-red-600 dark:text-red-400 border-red-500/30'
    case 'flagged':
      return 'bg-yellow-500/20 text-yellow-600 dark:text-yellow-400 border-yellow-500/30'
    case 'allowed':
      return 'bg-green-500/20 text-green-600 dark:text-green-400 border-green-500/30'
    default:
      return ''
  }
}

export default function PromptGuard() {
  const [searchText, setSearchText] = useState('')
  const [severityFilter, setSeverityFilter] = useState('all')
  const [attackTypeFilter, setAttackTypeFilter] = useState('all')
  const [actionFilter, setActionFilter] = useState('all')
  const [page, setPage] = useState(0)
  const [expandedRows, setExpandedRows] = useState<Set<number>>(new Set())

  const PAGE_SIZE = 20
  const limit = (page + 1) * PAGE_SIZE + PAGE_SIZE // fetch extra to know if there are more

  // Build server-side filter params
  const queryParams = useMemo(() => {
    const params: Parameters<typeof api.getPromptGuardLogs>[0] = { limit }
    if (severityFilter !== 'all') params.severity = severityFilter
    if (attackTypeFilter !== 'all') params.attack_type = attackTypeFilter
    if (actionFilter !== 'all') params.action = actionFilter
    if (searchText) params.search = searchText
    return params
  }, [limit, severityFilter, attackTypeFilter, actionFilter, searchText])

  const { data: logs, loading: logsLoading, error: logsError } = useApi(
    () => api.getPromptGuardLogs(queryParams),
    [JSON.stringify(queryParams)],
  )

  const { data: stats, loading: statsLoading, error: statsError } = useApi(
    () => api.getPromptGuardStats(),
    [],
  )

  const displayedLogs = useMemo(() => {
    if (!logs) return []
    return logs.slice(0, (page + 1) * PAGE_SIZE)
  }, [logs, page])
  const hasMore = (logs?.length ?? 0) > displayedLogs.length

  const toggleRow = useCallback((id: number) => {
    setExpandedRows((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }, [])

  // Pie chart data from stats.attack_type_distribution
  const attackTypePieData = useMemo(() => {
    if (!stats) return []
    return Object.entries(stats.attack_type_distribution).map(([name, value]) => ({
      name: formatAttackType(name),
      value,
    }))
  }, [stats])

  // Daily trend data from stats.daily_trend
  const dailyTrendData = useMemo(() => {
    if (!stats) return []
    return stats.daily_trend.map((d) => ({
      date: d.date,
      critical: 0,
      high: d.blocked,
      medium: d.flagged,
      low: d.allowed,
    }))
  }, [stats])

  // Computed stats
  const totalChecked = stats?.total_checked ?? 0
  const totalBlocked = stats?.total_blocked ?? 0
  const totalFlagged = stats?.total_flagged ?? 0
  const blockRate = stats?.block_rate ?? 0

  const isLoading = logsLoading && statsLoading && !logs && !stats
  const error = logsError || statsError

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (error && !logs && !stats) {
    return (
      <div className="flex h-96 flex-col items-center justify-center gap-2">
        <AlertTriangle className="h-8 w-8 text-red-500" />
        <p className="text-sm text-muted-foreground">{error}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Prompt Guard"
        description="Monitor and analyze prompt injection attempts and security threats"
      />

      {/* Top stats cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Checked</CardTitle>
            <ShieldCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(totalChecked)}</div>
            <p className="text-xs text-muted-foreground">Prompts analyzed</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Blocked</CardTitle>
            <ShieldOff className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600 dark:text-red-400">{formatNumber(totalBlocked)}</div>
            <p className="text-xs text-muted-foreground">Threats blocked</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Flagged</CardTitle>
            <ShieldAlert className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">{formatNumber(totalFlagged)}</div>
            <p className="text-xs text-muted-foreground">Suspicious prompts</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Block Rate</CardTitle>
            <Percent className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{(blockRate * 100).toFixed(1)}%</div>
            <p className="text-xs text-muted-foreground">Of total checks</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search logs..."
            value={searchText}
            onChange={(e) => { setSearchText(e.target.value); setPage(0) }}
            className="pl-9"
          />
        </div>
        <Select
          value={severityFilter}
          onValueChange={(v) => { setSeverityFilter(v); setPage(0) }}
          options={SEVERITY_OPTIONS}
          className="w-40"
        />
        <Select
          value={attackTypeFilter}
          onValueChange={(v) => { setAttackTypeFilter(v); setPage(0) }}
          options={ATTACK_TYPE_OPTIONS}
          className="w-48"
        />
        <Select
          value={actionFilter}
          onValueChange={(v) => { setActionFilter(v); setPage(0) }}
          options={ACTION_OPTIONS}
          className="w-36"
        />
      </div>

      {/* Charts section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Attack Types</CardTitle>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <div className="flex h-64 items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : attackTypePieData.length === 0 ? (
              <p className="py-12 text-center text-sm text-muted-foreground">No attack data available.</p>
            ) : (
              <PieBreakdown data={attackTypePieData} />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Daily Trend</CardTitle>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <div className="flex h-64 items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : dailyTrendData.length === 0 ? (
              <p className="py-12 text-center text-sm text-muted-foreground">No trend data available.</p>
            ) : (
              <AttackTimeline data={dailyTrendData} />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Logs table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Guard Logs</CardTitle>
        </CardHeader>
        <CardContent>
          {logsLoading && !logs ? (
            <div className="flex h-64 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : displayedLogs.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">No logs match the current filters.</p>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8" />
                    <TableHead>Time</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Severity</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Rule</TableHead>
                    <TableHead className="max-w-[200px]">Input</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayedLogs.map((log) => {
                    const isExpanded = expandedRows.has(log.id)

                    return (
                      <ExpandableRow
                        key={log.id}
                        log={log}
                        isExpanded={isExpanded}
                        onToggle={() => toggleRow(log.id)}
                      />
                    )
                  })}
                </TableBody>
              </Table>

              {hasMore && (
                <div className="mt-4 flex justify-center">
                  <Button
                    variant="outline"
                    onClick={() => setPage((p) => p + 1)}
                    disabled={logsLoading}
                  >
                    {logsLoading ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : null}
                    Load More
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function ExpandableRow({
  log,
  isExpanded,
  onToggle,
}: {
  log: api.PromptGuardLog
  isExpanded: boolean
  onToggle: () => void
}) {
  const action = log.action ?? 'allowed'
  const severity = log.severity ?? 'low'
  const inputText = log.input_text ?? ''

  return (
    <>
      <TableRow className="cursor-pointer" onClick={onToggle}>
        <TableCell>
          {isExpanded ? (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          )}
        </TableCell>
        <TableCell className="whitespace-nowrap text-xs">
          {log.timestamp ? formatDateTime(log.timestamp) : '—'}
        </TableCell>
        <TableCell className="text-xs">{log.source ?? '-'}</TableCell>
        <TableCell>
          <Badge variant="outline" className="text-xs">
            {formatAttackType(log.attack_type)}
          </Badge>
        </TableCell>
        <TableCell>
          <Badge className={cn('text-xs', severityBgColor(severity), severityColor(severity), 'border-0')}>
            {severity}
          </Badge>
        </TableCell>
        <TableCell>
          <Badge className={cn('text-xs', actionBadgeClass(action))}>
            {action}
          </Badge>
        </TableCell>
        <TableCell className="text-xs">{log.matched_rule ?? '-'}</TableCell>
        <TableCell className="max-w-[200px] truncate text-xs text-muted-foreground">
          {inputText.slice(0, 80)}
          {inputText.length > 80 ? '...' : ''}
        </TableCell>
      </TableRow>
      {isExpanded && (
        <TableRow>
          <TableCell colSpan={8} className="bg-muted/30">
            <div className="space-y-2 py-2">
              <div>
                <span className="text-xs font-medium text-muted-foreground">Full Input:</span>
                <p className="mt-1 whitespace-pre-wrap rounded-md bg-muted/50 p-3 text-xs">
                  {inputText}
                </p>
              </div>
              {log.details && (
                <div>
                  <span className="text-xs font-medium text-muted-foreground">Details:</span>
                  <p className="mt-1 text-xs text-muted-foreground">{log.details}</p>
                </div>
              )}
            </div>
          </TableCell>
        </TableRow>
      )}
    </>
  )
}
