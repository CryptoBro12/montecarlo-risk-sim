import type { ReactNode } from 'react'
import { Tooltip } from './Tooltip'

interface FieldProps {
  label: string
  tooltip: string
  children: ReactNode
  hint?: string
}

export function Field({ label, tooltip, children, hint }: FieldProps) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center text-[11px] font-semibold uppercase tracking-[0.14em] text-mist">
        {label}
        <Tooltip label={`${label} help`}>{tooltip}</Tooltip>
      </span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-mist">{hint}</span> : null}
    </label>
  )
}

export const inputClass =
  'w-full rounded-lg border border-line bg-navy-950 px-3 py-2 text-sm text-ice outline-none transition focus:border-teal'
