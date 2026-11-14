import { CircleNotchIcon } from '@phosphor-icons/react/CircleNotch'
import { cn } from '../../lib/cn'

export function Spinner({
  className,
  size = 20,
  label = 'Loading',
}: {
  className?: string
  size?: number
  /** Accessible name (visually hidden) */
  label?: string
}) {
  return (
    <span
      className={cn('inline-flex items-center gap-2', className)}
      role="status"
      aria-live="polite"
    >
      <CircleNotchIcon
        size={size}
        weight="bold"
        className="animate-spin text-current"
        aria-hidden="true"
      />
      <span className="sr-only">{label}</span>
    </span>
  )
}

export function LoadingBlock({
  label = 'Loading…',
  className,
}: {
  label?: string
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 py-16 text-ink-muted',
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <Spinner size={28} label={label} />
      <p className="text-sm font-medium">{label}</p>
    </div>
  )
}
