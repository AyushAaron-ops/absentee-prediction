import React from 'react'
import { AlertTriangle, X } from 'lucide-react'

interface Props {
  message: string
  onClose?: () => void
}

export default function ErrorBanner({ message, onClose }: Props) {
  return (
    <div className="flex items-start gap-3 px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm animate-fade-in">
      <AlertTriangle size={16} className="mt-0.5 shrink-0" />
      <span className="flex-1">{message}</span>
      {onClose && (
        <button onClick={onClose} className="shrink-0 hover:text-red-300 transition-colors">
          <X size={14} />
        </button>
      )}
    </div>
  )
}
