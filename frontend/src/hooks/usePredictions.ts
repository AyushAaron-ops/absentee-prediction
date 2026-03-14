import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getHeatmap, getCritical, retrainModel, getModelStatus } from '../api/predict'
import { getImportStatus } from '../api/imports'

export function useHeatmap(days = 30, shift = 'all') {
  return useQuery({
    queryKey: ['heatmap', days, shift],
    queryFn: () => getHeatmap(days, shift),
    retry: 2,
    staleTime: 2 * 60 * 1000,
  })
}

export function useCritical(days = 30, threshold = 90) {
  return useQuery({
    queryKey: ['critical', days, threshold],
    queryFn: () => getCritical(days, threshold),
    retry: 2,
    staleTime: 2 * 60 * 1000,
  })
}

export function useModelStatus() {
  return useQuery({
    queryKey: ['model-status'],
    queryFn: getModelStatus,
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === 'training' ? 2000 : false
    },
  })
}

export function useImportStatus() {
  return useQuery({
    queryKey: ['import-status'],
    queryFn: getImportStatus,
    staleTime: 30 * 1000,
  })
}

export function useRetrain() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: retrainModel,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['model-status'] })
      qc.invalidateQueries({ queryKey: ['heatmap'] })
      qc.invalidateQueries({ queryKey: ['critical'] })
    },
  })
}
