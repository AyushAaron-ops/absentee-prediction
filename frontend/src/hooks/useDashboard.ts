import { useQuery } from '@tanstack/react-query'
import { getDashboardSummary } from '../api/dashboard'

export function useDashboard(days = 30) {
  return useQuery({
    queryKey: ['dashboard', days],
    queryFn: () => getDashboardSummary(days),
    retry: 2,
    staleTime: 2 * 60 * 1000,
  })
}
