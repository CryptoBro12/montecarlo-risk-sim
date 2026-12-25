import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface TooltipProps {
  label: string
  children: ReactNode
}

export function Tooltip({ label, children }: TooltipProps) {
  const id = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const tipRef = useRef<HTMLSpanElement>(null)
  const [open, setOpen] = useState(false)
  const [coords, setCoords] = useState({ top: 0, left: 0 })

  useLayoutEffect(() => {
    if (!open || !buttonRef.current || !tipRef.current) return
    const button = buttonRef.current.getBoundingClientRect()
    const tip = tipRef.current.getBoundingClientRect()
    const margin = 8
    let left = button.left + button.width / 2 - tip.width / 2
    left = Math.min(window.innerWidth - tip.width - margin, Math.max(margin, left))
    let top = button.top - tip.height - margin
    if (top < margin) {
      top = button.bottom + margin
    }
    setCoords({ top, left })
  }, [open, children])

  return (
    <span className="relative inline-flex items-center">
      <button
        ref={buttonRef}
        type="button"
        className="ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full border border-line text-[10px] font-semibold text-mist hover:border-teal hover:text-teal"
        aria-describedby={id}
        aria-label={label}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      >
        ?
      </button>
      {open
        ? createPortal(
            <span
              ref={tipRef}
              id={id}
              role="tooltip"
              style={{ top: coords.top, left: coords.left }}
              className="pointer-events-none fixed z-50 w-56 rounded-lg border border-line bg-navy-800 px-3 py-2 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-ice shadow-xl"
            >
              {children}
            </span>,
            document.body,
          )
        : null}
    </span>
  )
}
