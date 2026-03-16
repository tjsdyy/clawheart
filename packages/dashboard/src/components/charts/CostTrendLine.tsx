'use client'

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { formatDate, formatCost } from '@/lib/utils'

interface CostTrendLineProps {
  data: Array<{ date: string; cost: number }>
}

interface TooltipPayloadEntry {
  value: number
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
      <p style={{ fontSize: 12, color: 'hsl(240, 5%, 64.9%)', margin: 0 }}>
        {label}
      </p>
      <p
        style={{
          fontSize: 14,
          fontWeight: 600,
          color: '#22c55e',
          margin: '4px 0 0',
        }}
      >
        {formatCost(payload[0].value)}
      </p>
    </div>
  )
}

export function CostTrendLine({ data }: CostTrendLineProps) {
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
          <linearGradient id="costGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22c55e" stopOpacity={0.3} />
            <stop offset="100%" stopColor="#22c55e" stopOpacity={0} />
          </linearGradient>
        </defs>
        <XAxis
          dataKey="dateLabel"
          tick={{ fontSize: 11, fill: 'hsl(240, 5%, 64.9%)' }}
          axisLine={{ stroke: 'hsl(240, 3.7%, 15.9%)' }}
          tickLine={false}
        />
        <YAxis
          tickFormatter={(v: number) => `$${v}`}
          tick={{ fontSize: 11, fill: 'hsl(240, 5%, 64.9%)' }}
          axisLine={{ stroke: 'hsl(240, 3.7%, 15.9%)' }}
          tickLine={false}
          width={50}
        />
        <Tooltip content={<CustomTooltip />} />
        <Area
          type="monotone"
          dataKey="cost"
          stroke="#22c55e"
          strokeWidth={2}
          fill="url(#costGradient)"
          dot={false}
          activeDot={{
            r: 4,
            fill: '#22c55e',
            stroke: 'hsl(240, 10%, 3.9%)',
            strokeWidth: 2,
          }}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
