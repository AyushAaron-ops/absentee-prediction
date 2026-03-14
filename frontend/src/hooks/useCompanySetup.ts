import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getCompanyConfig, setupCompany, updateCompanyConfig } from '../api/company'
import type { CompanySetupInput } from '../types'

export function useCompanyConfig() {
  return useQuery({
    queryKey: ['company-config'],
    queryFn: getCompanyConfig,
    retry: 1,
    staleTime: 5 * 60 * 1000,
  })
}

export function useSetupCompany() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: CompanySetupInput) => setupCompany(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['company-config'] }),
  })
}

export function useUpdateCompany() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: CompanySetupInput) => updateCompanyConfig(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['company-config'] }),
  })
}
