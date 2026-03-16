'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  Search,
  Loader2,
  RefreshCw,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Clock,
} from 'lucide-react'

import { useApi } from '@/hooks/use-api'
import * as api from '@/lib/api'
import {
  formatNumber,
  formatDateTime,
  severityColor,
  severityBgColor,
  cn,
} from '@/lib/utils'
import { PageHeader } from '@/components/layout/PageHeader'
import { SeverityBar } from '@/components/charts/SeverityBar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

// ---------------------------------------------------------------------------
// Status badge helper
// ---------------------------------------------------------------------------
function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case 'completed':
      return (
        <Badge className="gap-1 bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/30">
          <CheckCircle2 className="h-3 w-3" />
          Completed
        </Badge>
      )
    case 'failed':
      return (
        <Badge className="gap-1 bg-red-500/20 text-red-600 dark:text-red-400 hover:bg-red-500/30">
          <XCircle className="h-3 w-3" />
          Failed
        </Badge>
      )
    case 'cancelled':
      return (
        <Badge className="gap-1 bg-slate-500/20 text-slate-600 dark:text-slate-400 hover:bg-slate-500/30">
          <XCircle className="h-3 w-3" />
          Cancelled
        </Badge>
      )
    case 'running':
      return (
        <Badge className="gap-1 bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 hover:bg-cyan-500/30">
          <Loader2 className="h-3 w-3 animate-spin" />
          Running
        </Badge>
      )
    case 'queued':
      return (
        <Badge className="gap-1 bg-yellow-500/20 text-yellow-600 dark:text-yellow-400 hover:bg-yellow-500/30">
          <Clock className="h-3 w-3" />
          Queued
        </Badge>
      )
    default:
      return <Badge variant="outline">{status}</Badge>
  }
}

