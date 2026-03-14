import React from 'react'
import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Upload,
  Settings,
  BrainCircuit,
  Activity,
} from 'lucide-react'

const links = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/import', icon: Upload, label: 'Import Data' },
  { to: '/settings', icon: Settings, label: 'Settings' },
]

export default function Sidebar() {
  return (
    <aside
      style={{ background: '#13151f', borderRight: '1px solid #2d3148' }}
      className="w-56 flex-shrink-0 flex flex-col h-full"
    >
      {/* Logo */}
      <div className="px-5 py-5 border-b border-[#2d3148]">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center">
            <BrainCircuit size={16} className="text-white" />
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-100 leading-tight">AbsenceIQ</div>
            <div className="text-[10px] text-slate-500 leading-tight">Prediction Tool</div>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {links.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                isActive
                  ? 'bg-accent/15 text-accent'
                  : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
              }`
            }
          >
            <Icon size={16} />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="px-4 py-4 border-t border-[#2d3148]">
        <div className="flex items-center gap-2">
          <Activity size={12} className="text-success" />
          <span className="text-[11px] text-slate-500">API connected</span>
        </div>
      </div>
    </aside>
  )
}
