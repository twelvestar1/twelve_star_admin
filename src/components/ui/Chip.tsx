import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export type ChipTone =
  | 'neutral'
  | 'waiting'
  | 'active'
  | 'success'
  | 'danger'

const toneClasses: Record<ChipTone, string> = {
  neutral: 'bg-paper text-ink-muted border-line',
  waiting: 'bg-warning-subtle text-warning border-warning/20',
  active: 'bg-info-subtle text-info border-info/20',
  success: 'bg-success-subtle text-success border-success/20',
  danger: 'bg-danger-subtle text-danger border-danger/20',
}

export function Chip({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode
  tone?: ChipTone
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold tracking-wide',
        toneClasses[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}
