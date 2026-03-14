import React from 'react'
import { useLocation } from 'react-router-dom'
import { useCompanyConfig } from '../../hooks/useCompanySetup'
import { Building2 } from 'lucide-react'

const titles: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/import': 'Import Data',
  '/settings': 'Settings',
  '/setup': 'Setup Wizard',
}

export default function TopBar() {
  const location = useLocation()
  const { data: company } = useCompanyConfig()
  const title = titles[location.pathname] ?? 'Absenteeism Prediction'

  return (
    <header
      style={{ borderBottom: '1px solid #2d3148' }}
      className="h-14 px-6 flex items-center justify-between bg-[#13151f]/60 backdrop-blur-sm"
    >
      <h1 className="text-base font-semibold text-slate-100">{title}</h1>
      {company && (
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <Building2 size={14} />
          <span>{company.company_name}</span>
          {company.industry && (
            <span className="px-2 py-0.5 rounded-full bg-accent/10 text-accent text-xs">
              {company.industry}
            </span>
          )}
        </div>
      )}
    </header>
  )
}
