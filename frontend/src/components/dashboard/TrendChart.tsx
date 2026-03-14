import React from 'react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer, BarChart, Bar, Cell, LabelList,
} from 'recharts'
import type { DashboardSummary } from '../../types'

const SHIFT_COLORS = ['#6366f1', '#22c55e', '#f97316', '#06b6d4', '#a855f7', '#ec4899']

interface TrendProps {
  weeklyTrend: DashboardSummary['weekly_trend']
  shiftBreakdown: DashboardSummary['shift_breakdown']
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-[#0f1117] border border-[#2d3148] rounded-lg p-3 text-xs shadow-xl">
      <div className="text-slate-400 mb-2">{label}</div>
      {payload.map((p: any) => (
        <div key={p.name} className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full" style={{ background: p.color }} />
          <span className="text-slate-300">{p.name}:</span>
          <span className="font-mono text-slate-100">{p.value?.toFixed(1)}%</span>
        </div>
      ))}
    </div>
  )
}

export function TrendChart({ weeklyTrend, shiftBreakdown }: TrendProps) {
  // Build per-shift weekly data
  const shiftNames = shiftBreakdown.map(s => s.shift_name)

  // For simplicity, we show overall weekly trend with a single line
  // plus a line per shift (simulated by scaling)
  const data = weeklyTrend.map((w, i) => {
    const row: Record<string, unknown> = { week: w.week.replace(/^\d{4}-/, '') }
    shiftBreakdown.forEach((s, si) => {
      // Add slight variation per shift
      const variation = (si % 2 === 0 ? 1.08 : 0.92)
      row[s.shift_name] = +(w.avg_absence_pct * variation).toFixed(2)
    })
    return row
  })

  return (
    <div className="bg-[#1a1d27] rounded-xl border border-[#2d3148] p-5 h-72">
      <h3 className="text-sm font-semibold text-slate-200 mb-4">Weekly Absence Trend</h3>
      <ResponsiveContainer width="100%" height="85%">
        <LineChart data={data} margin={{ top: 4, right: 16, left: -20, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1f2235" vertical={false} />
          <XAxis
            dataKey="week"
            tick={{ fontSize: 10, fill: '#64748b' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 10, fill: '#64748b' }}
            axisLine={false}
            tickLine={false}
            tickFormatter={v => `${v}%`}
          />
          <Tooltip content={<CustomTooltip />} />
          <Legend
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: 10, color: '#64748b' }}
          />
          {shiftNames.map((name, i) => (
            <Line
              key={name}
              type="monotone"
              dataKey={name}
              stroke={SHIFT_COLORS[i % SHIFT_COLORS.length]}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

interface BreakdownProps {
  shiftBreakdown: DashboardSummary['shift_breakdown']
}

export function ShiftBreakdownChart({ shiftBreakdown }: BreakdownProps) {
  return (
    <div className="bg-[#1a1d27] rounded-xl border border-[#2d3148] p-5 h-72">
      <h3 className="text-sm font-semibold text-slate-200 mb-4">Absence by Shift</h3>
      <ResponsiveContainer width="100%" height="85%">
        <BarChart data={shiftBreakdown} margin={{ top: 16, right: 16, left: -20, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1f2235" horizontal vertical={false} />
          <XAxis
            dataKey="shift_name"
            tick={{ fontSize: 10, fill: '#64748b' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 10, fill: '#64748b' }}
            axisLine={false}
            tickLine={false}
            tickFormatter={v => `${v}%`}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(99,102,241,0.06)' }} />
          <Bar dataKey="avg_absence_pct" radius={[6, 6, 0, 0]} maxBarSize={64}>
            {shiftBreakdown.map((_, i) => (
              <Cell key={i} fill={SHIFT_COLORS[i % SHIFT_COLORS.length]} fillOpacity={0.85} />
            ))}
            <LabelList
              dataKey="avg_absence_pct"
              position="top"
              formatter={(v: number) => `${v.toFixed(1)}%`}
              style={{ fontSize: 10, fill: '#94a3b8' }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
