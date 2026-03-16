'use client'

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import { formatDate } from '@/lib/utils'

interface AttackTimelineProps {
  data: Array<{
    date: string
    critical: number
    high: number
    medium: number
    low: number
  }>
}

const SEVERITY_COLORS = {
  critical: '#ef4444',
  high: '#f97316',
  medium: '#eab308',
  low: '#3b82f6',
} as const

interface TooltipPayloadEntry {
  name: string
  value: number
  color: string
}

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: TooltipPayloadEntry[]
  label?: string
}) {
  if (!active || !payload?.length) return null

  return (
    <div
      style={{
        background: 'hsl(240, 10%, 3.9%)',
        border: '1px solid hsl(240, 3.7%, 15.9%)',
        borderRadius: 8,
        padding: '8px 12px',
      }}
    >
      <p
        style={{
          fontSize: 12,
          color: 'hsl(240, 5%, 64.9%)',
          margin: '0 0 6px',
        }}
      >
        {label}
      </p>
      {payload.map((entry) => (
        <div
          key={entry.name}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 12,
            color: 'hsl(240, 5%, 64.9%)',
            marginBottom: 2,
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              backgroundColor: entry.color,
              display: 'inline-block',
            }}
          />
          <span style={{ textTransform: 'capitalize' }}>{entry.name}:</span>
          <span style={{ color: '#fff', fontWeight: 600 }}>{entry.value}</span>
        </div>
      ))}
    </div>
  )
}

export function AttackTimeline({ data }: AttackTimelineProps) {
  const formatted = data.map((d) => ({
    ...d,
    dateLabel: formatDate(d.date),
  }))

  return (
    <ResponsiveContainer width="100%" height={300}>
      <AreaChart
        data={formatted}
        margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
      >
        <defs>
          <linearGradient id="criticalGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ef4444" stopOpacity={0.4} />
            <stop offset="100%" stopColor="#ef4444" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="highGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f97316" stopOpacity={0.4} />
            <stop offset="100%" stopColor="#f97316" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="mediumGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#eab308" stopOpacity={0.4} />
            <stop offset="100%" stopColor="#eab308" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="lowGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.4} />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
          </linearGradient>
        </defs>
        <XAxis
          dataKey="dateLabel"
          tick={{ fontSize: 11, fill: 'hsl(240, 5%, 64.9%)' }}
          axisLine={{ stroke: 'hsl(240, 3.7%, 15.9%)' }}
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: 11, fill: 'hsl(240, 5%, 64.9%)' }}
          axisLine={{ stroke: 'hsl(240, 3.7%, 15.9%)' }}
          tickLine={false}
          width={40}
        />
        <Tooltip content={<CustomTooltip />} />
        <Legend
          verticalAlign="bottom"
          height={30}
          iconSize={8}
          iconType="circle"
          wrapperStyle={{ fontSize: 11, color: 'hsl(240, 5%, 64.9%)' }}
        />
        <Area
          type="monotone"
          dataKey="critical"
          stackId="attacks"
          stroke={SEVERITY_COLORS.critical}
          fill="url(#criticalGrad)"
          strokeWidth={1.5}
        />
        <Area
          type="monotone"
          dataKey="high"
          stackId="attacks"
          stroke={SEVERITY_COLORS.high}
          fill="url(#highGrad)"
          strokeWidth={1.5}
        />
        <Area
          type="monotone"
          dataKey="medium"
          stackId="attacks"
          stroke={SEVERITY_COLORS.medium}
          fill="url(#mediumGrad)"
          strokeWidth={1.5}
        />
        <Area
          type="monotone"
          dataKey="low"
          stackId="attacks"
          stroke={SEVERITY_COLORS.low}
          fill="url(#lowGrad)"
          strokeWidth={1.5}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
