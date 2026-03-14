import client from './client'

export const getShifts = async () => {
  const { data } = await client.get('/shifts')
  return data
}

export const previewRotation = async (days = 30) => {
  const { data } = await client.post(`/shifts/preview-rotation?days=${days}`)
  return data
}
