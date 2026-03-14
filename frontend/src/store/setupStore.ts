import { create } from 'zustand'
import type { ShiftDefinition, ShiftRotationRule, WorkWeekEntry } from '../types'

interface SetupState {
  currentStep: number
  companyName: string
  industry: string
  totalEmployees: number
  referenceMonday: string
  numShifts: number
  shiftCycleWeeks: number
  shifts: ShiftDefinition[]
  rotationRules: ShiftRotationRule[]
  workWeekConfig: Record<string, WorkWeekEntry[]> // key: "YYYY-MM"

  setStep: (step: number) => void
  setCompanyInfo: (info: Partial<SetupState>) => void
  setShifts: (shifts: ShiftDefinition[]) => void
  setRotationRules: (rules: ShiftRotationRule[]) => void
  setWorkWeekConfig: (key: string, weeks: WorkWeekEntry[]) => void
  reset: () => void
}

const defaultShift = (n: number): ShiftDefinition => ({
  shift_number: n,
  shift_name: n === 1 ? 'Morning Shift' : n === 2 ? 'Afternoon Shift' : `Shift ${n}`,
  start_time: n === 1 ? '06:00' : n === 2 ? '14:00' : '22:00',
  end_time: n === 1 ? '14:00' : n === 2 ? '22:00' : '06:00',
  headcount: 0,
})

export const useSetupStore = create<SetupState>((set) => ({
  currentStep: 1,
  companyName: '',
  industry: 'Manufacturing',
  totalEmployees: 100,
  referenceMonday: new Date().toISOString().split('T')[0],
  numShifts: 2,
  shiftCycleWeeks: 2,
  shifts: [defaultShift(1), defaultShift(2)],
  rotationRules: [],
  workWeekConfig: {},

  setStep: (step) => set({ currentStep: step }),

  setCompanyInfo: (info) => set((s) => {
    const next = { ...s, ...info }
    // Rebuild default shifts when numShifts changes
    if (info.numShifts !== undefined && info.numShifts !== s.numShifts) {
      next.shifts = Array.from({ length: info.numShifts }, (_, i) => {
        return s.shifts[i] || defaultShift(i + 1)
      })
    }
    return next
  }),

  setShifts: (shifts) => set({ shifts }),

  setRotationRules: (rules) => set({ rotationRules: rules }),

  setWorkWeekConfig: (key, weeks) =>
    set((s) => ({ workWeekConfig: { ...s.workWeekConfig, [key]: weeks } })),

  reset: () => set({
    currentStep: 1,
    companyName: '',
    industry: 'Manufacturing',
    totalEmployees: 100,
    referenceMonday: new Date().toISOString().split('T')[0],
    numShifts: 2,
    shiftCycleWeeks: 2,
    shifts: [defaultShift(1), defaultShift(2)],
    rotationRules: [],
    workWeekConfig: {},
  }),
}))
