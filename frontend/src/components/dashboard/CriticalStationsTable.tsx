import React, { useState, useMemo } from 'react'
import { format, parseISO } from 'date-fns'
import type { CriticalStation } from '../../types'
import DownloadButton from '../shared/DownloadButton'

interface Props {
  items: CriticalStation[]
  days?: number
}

const PAGE_SIZE = 20

const severityOrder = { CRITICAL: 0, HIGH: 1, MEDIUM: 2 }

export default function CriticalStationsTable({ items, days = 30 }: Props) {
  const [page, setPage] = useState(0)
  const [severityFilter, setSeverityFilter] = useState('all')
  const [shiftFilter, setShiftFilter] = useState('all')
  const [search, setSearch] = useState('')

  const shifts = useMemo(() => {
    const s = new Map<number, string>()
    items.forEach(i => s.set(i.shift_number, i.shift_name))
    return Array.from(s.entries()).sort((a, b) => a[0] - b[0])
  }, [items])

  const filtered = useMemo(() => {
    return items
      .filter(i => severityFilter === 'all' || i.severity === severityFilter)
      .filter(i => shiftFilter === 'all' || i.shift_number === parseInt(shiftFilter))
      .filter(i => !search || i.station.toLowerCase().includes(search.toLowerCase()))
      .sort((a, b) => {
        const sa = severityOrder[a.severity as keyof typeof severityOrder] ?? 3
        const sb = severityOrder[b.severity as keyof typeof severityOrder] ?? 3
        return sa !== sb ? sa - sb : a.capacity_pct - b.capacity_pct
      })
  }, [items, severityFilter, shiftFilter, search])

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE)
  const visible = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  const badgeClass = (sev: string) => {
    if (sev === 'CRITICAL') return 'badge-critical'
    if (sev === 'HIGH') return 'badge-high'
    return 'badge-medium'
  }

  return (
    <div className="bg-[#1a1d27] rounded-xl border border-[#2d3148]">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-[#2d3148] flex-wrap gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-200">Critical Stations — Next {days} Days</h2>
          <p className="text-xs text-slate-500 mt-0.5">{filtered.length} alerts found</p>
        </div>
        <DownloadButton days={days} />
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 px-5 py-3 border-b border-[#2d3148] flex-wrap">
        <select
          value={severityFilter}
          onChange={e => { setSeverityFilter(e.target.value); setPage(0) }}
          className="text-xs px-3 py-1.5 rounded-lg border border-[#2d3148] bg-[#20243a] text-slate-300"
        >
          <option value="all">All Severities</option>
          <option value="CRITICAL">Critical</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
        </select>

        <select
          value={shiftFilter}
          onChange={e => { setShiftFilter(e.target.value); setPage(0) }}
          className="text-xs px-3 py-1.5 rounded-lg border border-[#2d3148] bg-[#20243a] text-slate-300"
        >
          <option value="all">All Shifts</option>
          {shifts.map(([num, name]) => (
            <option key={num} value={num}>{name}</option>
          ))}
        </select>

        <input
          type="text"
          placeholder="Search station…"
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(0) }}
          className="text-xs px-3 py-1.5 rounded-lg border border-[#2d3148] bg-[#20243a] text-slate-300 w-40 focus:outline-none focus:border-accent"
        />
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-[#2d3148]">
              {['Date', 'Station', 'Group', 'Shift', 'Required', 'Available', 'Capacity %', 'Severity', 'Risk Factors'].map(h => (
                <th key={h} className="px-4 py-3 text-left text-[10px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                  No alerts match your filters
                </td>
              </tr>
            ) : (
              visible.map((item, idx) => (
                <tr
                  key={`${item.date}-${item.station}-${item.shift_number}`}
                  className="border-b border-[#1f2235] hover:bg-white/[0.02] transition-colors"
                >
                  <td className="px-4 py-2.5 text-slate-300 whitespace-nowrap font-mono">
                    {format(parseISO(item.date), 'MMM d, EEE')}
                  </td>
                  <td className="px-4 py-2.5 text-slate-200 font-medium">{item.station}</td>
                  <td className="px-4 py-2.5 text-slate-400">{item.station_group || '—'}</td>
                  <td className="px-4 py-2.5 text-slate-300 whitespace-nowrap">{item.shift_name}</td>
                  <td className="px-4 py-2.5 text-slate-300 font-mono text-center">{item.required}</td>
                  <td className="px-4 py-2.5 font-mono text-center">
                    <span className={item.available < item.required ? 'text-red-400' : 'text-green-400'}>
                      {item.available}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 min-w-[120px]">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-[#2d3148] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.min(item.capacity_pct, 100)}%`,
                            background:
                              item.capacity_pct < 70 ? '#ef4444' :
                              item.capacity_pct < 80 ? '#f97316' :
                              item.capacity_pct < 90 ? '#eab308' : '#22c55e',
                          }}
                        />
                      </div>
                      <span className="font-mono text-slate-300 w-10 text-right">
                        {item.capacity_pct.toFixed(0)}%
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${badgeClass(item.severity)}`}>
                      {item.severity}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-400 max-w-[180px] truncate" title={item.risk_factors}>
                    {item.risk_factors}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-5 py-3 border-t border-[#2d3148]">
          <span className="text-xs text-slate-500">
            Page {page + 1} of {totalPages} · {filtered.length} results
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage(p => Math.max(0, p - 1))}
              disabled={page === 0}
              className="px-3 py-1.5 text-xs rounded-lg border border-[#2d3148] text-slate-400 hover:text-slate-200 hover:border-accent/50 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            >
              ← Previous
            </button>
            <button
              onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
              className="px-3 py-1.5 text-xs rounded-lg border border-[#2d3148] text-slate-400 hover:text-slate-200 hover:border-accent/50 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            >
              Next →
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
