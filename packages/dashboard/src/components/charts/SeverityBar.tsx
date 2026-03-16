'use client'

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'

interface SeverityBarProps {
  data: {
    critical: number
    high: number
    medium: number
    low: number
  }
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
}: {
  active?: boolean
  payload?: TooltipPayloadEntry[]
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

export function SeverityBar({ data }: SeverityBarProps) {
  const chartData = [
    {
      name: 'Severity',
      critical: data.critical,
      high: data.high,
      medium: data.medium,
      low: data.low,
    },
  ]

  return (
    <ResponsiveContainer width="100%" height={60}>
      <BarChart
        data={chartData}
        layout="vertical"
        margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
      >
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="name" hide />
        <Tooltip
          content={<CustomTooltip />}
          cursor={{ fill: 'hsl(240, 3.7%, 15.9%)', opacity: 0.3 }}
        />
        <Legend
          verticalAlign="bottom"
          height={24}
          iconSize={8}
          iconType="circle"
          wrapperStyle={{ fontSize: 11, color: 'hsl(240, 5%, 64.9%)' }}
        />
        <Bar
          dataKey="critical"
          stackId="severity"
          fill={SEVERITY_COLORS.critical}
          radius={[4, 0, 0, 4]}
        />
        <Bar
          dataKey="high"
          stackId="severity"
          fill={SEVERITY_COLORS.high}
        />
        <Bar
          dataKey="medium"
          stackId="severity"
          fill={SEVERITY_COLORS.medium}
        />
        <Bar
          dataKey="low"
          stackId="severity"
          fill={SEVERITY_COLORS.low}
          radius={[0, 4, 4, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  )
}
