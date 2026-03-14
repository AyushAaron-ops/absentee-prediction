import React, { useState } from 'react'
import { useSetupStore } from '../../store/setupStore'
import { format, addDays, parseISO } from 'date-fns'

export default function RotationMatrixEditor() {
  const { shifts, shiftCycleWeeks, rotationRules, setRotationRules, referenceMonday } = useSetupStore()
  const [showPreview, setShowPreview] = useState(false)

  const getRule = (week: number, fromShift: number) => {
    const rule = rotationRules.find(r => r.week_number === week && r.from_shift === fromShift)
    return rule?.to_shift ?? fromShift
  }

  const setRule = (week: number, fromShift: number, toShift: number) => {
    const filtered = rotationRules.filter(r => !(r.week_number === week && r.from_shift === fromShift))
    if (toShift !== fromShift) {
      setRotationRules([...filtered, { week_number: week, from_shift: fromShift, to_shift: toShift }])
    } else {
      setRotationRules(filtered)
    }
  }

  const applyLatinSquare = () => {
    const n = shifts.length
    const rules = []
    for (let w = 1; w <= shiftCycleWeeks; w++) {
      for (let i = 1; i <= n; i++) {
        const actual = ((i + w - 2) % n) + 1
        if (actual !== i) {
          rules.push({ week_number: w, from_shift: i, to_shift: actual })
        }
      }
    }
    setRotationRules(rules)
  }

  const resetIdentity = () => setRotationRules([])

  // Preview: next 30 days
  const previewDays = Array.from({ length: 30 }, (_, i) => {
    const d = addDays(parseISO(referenceMonday || new Date().toISOString().split('T')[0]), i)
    const daysElapsed = i
    const weekInCycle = (Math.floor(daysElapsed / 7) % shiftCycleWeeks) + 1
    return { date: d, weekInCycle }
  })

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex items-center gap-3 flex-wrap">
        <button
          onClick={applyLatinSquare}
          className="px-4 py-2 text-xs rounded-lg bg-accent/10 text-accent border border-accent/30 hover:bg-accent/20 transition-all font-medium"
        >
          Auto Latin Square
        </button>
        <button
          onClick={resetIdentity}
          className="px-4 py-2 text-xs rounded-lg bg-white/5 text-slate-400 border border-[#2d3148] hover:border-slate-500 transition-all"
        >
          Reset to Identity
        </button>
        <button
          onClick={() => setShowPreview(v => !v)}
          className="px-4 py-2 text-xs rounded-lg bg-white/5 text-slate-400 border border-[#2d3148] hover:border-slate-500 transition-all"
        >
          {showPreview ? 'Hide Preview' : 'Preview Next 30 Days'}
        </button>
      </div>

      {/* Matrix */}
      <div className="overflow-x-auto">
        <table className="text-xs border-collapse">
          <thead>
            <tr>
              <th className="px-4 py-2.5 text-left text-[10px] text-slate-500 uppercase tracking-wide w-24">Week</th>
              {shifts.map(s => (
                <th key={s.shift_number} className="px-4 py-2.5 text-center text-[10px] text-slate-400 font-medium min-w-[150px]">
                  {s.shift_name} <span className="text-slate-600">workforce works…</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: shiftCycleWeeks }, (_, wi) => {
              const week = wi + 1
              return (
                <tr key={week} className="border-t border-[#1f2235]">
                  <td className="px-4 py-3 text-slate-400 font-medium">Week {week}</td>
                  {shifts.map(shift => (
                    <td key={shift.shift_number} className="px-4 py-3">
                      <select
                        value={getRule(week, shift.shift_number)}
                        onChange={e => setRule(week, shift.shift_number, parseInt(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#20243a] border border-[#2d3148] text-slate-300 text-xs focus:outline-none focus:border-accent"
                      >
                        {shifts.map(s => (
                          <option key={s.shift_number} value={s.shift_number}>
                            Works {s.shift_name}
                          </option>
                        ))}
                      </select>
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Preview */}
      {showPreview && (
        <div className="mt-4 rounded-xl border border-[#2d3148] overflow-hidden">
          <div className="px-4 py-2 bg-[#20243a] border-b border-[#2d3148]">
            <span className="text-xs font-medium text-slate-400">Rotation Preview — Next 30 Days</span>
          </div>
          <div className="overflow-x-auto max-h-64 overflow-y-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-[#1a1d27]">
                <tr>
                  <th className="px-3 py-2 text-left text-[10px] text-slate-500">Date</th>
                  <th className="px-3 py-2 text-left text-[10px] text-slate-500">Cycle Week</th>
                  {shifts.map(s => (
                    <th key={s.shift_number} className="px-3 py-2 text-left text-[10px] text-slate-500">
                      {s.shift_name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {previewDays.map(({ date, weekInCycle }, idx) => (
                  <tr key={idx} className="border-t border-[#1f2235] hover:bg-white/[0.02]">
                    <td className="px-3 py-2 text-slate-400 font-mono">
                      {format(date, 'EEE, MMM d')}
                    </td>
                    <td className="px-3 py-2 text-accent font-mono">Week {weekInCycle}</td>
                    {shifts.map(s => {
                      const actual = getRule(weekInCycle, s.shift_number)
                      const actualName = shifts.find(x => x.shift_number === actual)?.shift_name ?? `Shift ${actual}`
                      return (
                        <td key={s.shift_number} className="px-3 py-2 text-slate-300">
                          {actualName}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
