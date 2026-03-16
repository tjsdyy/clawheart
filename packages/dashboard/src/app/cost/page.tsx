'use client'

import { useState, useMemo } from 'react'
import { Loader2, DollarSign, TrendingUp, CalendarDays, ShieldCheck, Lightbulb, Save } from 'lucide-react'
import { useApi } from '@/hooks/use-api'
import * as api from '@/lib/api'
import { formatCost, formatNumber, cn } from '@/lib/utils'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { CostTrendLine } from '@/components/charts/CostTrendLine'
import { PieBreakdown } from '@/components/charts/PieBreakdown'

const TIME_RANGE_OPTIONS = [
  { value: '7', label: '7 days' },
  { value: '14', label: '14 days' },
  { value: '30', label: '30 days' },
]

export default function CostMonitor() {
  const [days, setDays] = useState('7')
  const [activeTab, setActiveTab] = useState('by-skill')
  const [budgetForm, setBudgetForm] = useState({
    daily_limit: '',
    monthly_limit: '',
    alert_threshold: '',
  })
  const [saving, setSaving] = useState(false)

  const daysNum = Number(days)

  const { data: skillUsage, loading: skillLoading } = useApi(
    () => api.getUsage({ group_by: 'skill', days: daysNum }),
    [daysNum],
  )

  const { data: modelUsage, loading: modelLoading } = useApi(
    () => api.getUsage({ group_by: 'model', days: daysNum }),
    [daysNum],
  )

  const { data: trends, loading: trendsLoading } = useApi(
    () => api.getCostTrends(daysNum),
    [daysNum],
  )

  const { data: budget, loading: budgetLoading, refetch: refetchBudget } = useApi(
    () => api.getBudget(),
    [],
  )

  const { data: suggestions, loading: suggestionsLoading } = useApi(
    () => api.getSuggestions(),
    [],
  )

  // Computed values
  const todayCost = budget?.current_daily_spend ?? 0
  const monthCost = budget?.current_monthly_spend ?? 0
  const dailyLimit = budget?.daily_limit ?? 0
  const monthlyLimit = budget?.monthly_limit ?? 0

  const avgDaily = useMemo(() => {
    if (!trends || trends.length === 0) return 0
    const total = trends.reduce((sum, t) => sum + t.cost, 0)
    return total / trends.length
  }, [trends])

  const budgetStatus = useMemo(() => {
    if (!budget) return 'ok'
    const ml = budget.monthly_limit ?? Infinity
    if (budget.current_monthly_spend >= ml) return 'exceeded'
    if (budget.current_monthly_spend >= ml * budget.alert_threshold) return 'warning'
    return 'ok'
  }, [budget])

  const skillPieData = useMemo(() => {
    if (!skillUsage) return []
    return skillUsage.map((g) => ({ name: g.name, value: g.total_cost }))
  }, [skillUsage])

  const modelPieData = useMemo(() => {
    if (!modelUsage) return []
    return modelUsage.map((g) => ({ name: g.name, value: g.total_cost }))
  }, [modelUsage])

  const trendChartData = useMemo(() => {
    if (!trends) return []
    return trends.map((t) => ({ date: t.date, cost: t.cost }))
  }, [trends])

  // Budget save handler
  async function handleSaveBudget() {
    setSaving(true)
    try {
      const update: Partial<api.BudgetConfig> = {}
      if (budgetForm.daily_limit) update.daily_limit = Number(budgetForm.daily_limit)
      if (budgetForm.monthly_limit) update.monthly_limit = Number(budgetForm.monthly_limit)
      if (budgetForm.alert_threshold) update.alert_threshold = Number(budgetForm.alert_threshold)
      await api.updateBudget(update)
      refetchBudget()
      setBudgetForm({ daily_limit: '', monthly_limit: '', alert_threshold: '' })
    } catch {
      // Error handling managed by UI state
    } finally {
      setSaving(false)
    }
  }

  const isLoading = skillLoading || modelLoading || trendsLoading || budgetLoading

  if (isLoading && !skillUsage && !modelUsage && !trends && !budget) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Cost Monitor" description="Track API costs and manage budgets">
        <Select
          value={days}
          onValueChange={setDays}
          options={TIME_RANGE_OPTIONS}
          className="w-32"
        />
      </PageHeader>

      {/* Top stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Today's Cost */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today's Cost</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCost(todayCost)}</div>
            <p className="text-xs text-muted-foreground">
              {dailyLimit > 0
                ? `${formatCost(dailyLimit)} daily limit`
                : 'No daily limit set'}
            </p>
            {dailyLimit > 0 && (
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    'h-full rounded-full transition-all',
                    todayCost >= dailyLimit ? 'bg-red-500' : todayCost >= dailyLimit * 0.8 ? 'bg-yellow-500' : 'bg-green-500',
                  )}
                  style={{ width: `${Math.min((todayCost / dailyLimit) * 100, 100)}%` }}
                />
              </div>
            )}
          </CardContent>
        </Card>

        {/* This Month */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">This Month</CardTitle>
            <CalendarDays className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCost(monthCost)}</div>
            <p className="text-xs text-muted-foreground">
              {monthlyLimit > 0
                ? `${formatCost(monthlyLimit)} monthly limit`
                : 'No monthly limit set'}
            </p>
            {monthlyLimit > 0 && (
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    'h-full rounded-full transition-all',
                    monthCost >= monthlyLimit ? 'bg-red-500' : monthCost >= monthlyLimit * 0.8 ? 'bg-yellow-500' : 'bg-green-500',
                  )}
                  style={{ width: `${Math.min((monthCost / monthlyLimit) * 100, 100)}%` }}
                />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Avg Daily */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Daily</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCost(avgDaily)}</div>
            <p className="text-xs text-muted-foreground">
              Over last {days} days
            </p>
          </CardContent>
        </Card>

        {/* Budget Status */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Budget Status</CardTitle>
            <ShieldCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Badge
                className={cn(
                  budgetStatus === 'ok' && 'bg-green-500/20 text-green-600 dark:text-green-400 border-green-500/30',
                  budgetStatus === 'warning' && 'bg-yellow-500/20 text-yellow-600 dark:text-yellow-400 border-yellow-500/30',
                  budgetStatus === 'exceeded' && 'bg-red-500/20 text-red-600 dark:text-red-400 border-red-500/30',
                )}
              >
                {budgetStatus === 'ok' && 'On Track'}
                {budgetStatus === 'warning' && 'Warning'}
                {budgetStatus === 'exceeded' && 'Exceeded'}
              </Badge>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {budgetStatus === 'ok' && 'Spending within budget limits'}
              {budgetStatus === 'warning' && 'Approaching monthly budget limit'}
              {budgetStatus === 'exceeded' && 'Monthly budget limit exceeded'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs section */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="by-skill">By Skill</TabsTrigger>
          <TabsTrigger value="by-model">By Model</TabsTrigger>
          <TabsTrigger value="by-day">By Day</TabsTrigger>
          <TabsTrigger value="suggestions">Suggestions</TabsTrigger>
        </TabsList>

        {/* By Skill */}
        <TabsContent value="by-skill">
          <Card>
            <CardContent className="pt-6">
              {skillLoading ? (
                <div className="flex h-64 items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : !skillUsage || skillUsage.length === 0 ? (
                <p className="py-12 text-center text-muted-foreground">No usage data available.</p>
              ) : (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <PieBreakdown data={skillPieData} title="Cost by Skill" />
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Skill</TableHead>
                        <TableHead className="text-right">Cost</TableHead>
                        <TableHead className="text-right">Tokens</TableHead>
                        <TableHead className="text-right">Requests</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {skillUsage.map((group) => (
                        <TableRow key={group.name}>
                          <TableCell className="font-medium">{group.name}</TableCell>
                          <TableCell className="text-right">{formatCost(group.total_cost)}</TableCell>
                          <TableCell className="text-right">{formatNumber(group.total_tokens)}</TableCell>
                          <TableCell className="text-right">{formatNumber(group.request_count)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* By Model */}
        <TabsContent value="by-model">
          <Card>
            <CardContent className="pt-6">
              {modelLoading ? (
                <div className="flex h-64 items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : !modelUsage || modelUsage.length === 0 ? (
                <p className="py-12 text-center text-muted-foreground">No usage data available.</p>
              ) : (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <PieBreakdown data={modelPieData} title="Cost by Model" />
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Model</TableHead>
                        <TableHead className="text-right">Cost</TableHead>
                        <TableHead className="text-right">Tokens</TableHead>
                        <TableHead className="text-right">Requests</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {modelUsage.map((group) => (
                        <TableRow key={group.name}>
                          <TableCell className="font-medium">{group.name}</TableCell>
                          <TableCell className="text-right">{formatCost(group.total_cost)}</TableCell>
                          <TableCell className="text-right">{formatNumber(group.total_tokens)}</TableCell>
                          <TableCell className="text-right">{formatNumber(group.request_count)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* By Day */}
        <TabsContent value="by-day">
          <Card>
            <CardContent className="pt-6">
              {trendsLoading ? (
                <div className="flex h-64 items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : !trends || trends.length === 0 ? (
                <p className="py-12 text-center text-muted-foreground">No trend data available.</p>
              ) : (
                <CostTrendLine data={trendChartData} />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Suggestions */}
        <TabsContent value="suggestions">
          <div className="space-y-3">
            {suggestionsLoading ? (
              <div className="flex h-64 items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : !suggestions || suggestions.length === 0 ? (
              <Card>
                <CardContent className="pt-6">
                  <p className="py-12 text-center text-muted-foreground">No optimization suggestions at this time.</p>
                </CardContent>
              </Card>
            ) : (
              suggestions.map((suggestion, idx) => (
                <Card key={idx}>
                  <CardContent className="flex items-start gap-3 pt-6">
                    <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-yellow-500" />
                    <div>
                      <p className="text-sm font-medium">{suggestion.title}</p>
                      <p className="text-xs text-muted-foreground">{suggestion.description}</p>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Budget configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Budget Configuration</CardTitle>
          <CardDescription>Set spending limits and alert thresholds</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            {/* Current spend vs limits */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Daily Spend</span>
                  <span>
                    {formatCost(todayCost)} / {dailyLimit > 0 ? formatCost(dailyLimit) : '--'}
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all',
                      dailyLimit > 0 && todayCost >= dailyLimit
                        ? 'bg-red-500'
                        : dailyLimit > 0 && todayCost >= dailyLimit * 0.8
                          ? 'bg-yellow-500'
                          : 'bg-green-500',
                    )}
                    style={{
                      width: dailyLimit > 0 ? `${Math.min((todayCost / dailyLimit) * 100, 100)}%` : '0%',
                    }}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Monthly Spend</span>
                  <span>
                    {formatCost(monthCost)} / {monthlyLimit > 0 ? formatCost(monthlyLimit) : '--'}
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all',
                      monthlyLimit > 0 && monthCost >= monthlyLimit
                        ? 'bg-red-500'
                        : monthlyLimit > 0 && monthCost >= monthlyLimit * 0.8
                          ? 'bg-yellow-500'
                          : 'bg-green-500',
                    )}
                    style={{
                      width: monthlyLimit > 0 ? `${Math.min((monthCost / monthlyLimit) * 100, 100)}%` : '0%',
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Budget form */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Daily Limit ($)</label>
                <Input
                  type="number"
                  placeholder={dailyLimit > 0 ? String(dailyLimit) : '0.00'}
                  value={budgetForm.daily_limit}
                  onChange={(e) =>
                    setBudgetForm((prev) => ({ ...prev, daily_limit: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Monthly Limit ($)</label>
                <Input
                  type="number"
                  placeholder={monthlyLimit > 0 ? String(monthlyLimit) : '0.00'}
                  value={budgetForm.monthly_limit}
                  onChange={(e) =>
                    setBudgetForm((prev) => ({ ...prev, monthly_limit: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Alert Threshold (0-1)</label>
                <Input
                  type="number"
                  step="0.05"
                  min="0"
                  max="1"
                  placeholder={budget?.alert_threshold ? String(budget.alert_threshold) : '0.80'}
                  value={budgetForm.alert_threshold}
                  onChange={(e) =>
                    setBudgetForm((prev) => ({ ...prev, alert_threshold: e.target.value }))
                  }
                />
              </div>
            </div>
          </div>
        </CardContent>
        <CardFooter>
          <Button onClick={handleSaveBudget} disabled={saving}>
            {saving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Save Budget
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}