// ---------------------------------------------------------------------------
// Skeleton loaders
// ---------------------------------------------------------------------------
function TableSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex gap-4">
          <div className="h-5 w-16 animate-pulse rounded bg-muted" />
          <div className="h-5 flex-1 animate-pulse rounded bg-muted" />
          <div className="h-5 w-12 animate-pulse rounded bg-muted" />
          <div className="h-5 w-24 animate-pulse rounded bg-muted" />
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Scanner page
// ---------------------------------------------------------------------------
export default function Scanner() {
  // ---- Data fetching ----
  const {
    data: history,
    loading: historyLoading,
    error: historyError,
    refetch: refetchHistory,
  } = useApi(() => api.getScanHistory())

  const {
    data: distribution,
    loading: distLoading,
    error: distError,
    refetch: refetchDist,
  } = useApi(() => api.getSeverityDistribution())

  // ---- Scan state ----
  const [scanning, setScanning] = useState(false)
  const [scanId, setScanId] = useState<string | null>(null)
  const [scanStatus, setScanStatus] = useState<api.ScanStatus | null>(null)
  const [scanError, setScanError] = useState<string | null>(null)

  // ---- Results state ----
  const [results, setResults] = useState<api.ScanResult | null>(null)
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())

  // ---- Start a scan ----
  const handleStartScan = useCallback(async () => {
    setScanning(true)
    setScanError(null)
    setScanStatus(null)
    setResults(null)
    setExpandedRows(new Set())

    try {
      const { scan_id } = await api.startScan('default')
      setScanId(scan_id)
    } catch (err: unknown) {
      setScanError(err instanceof Error ? err.message : String(err))
      setScanning(false)
    }
  }, [])

  // ---- Poll scan status ----
  useEffect(() => {
    if (!scanning || !scanId) return

    const interval = setInterval(async () => {
      try {
        const status = await api.getScanStatus(scanId)
        setScanStatus(status)

        if (status.status === 'completed' || status.status === 'failed' || status.status === 'cancelled') {
          clearInterval(interval)
          setScanning(false)

          // Fetch results when completed
          if (status.status === 'completed') {
            try {
              const resList = await api.getScanResults(scanId)
              setResults(resList[0] ?? null)
            } catch {
              // Results might not be available yet, that's ok
            }
          }

          // Refresh history & distribution
          refetchHistory()
          refetchDist()
        }
      } catch (err: unknown) {
        clearInterval(interval)
        setScanError(err instanceof Error ? err.message : String(err))
        setScanning(false)
      }
    }, 2000)

    return () => clearInterval(interval)
  }, [scanning, scanId, refetchHistory, refetchDist])

  // ---- Toggle expanded row ----
  function toggleRow(findingId: string) {
    setExpandedRows((prev) => {
      const next = new Set(prev)
      if (next.has(findingId)) {
        next.delete(findingId)
      } else {
        next.add(findingId)
      }
      return next
    })
  }

  const dataError = historyError || distError

  return (
    <div className="space-y-6">
      {/* ----------------------------------------------------------------- */}
      {/* Header                                                            */}
      {/* ----------------------------------------------------------------- */}
      <PageHeader
        title="Security Scanner"
        description="Scan your environment for vulnerabilities and misconfigurations"
      >
        <Button
          onClick={handleStartScan}
          disabled={scanning}
        >
          {scanning ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Search className="mr-2 h-4 w-4" />
          )}
          {scanning ? 'Scanning...' : 'Scan Now'}
        </Button>
      </PageHeader>

      {/* ----------------------------------------------------------------- */}
      {/* Error banner                                                      */}
      {/* ----------------------------------------------------------------- */}
      {(dataError || scanError) && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-600 dark:text-red-400">
          <AlertTriangle className="mb-1 inline-block h-4 w-4" />{' '}
          {scanError ?? dataError}
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* Scan progress                                                     */}
      {/* ----------------------------------------------------------------- */}
      {scanning && scanStatus && (
        <Card className="border-cyan-500/30 glow-cyan">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Loader2 className="h-4 w-4 animate-spin text-cyan-600 dark:text-cyan-400" />
              Scan in Progress
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* Progress bar */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  {scanStatus.current_phase ?? 'Scanning...'}
                </span>
                <span className="font-mono font-medium text-cyan-600 dark:text-cyan-400">
                  {Math.round(scanStatus.progress)}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-cyan-500 transition-all duration-500"
                  style={{ width: `${Math.min(scanStatus.progress, 100)}%` }}
                />
              </div>
            </div>

            {/* Status details */}
            <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
              <span>
                Scan ID:{' '}
                <span className="font-mono text-foreground">
                  {scanStatus.id.slice(0, 8)}
                </span>
              </span>
              <StatusBadge status={scanStatus.status} />
              {scanStatus.estimated_completion && (
                <span>
                  ETA: {formatDateTime(scanStatus.estimated_completion)}
                </span>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* Results section                                                   */}
      {/* ----------------------------------------------------------------- */}
      {results && (
        <div className="space-y-4">
          {/* Severity distribution bar */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                Findings Distribution
              </CardTitle>
            </CardHeader>
            <CardContent>
              <SeverityBar
                data={{
                  critical: results.summary?.critical ?? 0,
                  high: results.summary?.high ?? 0,
                  medium: results.summary?.medium ?? 0,
                  low: results.summary?.low ?? 0,
                }}
              />
              <p className="mt-2 text-center text-sm text-muted-foreground">
                {formatNumber(results.summary?.total ?? results.findings.length)} total findings
              </p>
            </CardContent>
          </Card>

          {/* Results table */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Scan Results</CardTitle>
            </CardHeader>
            <CardContent>
              {results.findings.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No findings detected. Your environment looks clean.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-8" />
                      <TableHead>Severity</TableHead>
                      <TableHead>Location</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Title</TableHead>
                      <TableHead className="hidden lg:table-cell">
                        Description
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {results.findings.map((finding, idx) => {
                      const findingKey = finding.id ?? `finding-${idx}`
                      const isExpanded = expandedRows.has(findingKey)
                      const location = finding.location ?? finding.file_path ?? ''
                      const title = finding.title ?? finding.pattern_name ?? ''
                      return (
                        <>
                          <TableRow
                            key={findingKey}
                            className="cursor-pointer"
                            onClick={() => toggleRow(findingKey)}
                          >
                            <TableCell className="w-8 pr-0">
                              {isExpanded ? (
                                <ChevronDown className="h-4 w-4 text-muted-foreground" />
                              ) : (
                                <ChevronRight className="h-4 w-4 text-muted-foreground" />
                              )}
                            </TableCell>
                            <TableCell>
                              <Badge
                                className={cn(
                                  'capitalize',
                                  severityBgColor(finding.severity),
                                  severityColor(finding.severity),
                                )}
                              >
                                {finding.severity}
                              </Badge>
                            </TableCell>
                            <TableCell className="font-mono text-xs">
                              {location}
                            </TableCell>
                            <TableCell>{finding.category}</TableCell>
                            <TableCell>{title}</TableCell>
                            <TableCell className="hidden max-w-xs truncate lg:table-cell">
                              {finding.description}
                            </TableCell>
                          </TableRow>

                          {/* Expanded detail row */}
                          {isExpanded && (
                            <TableRow key={`${findingKey}-detail`}>
                              <TableCell colSpan={6} className="bg-muted/30">
                                <div className="space-y-2 p-2">
                                  <div>
                                    <p className="text-xs font-medium text-muted-foreground">
                                      Description
                                    </p>
                                    <p className="text-sm">
                                      {finding.description}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-xs font-medium text-muted-foreground">
                                      Recommendation
                                    </p>
                                    <p className="text-sm">
                                      {finding.recommendation ?? 'No recommendation available.'}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-xs font-medium text-muted-foreground">
                                      Location
                                    </p>
                                    <pre className="mt-1 overflow-x-auto rounded-md bg-background p-3 font-mono text-xs">
                                      {location}
                                    </pre>
                                  </div>
                                </div>
                              </TableCell>
                            </TableRow>
                          )}
                        </>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* Severity distribution (from history / when no active results)     */}
      {/* ----------------------------------------------------------------- */}
      {!results && distribution && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Overall Severity Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            {distLoading ? (
              <div className="flex h-[60px] items-center justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <SeverityBar
                data={{
                  critical: distribution.critical,
                  high: distribution.high,
                  medium: distribution.medium,
                  low: distribution.low,
                }}
              />
            )}
          </CardContent>
        </Card>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* History section                                                   */}
      {/* ----------------------------------------------------------------- */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <CardTitle className="text-base">Scan History</CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={refetchHistory}
            disabled={historyLoading}
          >
            {historyLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
          </Button>
        </CardHeader>
        <CardContent>
          {historyLoading ? (
            <TableSkeleton rows={4} />
          ) : !history || history.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No scan history yet. Run your first scan to get started.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Target</TableHead>
                  <TableHead>Findings</TableHead>
                  <TableHead>Critical</TableHead>
                  <TableHead>High</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((item) => (
                  <TableRow key={item.scan_id ?? item.id}>
                    <TableCell className="whitespace-nowrap text-sm">
                      {item.started_at ? formatDateTime(item.started_at) : '—'}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {item.target ?? '—'}
                    </TableCell>
                    <TableCell>
                      {formatNumber(item.findings_count)}
                    </TableCell>
                    <TableCell>
                      {(item.critical_count ?? 0) > 0 ? (
                        <span className="font-medium text-red-500">
                          {item.critical_count}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">0</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {(item.high_count ?? 0) > 0 ? (
                        <span className="font-medium text-orange-500">
                          {item.high_count}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">0</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={item.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
