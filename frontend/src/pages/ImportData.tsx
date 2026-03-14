import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PageWrapper from '../components/layout/PageWrapper'
import ExcelUploader from '../components/onboarding/ExcelUploader'
import { useImportStatus, useRetrain, useModelStatus } from '../hooks/usePredictions'
import { CheckCircle, Database, BrainCircuit, RefreshCw } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'

export default function ImportData() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data: status } = useImportStatus()
  const { data: modelStatus } = useModelStatus()
  const { mutateAsync: retrain, isPending } = useRetrain()

  const handleComplete = () => {
    qc.invalidateQueries({ queryKey: ['dashboard'] })
    qc.invalidateQueries({ queryKey: ['heatmap'] })
    qc.invalidateQueries({ queryKey: ['critical'] })
    navigate('/dashboard')
  }

  return (
    <PageWrapper>
      {/* Status bar */}
      {status && (
        <div className="grid grid-cols-3 gap-4">
          <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border ${status.thresholds_loaded ? 'border-green-500/30 bg-green-500/5' : 'border-[#2d3148] bg-[#1a1d27]'}`}>
            <Database size={16} className={status.thresholds_loaded ? 'text-green-400' : 'text-slate-500'} />
            <div>
              <div className="text-xs font-medium text-slate-200">Station Thresholds</div>
              <div className="text-[10px] text-slate-500">{status.thresholds_loaded ? `${status.total_stations} stations loaded` : 'Not imported yet'}</div>
            </div>
            {status.thresholds_loaded && <CheckCircle size={14} className="text-green-400 ml-auto" />}
          </div>
          <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border ${status.absences_loaded ? 'border-green-500/30 bg-green-500/5' : 'border-[#2d3148] bg-[#1a1d27]'}`}>
            <Database size={16} className={status.absences_loaded ? 'text-green-400' : 'text-slate-500'} />
            <div>
              <div className="text-xs font-medium text-slate-200">Historic Absences</div>
              <div className="text-[10px] text-slate-500">{status.absences_loaded ? `${status.total_absence_records.toLocaleString()} records` : 'Not imported yet'}</div>
            </div>
            {status.absences_loaded && <CheckCircle size={14} className="text-green-400 ml-auto" />}
          </div>
          <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border ${status.model_trained ? 'border-green-500/30 bg-green-500/5' : 'border-[#2d3148] bg-[#1a1d27]'}`}>
            <BrainCircuit size={16} className={status.model_trained ? 'text-green-400' : 'text-slate-500'} />
            <div>
              <div className="text-xs font-medium text-slate-200">ML Model</div>
              <div className="text-[10px] text-slate-500">
                {modelStatus?.status === 'training' ? 'Training…' :
                 status.model_trained ? `Trained · ${modelStatus?.training_rows?.toLocaleString() ?? '?'} rows` :
                 'Not trained yet'}
              </div>
            </div>
            {status.model_trained && modelStatus?.status !== 'training' && (
              <button
                onClick={() => retrain()}
                disabled={isPending}
                className="ml-auto p-1.5 rounded-lg text-slate-400 hover:text-accent hover:bg-accent/10 transition-all"
                title="Retrain model"
              >
                <RefreshCw size={12} className={isPending ? 'animate-spin' : ''} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Uploader */}
      <div className="bg-[#1a1d27] rounded-xl border border-[#2d3148] p-6">
        <div className="mb-5">
          <h2 className="text-sm font-semibold text-slate-200">Upload Excel Files</h2>
          <p className="text-xs text-slate-500 mt-1">Re-upload to add new data — existing records are kept (duplicates ignored).</p>
        </div>
        <ExcelUploader onComplete={handleComplete} />
      </div>
    </PageWrapper>
  )
}
