import React from 'react'
import { Download } from 'lucide-react'
import { downloadCritical } from '../../api/dashboard'

interface Props {
  days?: number
  label?: string
}

export default function DownloadButton({ days = 30, label = 'Download Excel' }: Props) {
  return (
    <button
      onClick={() => downloadCritical(days)}
      className="flex items-center gap-2 px-4 py-2 rounded-lg bg-accent/10 text-accent hover:bg-accent/20 border border-accent/30 text-sm font-medium transition-all hover:shadow-lg hover:shadow-accent/10"
    >
      <Download size={15} />
      {label}
    </button>
  )
}
