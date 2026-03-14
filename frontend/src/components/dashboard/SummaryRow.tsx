import React from 'react'
import { Users, Building2, TrendingDown, AlertTriangle } from 'lucide-react'
import StatCard from './StatCard'
import type { DashboardSummary } from '../../types'

interface Props {
  data: DashboardSummary
}

export default function SummaryRow({ data }: Props) {
  const s = data.summary
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <StatCard
        label="Total Stations"
        value={s.total_stations}
        icon={Building2}
        sub="Active workstations"
        accent="indigo"
      />
      <StatCard
        label="Total Workers"
        value={s.total_workers}
        icon={Users}
        sub={`${data.company_name}`}
        accent="green"
      />
      <StatCard
        label="Avg Daily Absentees"
        value={s.avg_daily_absentees.toFixed(1)}
        icon={TrendingDown}
        sub={`Busiest: ${s.busiest_absence_day}`}
        accent="orange"
      />
      <StatCard
        label="Critical Alert Days"
        value={s.days_with_critical_alerts}
        icon={AlertTriangle}
        sub={`of ${data.prediction_window_days} working days`}
        accent="red"
      />
    </div>
  )
}
