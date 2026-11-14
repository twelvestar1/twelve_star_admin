import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export type AlertVariant = 'info' | 'success' | 'warning' | 'danger'

const variants: Record<AlertVariant, string> = {
  info: 'border-info/30 bg-info-subtle text-ink',
  success: 'border-success/30 bg-success-subtle text-ink',
  warning: 'border-warning/30 bg-warning-subtle text-ink',
  danger: 'border-danger/30 bg-danger-subtle text-ink',
}

export function Alert({
  variant = 'info',
  title,
  children,
  className,
}: {
  variant?: AlertVariant
  title?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div
      role="status"
      className={cn(
        'rounded-lg border p-4 text-sm',
        variants[variant],
        className,
      )}
    >
      {title ? <p className="mb-1 font-semibold text-ink">{title}</p> : null}
      <div className="text-ink-muted">{children}</div>
    </div>
  )
}
