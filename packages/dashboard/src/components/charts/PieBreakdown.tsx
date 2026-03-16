'use client'

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'

interface PieBreakdownProps {
  data: Array<{ name: string; value: number }>
  title?: string
}

const PALETTE = [
  '#22c55e',
  '#3b82f6',
  '#eab308',
  '#ef4444',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
  '#f97316',
]

interface TooltipPayloadEntry {
  name: string
  value: number
  payload: { fill: string }
}

function CustomTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: TooltipPayloadEntry[]
}) {
  if (!active || !payload?.length) return null

  const entry = payload[0]

  return (
    <div
      style={{
        background: 'hsl(240, 10%, 3.9%)',
        border: '1px solid hsl(240, 3.7%, 15.9%)',
        borderRadius: 8,
        padding: '8px 12px',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          fontSize: 12,
        }}
      >
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            backgroundColor: entry.payload.fill,
            display: 'inline-block',
          }}
        />
        <span style={{ color: 'hsl(240, 5%, 64.9%)' }}>{entry.name}:</span>
        <span style={{ color: '#fff', fontWeight: 600 }}>{entry.value}</span>
      </div>
    </div>
  )
}

export function PieBreakdown({ data, title }: PieBreakdownProps) {
  const total = data.reduce((sum, d) => sum + d.value, 0)

  return (
    <div>
      {title && (
        <p
          style={{
            fontSize: 13,
            fontWeight: 500,
            color: 'hsl(240, 5%, 64.9%)',
            margin: '0 0 4px',
            textAlign: 'center',
          }}
        >
          {title}
        </p>
      )}
      <div style={{ position: 'relative' }}>
        <ResponsiveContainer width="100%" height={250}>
          <PieChart>
            <Pie
              data={data}
              cx="40%"
              cy="50%"
              innerRadius={60}
              outerRadius={80}
              dataKey="value"
              stroke="none"
            >
              {data.map((_, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={PALETTE[index % PALETTE.length]}
                />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
            <Legend
              layout="vertical"
              align="right"
              verticalAlign="middle"
              iconSize={8}
              iconType="circle"
              wrapperStyle={{ fontSize: 11, color: 'hsl(240, 5%, 64.9%)' }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div
          style={{
            position: 'absolute',
            top: '50%',
            left: '40%',
            transform: 'translate(-50%, -50%)',
            textAlign: 'center',
            pointerEvents: 'none',
          }}
        >
          <span
            style={{
              fontSize: 22,
              fontWeight: 700,
              color: '#fff',
              lineHeight: 1,
            }}
          >
            {total}
          </span>
          <span
            style={{
              display: 'block',
              fontSize: 10,
              color: 'hsl(240, 5%, 64.9%)',
              marginTop: 2,
            }}
          >
            total
          </span>
        </div>
      </div>
    </div>
  )
}
