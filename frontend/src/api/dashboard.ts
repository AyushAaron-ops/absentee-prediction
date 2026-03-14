import client from './client'
import type { DashboardSummary } from '../types'

export const getDashboardSummary = async (days = 30): Promise<DashboardSummary> => {
  const { data } = await client.get('/dashboard/summary', { params: { days } })
  return data
}

export const downloadCritical = (days = 30) => {
  window.open(`/api/download/critical?days=${days}`, '_blank')
}
