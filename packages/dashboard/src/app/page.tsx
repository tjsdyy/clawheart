'use client'

import { Shield, AlertTriangle, TrendingUp, Activity, RefreshCw, Loader2 } from 'lucide-react'

import { useApi } from '@/hooks/use-api'
import * as api from '@/lib/api'
import { formatCost, formatNumber, formatDateTime, severityColor, severityBgColor, cn } from '@/lib/utils'
import { PageHeader } from '@/components/layout/PageHeader'
import { SecurityGauge } from '@/components/charts/SecurityGauge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

// ---------------------------------------------------------------------------
// Helper: score-based text color
// ---------------------------------------------------------------------------
function scoreColor(score: number): string {
  if (score <= 40) return 'text-red-500'
  if (score <= 70) return 'text-yellow-500'
  return 'text-emerald-500'
}

// ---------------------------------------------------------------------------
// Skeleton placeholder shown while data loads
// ---------------------------------------------------------------------------
function MetricCardSkeleton() {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <div className="h-4 w-24 animate-pulse rounded bg-muted" />
        <div className="h-5 w-5 animate-pulse rounded bg-muted" />
      </CardHeader>
      <CardContent>
        <div className="h-8 w-20 animate-pulse rounded bg-muted" />
      </CardContent>
    </Card>
  )
}

function AlertListSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-start gap-3">
          <div className="h-5 w-14 animate-pulse rounded-full bg-muted" />
          <div className="flex-1 space-y-1">
            <div className="h-4 w-full animate-pulse rounded bg-muted" />
            <div className="h-3 w-24 animate-pulse rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Overview page
// ---------------------------------------------------------------------------
export default function Overview() {
  const {
    data: stats,
    loading: statsLoading,
    error: statsError,
    refetch: refetchStats,
  } = useApi(() => api.getOverviewStats())

  const {
    data: alerts,
    loading: alertsLoading,
    error: alertsError,
    refetch: refetchAlerts,
  } = useApi(() => api.getAlerts())

  const loading = statsLoading || alertsLoading
  const error = statsError || alertsError

  function handleRefresh() {
    refetchStats()
    refetchAlerts()
  }

  // Compute a "monthly cost" proxy from overview stats (using risk_score as a
  // stand-in since the overview endpoint doesn't provide cost directly -- the
  // real cost is on the Cost page). We'll just show a placeholder when stats
  // are unavailable.
  const securityScore = stats?.security_score ?? 0
  const monthlyCost = 0 // Placeholder -- cost data comes from the Cost page

  return (
    <div className="space-y-6">
      {/* ----------------------------------------------------------------- */}
      {/* Header                                                            */}
      {/* ----------------------------------------------------------------- */}
      <PageHeader title="Overview" description="Security posture at a glance">
        <Button
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          disabled={loading}
        >
          {loading ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="mr-2 h-4 w-4" />
          )}
          Refresh
        </Button>
      </PageHeader>

      {/* ----------------------------------------------------------------- */}
      {/* Error banner                                                      */}
      {/* ----------------------------------------------------------------- */}
      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-600 dark:text-red-400">
          <AlertTriangle className="mb-1 inline-block h-4 w-4" /> Failed to
          load data: {error}
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* Top metric cards (2x2 mobile, 4 cols desktop)                     */}
      {/* ----------------------------------------------------------------- */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {/* 1. Security Score */}
        {statsLoading ? (
          <MetricCardSkeleton />
        ) : (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Security Score
              </CardTitle>
              <Shield className={cn('h-5 w-5', scoreColor(securityScore))} />
            </CardHeader>
            <CardContent>
              <p className={cn('text-3xl font-bold', scoreColor(securityScore))}>
                {securityScore}
                <span className="ml-1 text-base font-normal text-muted-foreground">
                  / 100
                </span>
              </p>
            </CardContent>
          </Card>
        )}

        {/* 2. Total Findings */}
        {statsLoading ? (
          <MetricCardSkeleton />
        ) : (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Findings
              </CardTitle>
              <AlertTriangle className="h-5 w-5 text-orange-500" />
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <p className="text-3xl font-bold">
                  {formatNumber(stats?.total_scans ?? 0)}
                </p>
                {(stats?.critical_findings ?? 0) > 0 && (
                  <Badge className="bg-red-500/15 text-red-600 hover:bg-red-500/25 dark:bg-red-500/20 dark:text-red-400 dark:hover:bg-red-500/30">
                    {stats!.critical_findings} critical
                  </Badge>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* 3. Monthly Cost */}
        {statsLoading ? (
          <MetricCardSkeleton />
        ) : (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Monthly Cost
              </CardTitle>
              <TrendingUp className="h-5 w-5 text-cyan-500" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{formatCost(monthlyCost)}</p>
            </CardContent>
          </Card>
        )}

        {/* 4. Prompts Blocked */}
        {statsLoading ? (
          <MetricCardSkeleton />
        ) : (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Prompts Blocked
              </CardTitle>
              <Shield className="h-5 w-5 text-primary" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">
                {formatNumber(stats?.prompts_blocked ?? 0)}
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* Middle section: gauge + recent alerts                             */}
      {/* ----------------------------------------------------------------- */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Security Gauge (2/3) */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Security Score</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center py-4">
            {statsLoading ? (
              <div className="flex h-[200px] w-[200px] items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                <SecurityGauge score={securityScore} />
                <p className="mt-4 text-sm text-muted-foreground">
                  {securityScore > 70
                    ? 'Your environment is well secured.'
                    : securityScore > 40
                      ? 'Some issues require attention.'
                      : 'Critical vulnerabilities detected.'}
                </p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Right: Recent Alerts (1/3) */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Alerts</CardTitle>
          </CardHeader>
          <CardContent>
            {alertsLoading ? (
              <AlertListSkeleton />
            ) : !alerts || alerts.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No recent alerts.
              </p>
            ) : (
              <ul className="space-y-3">
                {alerts.slice(0, 5).map((alert) => (
                  <li
                    key={alert.id}
                    className="flex items-start gap-3 rounded-md border border-border/50 p-3"
                  >
                    <Badge
                      className={cn(
                        'mt-0.5 shrink-0 capitalize',
                        severityBgColor(alert.severity),
                        severityColor(alert.severity),
                      )}
                    >
                      {alert.severity}
                    </Badge>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{alert.message}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {formatDateTime(alert.timestamp)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* Bottom: Quick stats                                               */}
      {/* ----------------------------------------------------------------- */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Scans Completed
            </CardTitle>
            <Activity className="h-5 w-5 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <div className="h-8 w-16 animate-pulse rounded bg-muted" />
            ) : (
              <p className="text-2xl font-bold">
                {formatNumber(stats?.total_scans ?? 0)}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              APIs Monitored
            </CardTitle>
            <Activity className="h-5 w-5 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <div className="h-8 w-16 animate-pulse rounded bg-muted" />
            ) : (
              <p className="text-2xl font-bold">
                {formatNumber(stats?.skills_monitored ?? 0)}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
