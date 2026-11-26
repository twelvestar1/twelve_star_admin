import { useId, type TextareaHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

export type TextareaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> & {
  label: string
  helperText?: string
  error?: string
  hideLabel?: boolean
}

export function Textarea({
  label,
  helperText,
  error,
  hideLabel,
  className,
  required,
  rows = 4,
  ...props
}: TextareaProps) {
  const id = useId()
  const describedBy = error
    ? `${id}-error`
    : helperText
      ? `${id}-helper`
      : undefined

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className={cn(
          'text-sm font-semibold text-ink',
          hideLabel && 'sr-only',
        )}
      >
        {label}
        {required ? <span className="text-danger"> *</span> : null}
      </label>
      <textarea
        id={id}
        rows={rows}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          'w-full rounded-md border bg-surface px-3 py-2 text-base text-ink',
          error ? 'border-danger' : 'border-line',
          className,
        )}
        {...props}
      />
      {helperText && !error ? (
        <p id={`${id}-helper`} className="text-sm text-ink-muted">
          {helperText}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
