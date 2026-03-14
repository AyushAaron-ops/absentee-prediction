import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle, ChevronRight, ChevronLeft } from 'lucide-react'
import { useSetupStore } from '../store/setupStore'
import { useSetupCompany } from '../hooks/useCompanySetup'
import { setWorkWeekConfig } from '../api/workweek'

import CompanySetupForm from '../components/onboarding/CompanySetupForm'
import ShiftConfigBuilder from '../components/onboarding/ShiftConfigBuilder'
import RotationMatrixEditor from '../components/onboarding/RotationMatrixEditor'
import WorkWeekConfigurator from '../components/onboarding/WorkWeekConfigurator'
import ExcelUploader from '../components/onboarding/ExcelUploader'
import ErrorBanner from '../components/shared/ErrorBanner'

const STEPS = [
  { title: 'Company Info', desc: 'Basic details' },
  { title: 'Shifts', desc: 'Define your shifts' },
  { title: 'Rotation', desc: 'Shift rotation matrix' },
  { title: 'Work Week', desc: 'Working day patterns' },
  { title: 'Upload Data', desc: 'Excel files & train' },
]

export default function SetupWizard() {
  const navigate = useNavigate()
  const store = useSetupStore()
  const { mutateAsync: setupCompany } = useSetupCompany()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const step = store.currentStep

  const canProceed = () => {
    if (step === 1) return store.companyName.trim().length > 0
    if (step === 2) return store.shifts.length > 0 && store.shifts.every(s => s.shift_name)
    return true
  }

  const saveCompanyAndShifts = async () => {
    setSaving(true)
    setError('')
    try {
      await setupCompany({
        company_name: store.companyName,
        industry: store.industry,
        total_employees: store.totalEmployees,
        num_shifts: store.numShifts,
        shift_cycle_weeks: store.shiftCycleWeeks,
        reference_monday: store.referenceMonday,
        shifts: store.shifts,
        rotation_rules: store.rotationRules,
      })
    } catch (e: any) {
      setError(e.message)
      throw e
    } finally {
      setSaving(false)
    }
  }

  const saveWorkWeek = async () => {
    for (const [key, weeks] of Object.entries(store.workWeekConfig)) {
      const [yearStr, monthStr] = key.split('-')
      try {
        await setWorkWeekConfig({ year: parseInt(yearStr), month: parseInt(monthStr), weeks })
      } catch (_) { /* non-fatal */ }
    }
  }

  const handleNext = async () => {
    setError('')
    // On step 3 (rotation) → save company & shifts
    if (step === 3) {
      try {
        await saveCompanyAndShifts()
      } catch { return }
    }
    // On step 4 (work week) → save work week configs
    if (step === 4) {
      await saveWorkWeek()
    }
    store.setStep(step + 1)
  }

  const handleBack = () => {
    setError('')
    store.setStep(step - 1)
  }

  const handleUploadComplete = () => {
    navigate('/dashboard')
  }

  return (
    <div className="min-h-screen bg-[#0f1117] flex items-start justify-center pt-12 px-4 pb-8">
      <div className="w-full max-w-3xl">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-accent/10 border border-accent/20 text-accent text-xs font-medium mb-4">
            First-time Setup
          </div>
          <h1 className="text-2xl font-bold text-slate-100">Configure Your Workspace</h1>
          <p className="text-slate-500 text-sm mt-2">Complete these steps to start predicting absenteeism</p>
        </div>

        {/* Step indicators */}
        <div className="flex items-center justify-between mb-8">
          {STEPS.map((s, i) => {
            const n = i + 1
            const isComplete = n < step
            const isActive = n === step
            return (
              <React.Fragment key={n}>
                <div className="flex flex-col items-center gap-1.5">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold transition-all ${
                      isComplete ? 'bg-accent text-white' :
                      isActive ? 'bg-accent/20 border-2 border-accent text-accent' :
                      'bg-[#1a1d27] border-2 border-[#2d3148] text-slate-500'
                    }`}
                  >
                    {isComplete ? <CheckCircle size={14} /> : n}
                  </div>
                  <div className="text-center hidden sm:block">
                    <div className={`text-[10px] font-medium ${isActive ? 'text-slate-200' : 'text-slate-500'}`}>{s.title}</div>
                    <div className="text-[9px] text-slate-600">{s.desc}</div>
                  </div>
                </div>
                {i < STEPS.length - 1 && (
                  <div className={`flex-1 h-px mx-2 ${n < step ? 'bg-accent' : 'bg-[#2d3148]'}`} />
                )}
              </React.Fragment>
            )
          })}
        </div>

        {/* Card */}
        <div className="bg-[#1a1d27] rounded-2xl border border-[#2d3148] overflow-hidden">
          <div className="px-6 py-5 border-b border-[#2d3148]">
            <h2 className="text-base font-semibold text-slate-100">{STEPS[step - 1].title}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{STEPS[step - 1].desc}</p>
          </div>

          <div className="p-6">
            {error && <div className="mb-5"><ErrorBanner message={error} onClose={() => setError('')} /></div>}

            {step === 1 && <CompanySetupForm />}
            {step === 2 && <ShiftConfigBuilder />}
            {step === 3 && <RotationMatrixEditor />}
            {step === 4 && <WorkWeekConfigurator />}
            {step === 5 && <ExcelUploader onComplete={handleUploadComplete} />}
          </div>

          {/* Footer nav (not on step 5) */}
          {step < 5 && (
            <div className="px-6 py-4 border-t border-[#2d3148] flex items-center justify-between">
              <button
                onClick={handleBack}
                disabled={step === 1}
                className="flex items-center gap-2 px-4 py-2 text-sm rounded-lg border border-[#2d3148] text-slate-400 hover:text-slate-200 hover:border-slate-500 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
              >
                <ChevronLeft size={15} /> Back
              </button>
              <button
                onClick={handleNext}
                disabled={!canProceed() || saving}
                className="flex items-center gap-2 px-5 py-2 text-sm rounded-lg bg-accent text-white font-medium hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                {saving ? 'Saving…' : 'Continue'} <ChevronRight size={15} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
