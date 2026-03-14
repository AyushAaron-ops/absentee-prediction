import React, { useState } from 'react'
import PageWrapper from '../components/layout/PageWrapper'
import SummaryRow from '../components/dashboard/SummaryRow'
import AbsenceHeatmap from '../components/dashboard/AbsenceHeatmap'
import { TrendChart } from '../components/dashboard/TrendChart'
import { ShiftBreakdownChart } from '../components/dashboard/ShiftBreakdownChart'
import CriticalStationsTable from '../components/dashboard/CriticalStationsTable'
import { PageSkeleton } from '../components/shared/LoadingSpinner'
import ErrorBanner from '../components/shared/ErrorBanner'
import { useDashboard } from '../hooks/useDashboard'
import { useHeatmap, useCritical } from '../hooks/usePredictions'
import { RefreshCw } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'

export default function Dashboard() {
  const [days, setDays] = useState(30)
  const [selectedShift, setSelectedShift] = useState('all')
  const qc = useQueryClient()

  const { data: summary, isLoading: sumLoading, error: sumError } = useDashboard(days)
  const { data: heatmapData, isLoading: hmLoading } = useHeatmap(days, selectedShift)
  const { data: criticalData, isLoading: critLoading } = useCritical(days)

  const isLoading = sumLoading || hmLoading || critLoading

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['dashboard'] })
    qc.invalidateQueries({ queryKey: ['heatmap'] })
    qc.invalidateQueries({ queryKey: ['critical'] })
  }

  if (isLoading && !summary) return <PageSkeleton />

  if (sumError) {
    return (
      <PageWrapper>
        <ErrorBanner message={(sumError as Error).message} />
      </PageWrapper>
    )
  }

  if (!summary) {
    return (
      <PageWrapper>
        <div className="flex flex-col items-center justify-center h-64 gap-3 text-slate-400">
          <p>No data yet. Import your Excel files to get started.</p>
        </div>
      </PageWrapper>
    )
  }

  return (
    <PageWrapper>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-slate-100">{summary.company_name}</h1>
          <p className="text-xs text-slate-500">Predictions for next {summary.prediction_window_days} working days</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={days}
            onChange={e => setDays(Number(e.target.value))}
            className="text-xs px-3 py-2 rounded-lg border border-[#2d3148] bg-[#1a1d27] text-slate-300 focus:outline-none focus:border-accent"
          >
            <option value={14}>14 days</option>
            <option value={30}>30 days</option>
            <option value={60}>60 days</option>
            <option value={90}>90 days</option>
          </select>
          <button
            onClick={refresh}
            className="p-2 rounded-lg border border-[#2d3148] text-slate-400 hover:text-slate-200 hover:border-accent/50 transition-all"
            title="Refresh predictions"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* KPI row */}
      <SummaryRow data={summary} />

      {/* Heatmap */}
      {heatmapData && (
        <AbsenceHeatmap
          cells={heatmapData.heatmap}
          dates={heatmapData.working_dates}
          stations={heatmapData.stations}
          shifts={heatmapData.shifts}
          selectedShift={selectedShift}
          onShiftChange={setSelectedShift}
          days={days}
          onDaysChange={setDays}
        />
      )}

      {/* Charts row */}
      {summary.weekly_trend.length > 0 && (
        <div className="grid grid-cols-5 gap-4">
          <div className="col-span-3">
            <TrendChart
              weeklyTrend={summary.weekly_trend}
              shiftBreakdown={summary.shift_breakdown}
            />
          </div>
          <div className="col-span-2">
            <ShiftBreakdownChart shiftBreakdown={summary.shift_breakdown} />
          </div>
        </div>
      )}

      {/* Critical table */}
      {criticalData && (
        <CriticalStationsTable items={criticalData.critical} days={days} />
      )}
    </PageWrapper>
  )
}
