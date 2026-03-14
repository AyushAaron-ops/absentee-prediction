import React, { useState, useCallback } from 'react'
import { format, getDaysInMonth, startOfMonth, getDay } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useSetupStore } from '../../store/setupStore'
import type { WorkWeekEntry, DayPattern } from '../../types'

const PATTERNS: { value: DayPattern; label: string; days: number }[] = [
  { value: 'MON-THU', label: '4-day Mon–Thu', days: 4 },
  { value: 'MON-FRI', label: '5-day Mon–Fri', days: 5 },
  { value: 'MON-SAT', label: '6-day Mon–Sat', days: 6 },
  { value: 'MON-SUN', label: '7-day Mon–Sun', days: 7 },
]

const PATTERN_WEEKDAYS: Record<DayPattern, Set<number>> = {
  'MON-THU': new Set([1, 2, 3, 4]),
  'MON-FRI': new Set([1, 2, 3, 4, 5]),
  'MON-SAT': new Set([1, 2, 3, 4, 5, 6]),
  'MON-SUN': new Set([0, 1, 2, 3, 4, 5, 6]),
}

function weekOfMonth(day: number) {
  if (day <= 7) return 1
  if (day <= 14) return 2
  if (day <= 21) return 3
  if (day <= 28) return 4
  return 5
}

function defaultWeeks(year: number, month: number): WorkWeekEntry[] {
  const days = getDaysInMonth(new Date(year, month - 1))
  const weeksNeeded = weekOfMonth(days)
  return Array.from({ length: weeksNeeded }, (_, i) => ({
    week_of_month: i + 1,
    working_days: 5,
    day_pattern: 'MON-FRI',
  }))
}

export default function WorkWeekConfigurator() {
  const { workWeekConfig, setWorkWeekConfig } = useSetupStore()
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1)

  const key = `${year}-${String(month).padStart(2, '0')}`
  const weeks: WorkWeekEntry[] = workWeekConfig[key] || defaultWeeks(year, month)

  const setWeekPattern = (weekIdx: number, pattern: DayPattern) => {
    const updated = weeks.map((w, i) =>
      i === weekIdx
        ? { ...w, day_pattern: pattern, working_days: PATTERNS.find(p => p.value === pattern)?.days ?? 5 }
        : w
    )
    setWorkWeekConfig(key, updated)
  }

  const applyAllWeeks = (pattern: DayPattern) => {
    const days = PATTERNS.find(p => p.value === pattern)?.days ?? 5
    const updated = weeks.map(w => ({ ...w, day_pattern: pattern, working_days: days }))
    setWorkWeekConfig(key, updated)
  }

  const copyToNextMonths = () => {
    for (let offset = 1; offset <= 3; offset++) {
      let nm = month + offset
      let ny = year
      if (nm > 12) { nm -= 12; ny++ }
      const nkey = `${ny}-${String(nm).padStart(2, '0')}`
      const nWeeks = defaultWeeks(ny, nm).map((w, i) => ({
        ...w,
        day_pattern: weeks[Math.min(i, weeks.length - 1)]?.day_pattern ?? 'MON-FRI',
        working_days: weeks[Math.min(i, weeks.length - 1)]?.working_days ?? 5,
      }))
      setWorkWeekConfig(nkey, nWeeks)
    }
  }

  const prevMonth = () => {
    if (month === 1) { setMonth(12); setYear(y => y - 1) }
    else setMonth(m => m - 1)
  }
  const nextMonth = () => {
    if (month === 12) { setMonth(1); setYear(y => y + 1) }
    else setMonth(m => m + 1)
  }

  // Calendar preview
  const daysInMonth = getDaysInMonth(new Date(year, month - 1))
  const firstDow = getDay(startOfMonth(new Date(year, month - 1))) // 0=Sun

  const currentPattern = weeks[0]?.day_pattern ?? 'MON-FRI'
  const isWorkDay = (day: number) => {
    const wom = weekOfMonth(day)
    const weekEntry = weeks.find(w => w.week_of_month === wom)
    const pattern = weekEntry?.day_pattern ?? 'MON-FRI'
    const d = new Date(year, month - 1, day)
    return PATTERN_WEEKDAYS[pattern].has(d.getDay())
  }

  const WEEK_LABELS = ['', 'Days 1–7', 'Days 8–14', 'Days 15–21', 'Days 22–28', 'Days 29–end']

  return (
    <div className="space-y-5 max-w-2xl">
      {/* Month nav */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={prevMonth} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-slate-200 transition-colors">
            <ChevronLeft size={16} />
          </button>
          <span className="text-sm font-semibold text-slate-200 w-32 text-center">
            {format(new Date(year, month - 1), 'MMMM yyyy')}
          </span>
          <button onClick={nextMonth} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-slate-200 transition-colors">
            <ChevronRight size={16} />
          </button>
        </div>
        <div className="flex gap-2">
          <select
            value={currentPattern}
            onChange={e => applyAllWeeks(e.target.value as DayPattern)}
            className="text-xs px-3 py-1.5 rounded-lg border border-[#2d3148] bg-[#20243a] text-slate-300 focus:outline-none focus:border-accent"
          >
            {PATTERNS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
          <button
            onClick={copyToNextMonths}
            className="px-3 py-1.5 text-xs rounded-lg border border-[#2d3148] text-slate-400 hover:border-accent/50 hover:text-slate-200 transition-all"
          >
            Copy to next 3 months
          </button>
        </div>
      </div>

      {/* Per-week pattern */}
      <div className="space-y-2">
        {weeks.map((w, i) => (
          <div key={w.week_of_month} className="flex items-center gap-4 py-2.5 px-4 rounded-xl bg-[#20243a] border border-[#2d3148]">
            <span className="text-xs text-slate-400 w-32 shrink-0 font-medium">
              Week {w.week_of_month} <span className="text-slate-600 font-normal">({WEEK_LABELS[w.week_of_month]})</span>
            </span>
            <div className="flex gap-2 flex-wrap">
              {PATTERNS.map(p => (
                <button
                  key={p.value}
                  onClick={() => setWeekPattern(i, p.value)}
                  className={`px-3 py-1 text-xs rounded-lg border transition-all ${
                    w.day_pattern === p.value
                      ? 'bg-accent/15 border-accent/50 text-accent font-medium'
                      : 'border-[#2d3148] text-slate-400 hover:border-slate-500 hover:text-slate-300'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Calendar preview */}
      <div className="mt-4">
        <p className="text-xs text-slate-500 mb-2 uppercase tracking-wide font-medium">Calendar Preview</p>
        <div className="rounded-xl bg-[#20243a] border border-[#2d3148] p-4">
          <div className="grid grid-cols-7 gap-1 text-center mb-2">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
              <div key={i} className="text-[10px] text-slate-500 font-medium py-1">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: firstDow }, (_, i) => <div key={`empty-${i}`} />)}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const day = i + 1
              const working = isWorkDay(day)
              return (
                <div
                  key={day}
                  className={`text-[11px] rounded-md py-1.5 text-center font-mono transition-colors ${
                    working
                      ? 'bg-accent/15 text-accent font-semibold'
                      : 'text-slate-600 bg-[#1a1d27]'
                  }`}
                >
                  {day}
                </div>
              )
            })}
          </div>
          <div className="flex items-center gap-4 mt-3 pt-3 border-t border-[#2d3148]">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-sm bg-accent/15 border border-accent/30" />
              <span className="text-[10px] text-slate-400">Working day</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-sm bg-[#1a1d27] border border-[#2d3148]" />
              <span className="text-[10px] text-slate-400">Off day</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
