'use client'

import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts'

interface SecurityGaugeProps {
  score: number
}

function getScoreColor(score: number): string {
  if (score <= 40) return '#ef4444'
  if (score <= 70) return '#eab308'
  return '#22c55e'
}

export function SecurityGauge({ score }: SecurityGaugeProps) {
  const clamped = Math.max(0, Math.min(100, score))
  const color = getScoreColor(clamped)

  const data = [
    { name: 'score', value: clamped },
    { name: 'remaining', value: 100 - clamped },
  ]

  return (
    <div style={{ width: 200, height: 200, position: 'relative' }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            startAngle={90}
            endAngle={-270}
            innerRadius={70}
            outerRadius={90}
            dataKey="value"
            stroke="none"
          >
            <Cell fill={color} />
            <Cell fill="hsl(240, 3.7%, 15.9%)" />
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          textAlign: 'center',
        }}
      >
        <span
          style={{
            fontSize: 36,
            fontWeight: 700,
            color,
            lineHeight: 1,
          }}
        >
          {clamped}
        </span>
        <span
          style={{
            display: 'block',
            fontSize: 12,
            color: 'hsl(240, 5%, 64.9%)',
            marginTop: 2,
          }}
        >
          / 100
        </span>
      </div>
    </div>
  )
}
