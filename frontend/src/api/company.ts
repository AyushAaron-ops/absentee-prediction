import client from './client'
import type { CompanyConfig, CompanySetupInput } from '../types'

export const getCompanyConfig = async (): Promise<CompanyConfig> => {
  const { data } = await client.get('/company/config')
  return data
}

export const setupCompany = async (input: CompanySetupInput): Promise<CompanyConfig> => {
  const { data } = await client.post('/company/setup', input)
  return data
}

export const updateCompanyConfig = async (input: CompanySetupInput): Promise<CompanyConfig> => {
  const { data } = await client.put('/company/config', input)
  return data
}
