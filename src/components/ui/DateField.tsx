import { useId, type InputHTMLAttributes } from 'react'
import { CalendarBlankIcon } from '@phosphor-icons/react'
import { cn } from '../../lib/cn'
import { todayIsoDate } from '../../lib/dates'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'type'> & {
  label: string
  helperText?: string
  error?: string
  tip?: string
  disallowPast?: boolean
}

export function DateField({
  label,
  helperText,
  error,
  tip,
  required,
  disallowPast = true,
  className,
  min,
  ...props
}: Props) {
  const id = useId()
  const minDate = min ?? (disallowPast ? todayIsoDate() : undefined)

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        <label htmlFor={id} className="text-sm font-semibold text-ink">
          {label}
          {required ? <span className="text-danger"> *</span> : null}
        </label>
        {tip ? (
          <span
            className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-accent-subtle text-[10px] font-bold text-brand"
            title={tip}
          >
            i
          </span>
        ) : null}
      </div>
      {helperText ? (
        <p className="text-sm text-ink-muted">{helperText}</p>
      ) : null}
      <div className="relative">
        <CalendarBlankIcon
          className="pointer-events-none absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-brand/70"
          weight="duotone"
          aria-hidden
        />
        <input
          id={id}
          type="date"
          required={required}
          min={minDate}
          aria-invalid={error ? true : undefined}
          className={cn(
            'min-h-11 w-full rounded-md border bg-surface py-2 pr-3 pl-11 text-base text-ink',
            error ? 'border-danger' : 'border-line focus-visible:border-brand/40',
            className,
          )}
          {...props}
        />
      </div>
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
