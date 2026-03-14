import client from './client'
import type { WorkWeekConfig } from '../types'

export const getWorkWeekConfig = async (year: number, month: number): Promise<WorkWeekConfig> => {
  const { data } = await client.get('/workweek/config', { params: { year, month } })
  return data
}

export const setWorkWeekConfig = async (config: WorkWeekConfig) => {
  const { data } = await client.post('/workweek/config', config)
  return data
}

export const previewWorkingDates = async (months = 2) => {
  const { data } = await client.get('/workweek/preview', { params: { months } })
  return data
}
