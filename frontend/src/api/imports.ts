import client from './client'
import type { ImportStatus, ImportResult, FilePreview } from '../types'

export const getImportStatus = async (): Promise<ImportStatus> => {
  const { data } = await client.get('/import/status')
  return data
}

export const importThresholdsFile = async (file: File): Promise<ImportResult> => {
  const form = new FormData()
  form.append('file', file)
  const { data } = await client.post('/import/thresholds', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

export const importThresholdsByPath = async (filePath: string): Promise<ImportResult> => {
  const { data } = await client.post(`/import/thresholds?file_path=${encodeURIComponent(filePath)}`)
  return data
}

export const importAbsencesFile = async (file: File): Promise<ImportResult> => {
  const form = new FormData()
  form.append('file', file)
  const { data } = await client.post('/import/absences', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

export const importAbsencesByPath = async (filePath: string): Promise<ImportResult> => {
  const { data } = await client.post(`/import/absences?file_path=${encodeURIComponent(filePath)}`)
  return data
}

export const previewFile = async (fileType: 'thresholds' | 'absences', filePath: string): Promise<FilePreview> => {
  const { data } = await client.get('/import/preview', {
    params: { file_type: fileType, file_path: filePath },
  })
  return data
}
