import React from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useSetupStore } from '../../store/setupStore'
import type { ShiftDefinition } from '../../types'

export default function ShiftConfigBuilder() {
  const { numShifts, shiftCycleWeeks, shifts, setCompanyInfo, setShifts } = useSetupStore()

  const updateShift = (idx: number, field: keyof ShiftDefinition, value: string | number) => {
    const updated = shifts.map((s, i) => i === idx ? { ...s, [field]: value } : s)
    setShifts(updated)
  }

  const addShift = () => {
    const n = shifts.length + 1
    setShifts([...shifts, {
      shift_number: n,
      shift_name: `Shift ${n}`,
      start_time: '06:00',
      end_time: '14:00',
      headcount: 0,
    }])
    setCompanyInfo({ numShifts: n })
  }

  const removeShift = (idx: number) => {
    if (shifts.length <= 1) return
    const updated = shifts.filter((_, i) => i !== idx).map((s, i) => ({ ...s, shift_number: i + 1 }))
    setShifts(updated)
    setCompanyInfo({ numShifts: updated.length })
  }

  return (
    <div className="space-y-5 max-w-2xl">
      {/* Cycle weeks */}
      <div className="flex items-center gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1.5">Rotation Cycle Length (weeks)</label>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCompanyInfo({ shiftCycleWeeks: Math.max(1, shiftCycleWeeks - 1) })}
              className="w-8 h-8 rounded-lg bg-[#20243a] border border-[#2d3148] text-slate-300 hover:border-accent flex items-center justify-center"
            >−</button>
            <span className="font-mono text-slate-200 w-8 text-center text-lg">{shiftCycleWeeks}</span>
            <button
              onClick={() => setCompanyInfo({ shiftCycleWeeks: Math.min(8, shiftCycleWeeks + 1) })}
              className="w-8 h-8 rounded-lg bg-[#20243a] border border-[#2d3148] text-slate-300 hover:border-accent flex items-center justify-center"
            >+</button>
          </div>
        </div>
      </div>

      {/* Shifts */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <label className="text-xs font-medium text-slate-400">Shift Definitions</label>
          <button
            onClick={addShift}
            className="flex items-center gap-1.5 text-xs text-accent hover:text-accent-hover px-3 py-1.5 rounded-lg border border-accent/30 hover:border-accent/60 transition-all"
          >
            <Plus size={12} /> Add Shift
          </button>
        </div>

        <div className="space-y-3">
          {shifts.map((shift, idx) => (
            <div
              key={idx}
              className="grid grid-cols-5 gap-3 p-4 rounded-xl bg-[#20243a] border border-[#2d3148] items-end"
            >
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">Shift Name</label>
                <input
                  type="text"
                  value={shift.shift_name}
                  onChange={e => updateShift(idx, 'shift_name', e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0f1117] border border-[#2d3148] text-slate-200 text-xs focus:outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">Start Time</label>
                <input
                  type="time"
                  value={shift.start_time}
                  onChange={e => updateShift(idx, 'start_time', e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0f1117] border border-[#2d3148] text-slate-200 text-xs focus:outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">End Time</label>
                <input
                  type="time"
                  value={shift.end_time}
                  onChange={e => updateShift(idx, 'end_time', e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0f1117] border border-[#2d3148] text-slate-200 text-xs focus:outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">Headcount</label>
                <input
                  type="number"
                  min={0}
                  value={shift.headcount}
                  onChange={e => updateShift(idx, 'headcount', parseInt(e.target.value) || 0)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0f1117] border border-[#2d3148] text-slate-200 text-xs focus:outline-none focus:border-accent"
                />
              </div>
              <button
                onClick={() => removeShift(idx)}
                disabled={shifts.length <= 1}
                className="flex items-center justify-center h-[34px] w-8 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 disabled:opacity-20 disabled:cursor-not-allowed transition-all"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
