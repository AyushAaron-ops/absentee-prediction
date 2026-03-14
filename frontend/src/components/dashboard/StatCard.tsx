import React from 'react'
import type { LucideIcon } from 'lucide-react'

interface Props {
  label: string
  value: string | number
  icon: LucideIcon
  sub?: string
  accent?: 'indigo' | 'red' | 'orange' | 'green'
}

const accents = {
  indigo: { icon: 'text-indigo-400', glow: 'hover:shadow-indigo-500/10', border: 'hover:border-indigo-500/30' },
  red: { icon: 'text-red-400', glow: 'hover:shadow-red-500/10', border: 'hover:border-red-500/30' },
  orange: { icon: 'text-orange-400', glow: 'hover:shadow-orange-500/10', border: 'hover:border-orange-500/30' },
  green: { icon: 'text-green-400', glow: 'hover:shadow-green-500/10', border: 'hover:border-green-500/30' },
}

export default function StatCard({ label, value, icon: Icon, sub, accent = 'indigo' }: Props) {
  const a = accents[accent]
  return (
    <div
      className={`bg-[#1a1d27] rounded-xl p-5 border border-[#2d3148] card-hover hover:shadow-lg ${a.glow} ${a.border} transition-all`}
    >
      <div className="flex items-start justify-between mb-3">
        <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">{label}</span>
        <div className={`p-2 rounded-lg bg-white/5 ${a.icon}`}>
          <Icon size={15} />
        </div>
      </div>
      <div className="font-mono text-2xl font-semibold text-slate-100">{value}</div>
      {sub && <div className="text-xs text-slate-500 mt-1">{sub}</div>}
    </div>
  )
}
