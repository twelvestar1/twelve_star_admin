import {
  useEffect,
  useId,
  useRef,
  type ClipboardEvent,
  type KeyboardEvent,
} from 'react'
import { cn } from '../../lib/cn'

export type OtpInputProps = {
  length?: number
  value: string
  onChange: (value: string) => void
  /** Called once when all digits are filled */
  onComplete?: (value: string) => void
  label?: string
  helperText?: string
  error?: string
  disabled?: boolean
  autoFocus?: boolean
  name?: string
}

function onlyDigits(value: string, max: number): string {
  return value.replace(/\D/g, '').slice(0, max)
}

export function OtpInput({
  length = 4,
  value,
  onChange,
  onComplete,
  label = 'Verification code',
  helperText,
  error,
  disabled,
  autoFocus = true,
  name = 'code',
}: OtpInputProps) {
  const groupId = useId()
  const inputsRef = useRef<Array<HTMLInputElement | null>>([])
  const digits = Array.from({ length }, (_, i) => value[i] ?? '')
  const describedBy = error
    ? `${groupId}-error`
    : helperText
      ? `${groupId}-helper`
      : undefined

  useEffect(() => {
    if (!autoFocus || disabled) return
    inputsRef.current[0]?.focus()
  }, [autoFocus, disabled])

  function focusAt(index: number) {
    const el = inputsRef.current[Math.max(0, Math.min(length - 1, index))]
    el?.focus()
    el?.select()
  }

  function updateValue(next: string) {
    const cleaned = onlyDigits(next, length)
    onChange(cleaned)
    if (cleaned.length === length) {
      onComplete?.(cleaned)
    }
  }

  function handleChange(index: number, raw: string) {
    const incoming = onlyDigits(raw, length - index)
    if (!incoming) {
      const next = digits.map((d, i) => (i === index ? '' : d)).join('')
      onChange(next)
      return
    }

    const nextDigits = [...digits]
    if (incoming.length === 1) {
      nextDigits[index] = incoming
      updateValue(nextDigits.join(''))
      if (index < length - 1) focusAt(index + 1)
      return
    }

    for (let i = 0; i < incoming.length && index + i < length; i += 1) {
      nextDigits[index + i] = incoming[i]!
    }
    updateValue(nextDigits.join(''))
    focusAt(Math.min(index + incoming.length, length - 1))
  }

  function handleKeyDown(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        e.preventDefault()
        const next = digits.map((d, i) => (i === index ? '' : d)).join('')
        onChange(next)
        return
      }
      if (index > 0) {
        e.preventDefault()
        focusAt(index - 1)
        const next = digits.map((d, i) => (i === index - 1 ? '' : d)).join('')
        onChange(next)
      }
      return
    }
    if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault()
      focusAt(index - 1)
    }
    if (e.key === 'ArrowRight' && index < length - 1) {
      e.preventDefault()
      focusAt(index + 1)
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault()
    const pasted = onlyDigits(e.clipboardData.getData('text'), length)
    if (!pasted) return
    updateValue(pasted)
    focusAt(Math.min(pasted.length, length) - 1)
  }

  return (
    <div className="space-y-2">
      <label
        id={`${groupId}-label`}
        className="block text-sm font-semibold text-ink"
      >
        {label}
        <span className="text-danger"> *</span>
      </label>
      <div
        role="group"
        aria-labelledby={`${groupId}-label`}
        aria-describedby={describedBy}
        className="flex justify-between gap-2 sm:gap-3"
      >
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(el) => {
              inputsRef.current[index] = el
            }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            name={index === 0 ? name : undefined}
            aria-label={`Digit ${index + 1} of ${length}`}
            maxLength={length}
            disabled={disabled}
            value={digit}
            onChange={(e) => handleChange(index, e.target.value)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onPaste={handlePaste}
            onFocus={(e) => e.target.select()}
            className={cn(
              'h-14 w-full max-w-14 flex-1 rounded-lg border bg-surface text-center font-display text-2xl font-semibold tracking-widest text-ink shadow-sm outline-none transition',
              'focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-accent-subtle',
              error ? 'border-danger' : 'border-line hover:border-ink-subtle',
              disabled && 'cursor-not-allowed opacity-60',
            )}
          />
        ))}
      </div>
      {helperText && !error ? (
        <p id={`${groupId}-helper`} className="text-sm text-ink-muted">
          {helperText}
        </p>
      ) : null}
      {error ? (
        <p id={`${groupId}-error`} className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
