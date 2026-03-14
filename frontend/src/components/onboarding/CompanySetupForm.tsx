import React from 'react'
import { useSetupStore } from '../../store/setupStore'

const INDUSTRIES = [
  'Manufacturing', 'Logistics', 'Healthcare', 'Retail', 'Construction', 'Other',
]

export default function CompanySetupForm() {
  const store = useSetupStore()

  return (
    <div className="space-y-5 max-w-lg">
      <div>
        <label className="block text-xs font-medium text-slate-400 mb-1.5">
          Company Name <span className="text-red-400">*</span>
        </label>
        <input
          type="text"
          value={store.companyName}
          onChange={e => store.setCompanyInfo({ companyName: e.target.value })}
          placeholder="e.g. Acme Manufacturing Ltd."
          className="w-full px-3 py-2.5 rounded-lg border border-[#2d3148] bg-[#20243a] text-slate-200 text-sm focus:outline-none focus:border-accent"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-400 mb-1.5">Industry</label>
        <select
          value={store.industry}
          onChange={e => store.setCompanyInfo({ industry: e.target.value })}
          className="w-full px-3 py-2.5 rounded-lg border border-[#2d3148] bg-[#20243a] text-slate-200 text-sm focus:outline-none focus:border-accent"
        >
          {INDUSTRIES.map(i => <option key={i}>{i}</option>)}
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-400 mb-1.5">Total Employees</label>
        <input
          type="number"
          min={1}
          value={store.totalEmployees}
          onChange={e => store.setCompanyInfo({ totalEmployees: parseInt(e.target.value) || 0 })}
          className="w-full px-3 py-2.5 rounded-lg border border-[#2d3148] bg-[#20243a] text-slate-200 text-sm focus:outline-none focus:border-accent"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-400 mb-1.5">
          Reference Week Start Date (Monday)
        </label>
        <input
          type="date"
          value={store.referenceMonday}
          onChange={e => store.setCompanyInfo({ referenceMonday: e.target.value })}
          className="w-full px-3 py-2.5 rounded-lg border border-[#2d3148] bg-[#20243a] text-slate-200 text-sm focus:outline-none focus:border-accent"
        />
        <p className="text-xs text-slate-500 mt-1.5">
          This is the Monday that Week 1 of your shift rotation starts on.
        </p>
      </div>
    </div>
  )
}
