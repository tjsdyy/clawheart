'use client'

import { useState, useMemo, useRef, useEffect, useCallback } from 'react'
import {
  Loader2,
  AlertTriangle,
  Shield,
  Download,
  ChevronDown,
  Zap,
  Flame,
  AlertCircle,
  Info,
} from 'lucide-react'
import { useApi } from '@/hooks/use-api'
import * as api from '@/lib/api'
import { formatNumber, formatDateTime, severityColor, severityBgColor, cn } from '@/lib/utils'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select } from '@/components/ui/select'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { AttackTimeline } from '@/components/charts/AttackTimeline'
import { PieBreakdown } from '@/components/charts/PieBreakdown'

const TIME_RANGE_OPTIONS = [
  { value: '24', label: 'Last 24h' },
  { value: '72', label: 'Last 3 days' },
  { value: '168', label: 'Last 7 days' },
  { value: '720', label: 'Last 30 days' },
]

/** Human-readable label for attack_type categories. */
function formatAttackType(type: string | null): string {
  if (!type) return 'Unknown'
  return type
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

export default function AttackCenter() {
  const [hours, setHours] = useState('168')
  const [exportLoading, setExportLoading] = useState<'json' | 'csv' | null>(null)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const hoursNum = Number(hours)

  const { data: summary, loading: summaryLoading, error: summaryError } = useApi(
    () => api.getAttackSummary(),
    [],
  )

  const { data: timeline, loading: timelineLoading, error: timelineError } = useApi(
    () => api.getAttackTimeline(hoursNum),
    [hoursNum],
  )

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Export handler
  const handleExport = useCallback(async (format: 'json' | 'csv') => {
    setExportLoading(format)
    setDropdownOpen(false)
    try {
      const blob = await api.exportAttacks(format)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `attacks-export.${format}`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch {
      // Silently handle export failures
    } finally {
      setExportLoading(null)
    }
  }, [])

  // Timeline data already matches { date, critical, high, medium, low }
  const timelineChartData = timeline ?? []

  // Build attack type pie data from summary.top_attack_types
  const attackTypePieData = useMemo(() => {
    if (!summary) return []
    return summary.top_attack_types.map((t) => ({
      name: formatAttackType(t.type),
      value: t.count,
    }))
  }, [summary])

  // Summary values
  const totalAttacks = summary?.total_attacks ?? 0
  const criticalCount = summary?.critical_count ?? 0
  const highCount = summary?.high_count ?? 0
  const mediumCount = summary?.medium_count ?? 0
  const lowCount = summary?.low_count ?? 0

  // Recent attacks from summary
  const recentAttacks = summary?.recent_attacks ?? []

  const isLoading = summaryLoading && timelineLoading && !summary && !timeline
  const error = summaryError || timelineError

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (error && !summary && !timeline) {
    return (
      <div className="flex h-96 flex-col items-center justify-center gap-2">
        <AlertTriangle className="h-8 w-8 text-red-500" />
        <p className="text-sm text-muted-foreground">{error}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Attack Center" description="Real-time attack monitoring and analysis">
        <Select
          value={hours}
          onValueChange={setHours}
          options={TIME_RANGE_OPTIONS}
          className="w-36"
        />
        <div className="relative" ref={dropdownRef}>
          <Button
            variant="outline"
            onClick={() => setDropdownOpen((prev) => !prev)}
            disabled={exportLoading !== null}
          >
            {exportLoading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-2 h-4 w-4" />
            )}
            Export
            <ChevronDown className="ml-2 h-3 w-3" />
          </Button>
          {dropdownOpen && (
            <div className="absolute right-0 top-full z-10 mt-1 w-36 overflow-hidden rounded-md border bg-popover shadow-md">
              <button
                className="flex w-full items-center px-3 py-2 text-sm hover:bg-accent hover:text-accent-foreground"
                onClick={() => handleExport('json')}
              >
                Export JSON
              </button>
              <button
                className="flex w-full items-center px-3 py-2 text-sm hover:bg-accent hover:text-accent-foreground"
                onClick={() => handleExport('csv')}
              >
                Export CSV
              </button>
            </div>
          )}
        </div>
      </PageHeader>

      {/* Top summary cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Attacks</CardTitle>
            <Shield className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(totalAttacks)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Critical</CardTitle>
            <Zap className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600 dark:text-red-400">{formatNumber(criticalCount)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">High</CardTitle>
            <Flame className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">{formatNumber(highCount)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Medium</CardTitle>
            <AlertCircle className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">{formatNumber(mediumCount)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Low</CardTitle>
            <Info className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">{formatNumber(lowCount)}</div>
          </CardContent>
        </Card>
      </div>

      {/* Two column layout: timeline + pie */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Attack Timeline</CardTitle>
          </CardHeader>
          <CardContent>
            {timelineLoading ? (
              <div className="flex h-72 items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : timelineChartData.length === 0 ? (
              <p className="py-12 text-center text-sm text-muted-foreground">No timeline data available.</p>
            ) : (
              <AttackTimeline data={timelineChartData} />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top Attack Types</CardTitle>
          </CardHeader>
          <CardContent>
            {summaryLoading ? (
              <div className="flex h-72 items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : attackTypePieData.length === 0 ? (
              <p className="py-12 text-center text-sm text-muted-foreground">No attack type data available.</p>
            ) : (
              <PieBreakdown data={attackTypePieData} />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent attacks table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Attacks</CardTitle>
        </CardHeader>
        <CardContent>
          {summaryLoading && !summary ? (
            <div className="flex h-64 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : recentAttacks.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">No recent attacks recorded.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Severity</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentAttacks.map((attack, idx) => {
                  const severity = attack.severity ?? 'low'
                  const action = attack.action ?? 'allowed'

                  return (
                    <TableRow key={`${attack.id}-${idx}`}>
                      <TableCell className="whitespace-nowrap text-xs">
                        {attack.timestamp ? formatDateTime(attack.timestamp) : '—'}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {formatAttackType(attack.attack_type)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {attack.source ?? '-'}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={cn(
                            'text-xs border-0',
                            severityBgColor(severity),
                            severityColor(severity),
                          )}
                        >
                          {severity}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={cn(
                            'text-xs',
                            action === 'blocked'
                              ? 'bg-red-500/20 text-red-600 dark:text-red-400 border-red-500/30'
                              : action === 'flagged'
                                ? 'bg-yellow-500/20 text-yellow-600 dark:text-yellow-400 border-yellow-500/30'
                                : 'bg-green-500/20 text-green-600 dark:text-green-400 border-green-500/30',
                          )}
                        >
                          {action}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
