import React, { useState, useMemo } from 'react'
import { format, parseISO } from 'date-fns'
import type { HeatmapCell } from '../../types'

interface Props {
  cells: HeatmapCell[]
  dates: string[]
  stations: string[]
  shifts: { shift_number: number; shift_name: string }[]
  selectedShift: string
  onShiftChange: (s: string) => void
  days: number
  onDaysChange: (d: number) => void
}

function absenceColor(pct: number, required: number): string {
  if (required === 0) return '#334155'   // no threshold — grey
  if (pct <= 10) return '#16a34a'
  if (pct <= 20) return '#ca8a04'
  if (pct <= 30) return '#ea580c'
  return '#dc2626'
}

function capacityColor(cap: number, required: number): string {
  if (required === 0) return '#334155'
  if (cap >= 90) return '#16a34a'
  if (cap >= 80) return '#ca8a04'
  if (cap >= 70) return '#ea580c'
  return '#dc2626'
}

export default function AbsenceHeatmap({
  cells, dates, stations, shifts,
  selectedShift, onShiftChange, days, onDaysChange
}: Props) {
  const [tooltip, setTooltip] = useState<{ cell: HeatmapCell; x: number; y: number } | null>(null)

  // Group stations by their group prefix
  const stationGroups = useMemo(() => {
    const groups: Record<string, string[]> = {}
    cells.forEach(c => {
      const g = c.station_group || 'OTHER'
      if (!groups[g]) groups[g] = []
      if (!groups[g].includes(c.station)) groups[g].push(c.station)
    })
    Object.values(groups).forEach(arr => arr.sort())
    return groups
  }, [cells])

  // Build lookup: "station|date|shift_number" -> cell
  const lookup = useMemo(() => {
    const m: Record<string, HeatmapCell> = {}
    cells.forEach(c => { m[`${c.station}|${c.date}|${c.shift_number}`] = c })
    return m
  }, [cells])

  const visibleDates = dates.slice(0, days)
  const visibleShifts = selectedShift === 'all'
    ? shifts
    : shifts.filter(s => s.shift_number === parseInt(selectedShift))

  return (
    <div className="bg-[#1a1d27] rounded-xl border border-[#2d3148] p-5">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <h2 className="text-sm font-semibold text-slate-200">Absence Heatmap — Next {days} Days</h2>
        <div className="flex items-center gap-3">
          <select
            value={selectedShift}
            onChange={e => onShiftChange(e.target.value)}
            className="text-xs px-3 py-1.5 rounded-lg border border-[#2d3148] bg-[#20243a] text-slate-300 focus:outline-none focus:border-accent"
          >
            <option value="all">All Shifts</option>
            {shifts.map(s => (
              <option key={s.shift_number} value={String(s.shift_number)}>{s.shift_name}</option>
            ))}
          </select>
          <select
            value={days}
            onChange={e => onDaysChange(Number(e.target.value))}
            className="text-xs px-3 py-1.5 rounded-lg border border-[#2d3148] bg-[#20243a] text-slate-300 focus:outline-none focus:border-accent"
          >
            <option value={14}>14 days</option>
            <option value={30}>30 days</option>
          </select>
        </div>
      </div>

      {/* Grid */}
      <div className="overflow-x-auto">
        <div style={{ minWidth: Math.max(600, visibleDates.length * 32 + 120) }}>
          {/* Date headers */}
          <div className="flex mb-1 pl-[120px]">
            {visibleDates.map(d => (
              <div
                key={d}
                className="text-[9px] text-slate-500 text-center shrink-0"
                style={{ width: 30, marginRight: 2 }}
              >
                {format(parseISO(d), 'MMM d')}
              </div>
            ))}
          </div>

          {/* Station rows grouped */}
          {Object.entries(stationGroups).map(([group, groupStations]) => (
            <div key={group}>
              {/* Group header */}
              <div className="flex items-center gap-2 py-1 mt-2 mb-0.5">
                <span className="text-[10px] font-semibold text-accent uppercase tracking-wider w-[120px] shrink-0">
                  {group}
                </span>
              </div>

              {groupStations.map(station => (
                <div key={station} className="flex items-center mb-0.5">
                  {/* Station label */}
                  <div
                    className="text-[10px] text-slate-400 shrink-0 truncate pr-2"
                    style={{ width: 120 }}
                    title={station}
                  >
                    {station}
                  </div>

                  {/* Cells */}
                  {visibleDates.map(date => (
                    <div key={date} className="flex gap-px shrink-0" style={{ width: 32 }}>
                      {visibleShifts.map(shift => {
                        const cell = lookup[`${station}|${date}|${shift.shift_number}`]
                        const color = cell
                          ? absenceColor(cell.absence_pct, cell.required)
                          : '#1e2235'
                        return (
                          <div
                            key={shift.shift_number}
                            className="heatmap-cell rounded-sm cursor-pointer"
                            style={{
                              width: visibleShifts.length === 1 ? 28 : 12,
                              height: 20,
                              background: color,
                              opacity: cell ? 1 : 0.3,
                            }}
                            onMouseEnter={e => {
                              if (cell) {
                                const r = (e.target as HTMLElement).getBoundingClientRect()
                                setTooltip({ cell, x: r.left, y: r.top })
                              }
                            }}
                            onMouseLeave={() => setTooltip(null)}
                          />
                        )
                      })}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 mt-4 pt-3 border-t border-[#2d3148]">
        <span className="text-[10px] text-slate-500 uppercase tracking-wide">Absence %</span>
        {[
          { color: '#16a34a', label: '0–10%' },
          { color: '#ca8a04', label: '10–20%' },
          { color: '#ea580c', label: '20–30%' },
          { color: '#dc2626', label: '>30%' },
          { color: '#334155', label: 'No threshold' },
        ].map(item => (
          <div key={item.label} className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-sm" style={{ background: item.color }} />
            <span className="text-[10px] text-slate-400">{item.label}</span>
          </div>
        ))}
      </div>

      {/* Tooltip */}
      {tooltip && (
        <div
          className="fixed z-50 pointer-events-none bg-[#0f1117] border border-[#2d3148] rounded-lg p-3 shadow-xl text-xs"
          style={{ left: tooltip.x + 12, top: tooltip.y - 80 }}
        >
          <div className="font-semibold text-slate-200 mb-1">{tooltip.cell.station}</div>
          <div className="text-slate-400 space-y-0.5">
            <div>{format(parseISO(tooltip.cell.date), 'EEE, MMM d yyyy')}</div>
            <div>{tooltip.cell.shift_name}</div>
            <div className="text-slate-200">
              Absence: <span className="font-mono">{tooltip.cell.absence_pct.toFixed(1)}%</span>
            </div>
            <div>
              Available:{' '}
              <span className="font-mono text-slate-200">
                {tooltip.cell.available}/{tooltip.cell.required}
              </span>
              {' '}required
            </div>
            {tooltip.cell.capacity_pct < 90 && (
              <div className="text-red-400 font-medium mt-1">
                ⚠ Capacity: {tooltip.cell.capacity_pct.toFixed(0)}%
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
