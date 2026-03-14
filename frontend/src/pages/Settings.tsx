import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PageWrapper from '../components/layout/PageWrapper'
import { useCompanyConfig } from '../hooks/useCompanySetup'
import { useModelStatus, useRetrain } from '../hooks/usePredictions'
import { useSetupStore } from '../store/setupStore'
import { Settings2, BrainCircuit, Building2, RefreshCw, ExternalLink } from 'lucide-react'
import { format } from 'date-fns'

export default function Settings() {
  const navigate = useNavigate()
  const { data: company } = useCompanyConfig()
  const { data: modelStatus } = useModelStatus()
  const { mutateAsync: retrain, isPending } = useRetrain()
  const store = useSetupStore()
  const [retrainMsg, setRetrainMsg] = useState('')

  const handleRetrain = async () => {
    setRetrainMsg('')
    try {
      const res = await retrain()
      setRetrainMsg(`Training started (job ${res.job_id}). Dashboard will update shortly.`)
    } catch (e: any) {
      setRetrainMsg(`Error: ${e.message}`)
    }
  }

  return (
    <PageWrapper>
      <div className="max-w-2xl space-y-5">
        {/* Company */}
        <div className="bg-[#1a1d27] rounded-xl border border-[#2d3148] overflow-hidden">
          <div className="flex items-center gap-3 px-5 py-4 border-b border-[#2d3148]">
            <Building2 size={15} className="text-accent" />
            <h2 className="text-sm font-semibold text-slate-200">Company Configuration</h2>
          </div>
          <div className="p-5 space-y-3">
            {company ? (
              <>
                <Row label="Company" value={company.company_name} />
                <Row label="Industry" value={company.industry ?? '—'} />
                <Row label="Total Employees" value={company.total_employees?.toString() ?? '—'} />
                <Row label="Shifts" value={`${company.num_shifts} shifts · ${company.shift_cycle_weeks}-week rotation`} />
                <Row label="Reference Monday" value={company.reference_monday} />
                <Row label="Shifts Defined" value={company.shifts.map(s => `${s.shift_name} (${s.start_time}–${s.end_time})`).join(', ')} />
              </>
            ) : (
              <p className="text-sm text-slate-500">No company configured.</p>
            )}
            <div className="pt-2">
              <button
                onClick={() => { store.setStep(1); navigate('/setup') }}
                className="flex items-center gap-2 px-4 py-2 text-xs rounded-lg border border-[#2d3148] text-slate-400 hover:text-slate-200 hover:border-accent/50 transition-all"
              >
                <Settings2 size={12} /> Re-run Setup Wizard
              </button>
            </div>
          </div>
        </div>

        {/* Model */}
        <div className="bg-[#1a1d27] rounded-xl border border-[#2d3148] overflow-hidden">
          <div className="flex items-center gap-3 px-5 py-4 border-b border-[#2d3148]">
            <BrainCircuit size={15} className="text-accent" />
            <h2 className="text-sm font-semibold text-slate-200">ML Model</h2>
          </div>
          <div className="p-5 space-y-3">
            <Row label="Status" value={modelStatus?.status ?? 'unknown'} />
            <Row label="Training Rows" value={modelStatus?.training_rows?.toLocaleString() ?? '—'} />
            <Row label="Last Trained" value={modelStatus?.last_trained ? format(new Date(modelStatus.last_trained), 'PPpp') : '—'} />
            <Row label="Model File" value={modelStatus?.model_path ?? 'Not saved'} mono />
            {modelStatus?.error && (
              <div className="text-xs text-red-400 bg-red-500/10 px-3 py-2 rounded-lg">
                {modelStatus.error}
              </div>
            )}
            {retrainMsg && (
              <div className="text-xs text-accent bg-accent/10 px-3 py-2 rounded-lg">{retrainMsg}</div>
            )}
            <div className="pt-2">
              <button
                onClick={handleRetrain}
                disabled={isPending || modelStatus?.status === 'training'}
                className="flex items-center gap-2 px-4 py-2 text-xs rounded-lg bg-accent/10 text-accent border border-accent/30 hover:bg-accent/20 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                <RefreshCw size={12} className={isPending ? 'animate-spin' : ''} />
                {modelStatus?.status === 'training' ? 'Training in progress…' : 'Retrain Model'}
              </button>
            </div>
          </div>
        </div>

        {/* API */}
        <div className="bg-[#1a1d27] rounded-xl border border-[#2d3148] overflow-hidden">
          <div className="flex items-center gap-3 px-5 py-4 border-b border-[#2d3148]">
            <ExternalLink size={15} className="text-accent" />
            <h2 className="text-sm font-semibold text-slate-200">API</h2>
          </div>
          <div className="p-5 space-y-2">
            <p className="text-xs text-slate-500">Backend running at <span className="font-mono text-slate-300">http://localhost:8000</span></p>
            <a
              href="http://localhost:8000/docs"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-accent hover:underline"
            >
              <ExternalLink size={11} /> Open FastAPI Swagger docs
            </a>
          </div>
        </div>
      </div>
    </PageWrapper>
  )
}

function Row({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 text-xs">
      <span className="text-slate-500 shrink-0 w-36">{label}</span>
      <span className={`text-right ${mono ? 'font-mono' : ''} text-slate-300`}>{value}</span>
    </div>
  )
}
