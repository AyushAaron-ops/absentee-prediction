import React from 'react'

interface Props {
  children: React.ReactNode
  className?: string
}

export default function PageWrapper({ children, className = '' }: Props) {
  return (
    <main className={`flex-1 overflow-y-auto p-6 space-y-5 page-enter ${className}`}>
      {children}
    </main>
  )
}
