import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, CheckCircle, AlertTriangle, XCircle, Eye, FolderOpen } from 'lucide-react'
import {
  importThresholdsFile, importAbsencesFile,
  importThresholdsByPath, importAbsencesByPath,
  previewFile,
} from '../../api/imports'
import { retrainModel } from '../../api/predict'
import type { FilePreview } from '../../types'

type UploadStatus = 'idle' | 'ready' | 'warning' | 'error' | 'imported'

interface ZoneState {
  file: File | null
  path: string
  status: UploadStatus
  message: string
  preview: FilePreview | null
  showPreview: boolean
}

interface Props {
  onComplete: () => void
}

const initZone = (): ZoneState => ({
  file: null, path: '', status: 'idle', message: '', preview: null, showPreview: false,
})

export default function ExcelUploader({ onComplete }: Props) {
  const [threshold, setThreshold] = useState<ZoneState>(initZone())
  const [absence, setAbsence] = useState<ZoneState>(initZone())
  const [importing, setImporting] = useState(false)
  const [importStep, setImportStep] = useState('')
  const [globalError, setGlobalError] = useState('')

  const validateFile = (file: File) => {
    if (!file.name.match(/\.(xlsx|xls)$/i)) return 'Only .xlsx and .xls files are accepted'
    if (file.size > 50 * 1024 * 1024) return 'File must be under 50 MB'
    return null
  }

  const onDropThreshold = useCallback((accepted: File[]) => {
    const file = accepted[0]
    if (!file) return
    const err = validateFile(file)
    if (err) {
      setThreshold(s => ({ ...s, file: null, status: 'error', message: err }))
      return
    }
    setThreshold(s => ({ ...s, file, path: '', status: 'ready', message: file.name, preview: null }))
  }, [])

  const onDropAbsence = useCallback((accepted: File[]) => {
    const file = accepted[0]
    if (!file) return
    const err = validateFile(file)
    if (err) {
      setAbsence(s => ({ ...s, file: null, status: 'error', message: err }))
      return
    }
    setAbsence(s => ({ ...s, file, path: '', status: 'ready', message: file.name, preview: null }))
  }, [])

  const { getRootProps: getRootT, getInputProps: getInputT, isDragActive: isDragT } = useDropzone({
    onDrop: onDropThreshold, accept: { 'application/vnd.ms-excel': ['.xls'], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] }, multiple: false,
  })
  const { getRootProps: getRootA, getInputProps: getInputA, isDragActive: isDragA } = useDropzone({
    onDrop: onDropAbsence, accept: { 'application/vnd.ms-excel': ['.xls'], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] }, multiple: false,
  })

  const handlePathChange = (
    setter: React.Dispatch<React.SetStateAction<ZoneState>>,
    path: string,
  ) => {
    setter(s => ({ ...s, path, file: null, status: path ? 'ready' : 'idle', message: path || '' }))
  }

  const handlePreview = async (type: 'thresholds' | 'absences', state: ZoneState, setter: React.Dispatch<React.SetStateAction<ZoneState>>) => {
    if (!state.path) return
    try {
      const preview = await previewFile(type, state.path)
      setter(s => ({ ...s, preview, showPreview: true, status: preview.status === 'ok' ? 'ready' : 'warning', message: preview.status !== 'ok' ? preview.status : s.message }))
    } catch (e: any) {
      setter(s => ({ ...s, status: 'error', message: e.message }))
    }
  }

  const canImport = (threshold.status === 'ready' || threshold.status === 'imported') &&
    (absence.status === 'ready' || absence.status === 'imported')

  const runImport = async () => {
    setImporting(true)
    setGlobalError('')
    try {
      setImportStep('Reading threshold file…')
      if (threshold.file) await importThresholdsFile(threshold.file)
      else if (threshold.path) await importThresholdsByPath(threshold.path)
      setThreshold(s => ({ ...s, status: 'imported' }))

      setImportStep('Reading absence records…')
      if (absence.file) await importAbsencesFile(absence.file)
      else if (absence.path) await importAbsencesByPath(absence.path)
      setAbsence(s => ({ ...s, status: 'imported' }))

      setImportStep('Training ML model…')
      await retrainModel()

      // Poll until done
      const { getModelStatus } = await import('../../api/predict')
      for (let i = 0; i < 30; i++) {
        await new Promise(r => setTimeout(r, 2000))
        const status = await getModelStatus()
        if (status.status !== 'training') break
      }

      setImportStep('Done!')
      setTimeout(() => onComplete(), 800)
    } catch (e: any) {
      setGlobalError(e.message)
      setImportStep('')
    } finally {
      setImporting(false)
    }
  }

  const StatusIcon = ({ status }: { status: UploadStatus }) => {
    if (status === 'ready' || status === 'imported') return <CheckCircle size={14} className="text-green-400" />
    if (status === 'warning') return <AlertTriangle size={14} className="text-yellow-400" />
    if (status === 'error') return <XCircle size={14} className="text-red-400" />
    return null
  }

  const Zone = ({
    label, subtitle, rootProps, inputProps, isDragActive, state, setter, type,
    pathSetter,
  }: {
    label: string; subtitle: string
    rootProps: ReturnType<typeof getRootT>; inputProps: ReturnType<typeof getInputT>
    isDragActive: boolean; state: ZoneState
    setter: React.Dispatch<React.SetStateAction<ZoneState>>
    type: 'thresholds' | 'absences'
    pathSetter: (p: string) => void
  }) => (
    <div className="flex-1 space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-slate-200">{label}</h3>
        <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
      </div>

      {/* Drop zone */}
      <div
        {...rootProps}
        className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
          isDragActive
            ? 'border-accent bg-accent/10'
            : state.status === 'ready' || state.status === 'imported'
            ? 'border-green-500/40 bg-green-500/5'
            : state.status === 'error'
            ? 'border-red-500/40 bg-red-500/5'
            : 'border-[#2d3148] hover:border-accent/50 bg-[#20243a]/50'
        }`}
      >
        <input {...inputProps} />
        <Upload size={20} className="mx-auto mb-2 text-slate-500" />
        <p className="text-xs text-slate-400">Drag & drop .xlsx / .xls or <span className="text-accent">browse</span></p>
        <p className="text-[10px] text-slate-600 mt-1">Max 50 MB</p>
      </div>

      {/* Path input */}
      <div className="flex items-center gap-2">
        <FolderOpen size={13} className="text-slate-500 shrink-0" />
        <input
          type="text"
          placeholder="Or enter local file path…"
          value={state.path}
          onChange={e => pathSetter(e.target.value)}
          className="flex-1 text-xs px-3 py-2 rounded-lg border border-[#2d3148] bg-[#20243a] text-slate-300 focus:outline-none focus:border-accent"
        />
        {state.path && (
          <button
            onClick={() => handlePreview(type, state, setter)}
            className="flex items-center gap-1 px-2.5 py-2 text-xs rounded-lg border border-[#2d3148] text-slate-400 hover:text-slate-200 hover:border-accent/50 transition-all"
          >
            <Eye size={11} /> Preview
          </button>
        )}
      </div>

      {/* Status */}
      {state.status !== 'idle' && (
        <div className={`flex items-center gap-2 text-xs px-3 py-2 rounded-lg ${
          state.status === 'ready' || state.status === 'imported' ? 'bg-green-500/10 text-green-400' :
          state.status === 'warning' ? 'bg-yellow-500/10 text-yellow-400' :
          'bg-red-500/10 text-red-400'
        }`}>
          <StatusIcon status={state.status} />
          <span>{state.status === 'imported' ? '✓ Imported successfully' : state.message}</span>
        </div>
      )}

      {/* Preview table */}
      {state.showPreview && state.preview && (
        <div className="rounded-xl border border-[#2d3148] overflow-hidden">
          <div className="px-3 py-2 bg-[#20243a] border-b border-[#2d3148] flex items-center justify-between">
            <span className="text-[10px] text-slate-400 font-medium">
              Preview · {state.preview.total_rows} rows · Detected: {Object.entries(state.preview.detected_columns).map(([k, v]) => `${k}="${v}"`).join(', ')}
            </span>
            <button onClick={() => setter(s => ({ ...s, showPreview: false }))} className="text-slate-500 hover:text-slate-300 text-xs">✕</button>
          </div>
          <div className="overflow-x-auto max-h-40">
            <table className="w-full text-[10px]">
              <thead>
                <tr className="border-b border-[#1f2235]">
                  {state.preview.columns.map(c => (
                    <th key={c} className="px-3 py-2 text-left text-slate-500 whitespace-nowrap">{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {state.preview.preview.map((row, i) => (
                  <tr key={i} className="border-b border-[#1f2235]">
                    {state.preview!.columns.map(c => (
                      <td key={c} className="px-3 py-1.5 text-slate-400 whitespace-nowrap">{String(row[c] ?? '')}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )

  return (
    <div className="space-y-5">
      <div className="flex gap-5 flex-col md:flex-row">
        <Zone
          label="Station Thresholds"
          subtitle="One row per station. Needs: Station name + Min employees per shift"
          rootProps={getRootT()}
          inputProps={getInputT()}
          isDragActive={isDragT}
          state={threshold}
          setter={setThreshold}
          type="thresholds"
          pathSetter={p => handlePathChange(setThreshold, p)}
        />
        <Zone
          label="Historic Absence Data"
          subtitle="One row per employee per day. Needs: Employee ID + Station + Date + Absent/Present"
          rootProps={getRootA()}
          inputProps={getInputA()}
          isDragActive={isDragA}
          state={absence}
          setter={setAbsence}
          type="absences"
          pathSetter={p => handlePathChange(setAbsence, p)}
        />
      </div>

      {globalError && (
        <div className="flex items-center gap-2 text-xs px-4 py-3 rounded-lg bg-red-500/10 text-red-400 border border-red-500/20">
          <XCircle size={14} />
          {globalError}
        </div>
      )}

      {importing && (
        <div className="flex items-center gap-3 text-sm text-slate-300 px-4 py-3 rounded-xl bg-accent/10 border border-accent/20">
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" style={{ animation: 'spin 0.9s linear infinite' }}>
            <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
            <circle cx="12" cy="12" r="10" stroke="#2d3148" strokeWidth="3" />
            <path d="M12 2 A10 10 0 0 1 22 12" stroke="#6366f1" strokeWidth="3" strokeLinecap="round" />
          </svg>
          {importStep}
        </div>
      )}

      <button
        onClick={runImport}
        disabled={!canImport || importing}
        className="px-6 py-3 rounded-xl bg-accent text-white font-semibold text-sm hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-lg shadow-accent/20 hover:shadow-accent/30"
      >
        {importing ? importStep : 'Import & Train Model'}
      </button>
    </div>
  )
}
