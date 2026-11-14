import { useId, useState, type InputHTMLAttributes } from 'react'
import { EyeIcon } from '@phosphor-icons/react/Eye'
import { EyeSlashIcon } from '@phosphor-icons/react/EyeSlash'
import { cn } from '../../lib/cn'

export type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & {
  label: string
  helperText?: string
  error?: string
  hideLabel?: boolean
}

export function Input({
  label,
  helperText,
  error,
  hideLabel,
  className,
  required,
  type = 'text',
  ...props
}: InputProps) {
  const id = useId()
  const [passwordVisible, setPasswordVisible] = useState(false)
  const isPassword = type === 'password'
  const resolvedType = isPassword
    ? passwordVisible
      ? 'text'
      : 'password'
    : type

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
      <div className="relative">
        <input
          id={id}
          type={resolvedType}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'min-h-11 w-full rounded-md border bg-surface px-3 text-base text-ink transition-[border-color,box-shadow] duration-150',
            isPassword && 'pr-12',
            error
              ? 'border-danger focus-visible:outline-danger'
              : 'border-line focus-visible:border-brand/40',
            'placeholder:text-ink-subtle',
            className,
          )}
          {...props}
        />
        {isPassword ? (
          <button
            type="button"
            className="absolute top-1/2 right-1.5 flex min-h-9 min-w-9 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-paper hover:text-ink"
            onClick={() => setPasswordVisible((v) => !v)}
            aria-label={passwordVisible ? 'Hide password' : 'Show password'}
            aria-pressed={passwordVisible}
          >
            {passwordVisible ? (
              <EyeSlashIcon size={20} weight="regular" aria-hidden="true" />
            ) : (
              <EyeIcon size={20} weight="regular" aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>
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
