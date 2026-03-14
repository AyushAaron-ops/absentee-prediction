import client from './client'
import type { HeatmapResponse, CriticalResponse, ModelStatus } from '../types'

export const getHeatmap = async (days = 30, shift = 'all'): Promise<HeatmapResponse> => {
  const { data } = await client.get('/predict/heatmap', { params: { days, shift } })
  return data
}

export const getCritical = async (days = 30, threshold = 90): Promise<CriticalResponse> => {
  const { data } = await client.get('/predict/critical', { params: { days, threshold } })
  return data
}

export const retrainModel = async (): Promise<{ status: string; job_id: string }> => {
  const { data } = await client.post('/model/retrain')
  return data
}

export const getModelStatus = async (): Promise<ModelStatus> => {
  const { data } = await client.get('/model/status')
  return data
}
