import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'

import Sidebar from './components/layout/Sidebar'
import TopBar from './components/layout/TopBar'
import SetupWizard from './pages/SetupWizard'
import Dashboard from './pages/Dashboard'
import ImportData from './pages/ImportData'
import Settings from './pages/Settings'
import { getCompanyConfig } from './api/company'

function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen overflow-hidden bg-[#0f1117]">
      <Sidebar />
      <div className="flex flex-col flex-1 min-w-0">
        <TopBar />
        {children}
      </div>
    </div>
  )
}

function RootRedirect() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['company-config'],
    queryFn: getCompanyConfig,
    retry: 0,
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-[#0f1117]">
        <div className="text-slate-500 text-sm">Loading…</div>
      </div>
    )
  }

  if (error || !data) {
    return <Navigate to="/setup" replace />
  }

  return <Navigate to="/dashboard" replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/setup" element={<SetupWizard />} />
      <Route
        path="/dashboard"
        element={
          <AppShell>
            <Dashboard />
          </AppShell>
        }
      />
      <Route
        path="/import"
        element={
          <AppShell>
            <ImportData />
          </AppShell>
        }
      />
      <Route
        path="/settings"
        element={
          <AppShell>
            <Settings />
          </AppShell>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
