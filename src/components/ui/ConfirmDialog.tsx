import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Button } from './Button'
import { cn } from '../../lib/cn'

export type ConfirmTone = 'primary' | 'danger'

export type ConfirmReasonConfig = {
  label?: string
  placeholder?: string
  required?: boolean
  helperText?: string
}

export type ConfirmRequest = {
  title: string
  description: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  tone?: ConfirmTone
  reason?: ConfirmReasonConfig
  onConfirm: (reason?: string) => void | Promise<void>
}

type ConfirmDialogProps = {
  open: boolean
  title: string
  description: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  tone?: ConfirmTone
  loading?: boolean
  reason?: ConfirmReasonConfig
  reasonValue: string
  reasonError?: string | null
  onReasonChange: (value: string) => void
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'primary',
  loading = false,
  reason,
  reasonValue,
  reasonError,
  onReasonChange,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId()
  const descId = useId()
  const reasonId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const reasonRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const t = window.setTimeout(() => {
      if (reason) reasonRef.current?.focus()
      else panelRef.current?.focus()
    }, 0)
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !loading) onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.clearTimeout(t)
      window.removeEventListener('keydown', onKey)
    }
  }, [open, loading, onCancel, reason])

  if (!open || typeof document === 'undefined') return null

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-4 sm:items-center">
      <button
        type="button"
        aria-label="Close dialog"
        className="absolute inset-0 bg-ink/40"
        disabled={loading}
        onClick={() => {
          if (!loading) onCancel()
        }}
      />
      <div
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        tabIndex={-1}
        className={cn(
          'relative z-10 w-full max-w-md rounded-lg border border-line bg-surface p-5 shadow-lg outline-none sm:p-6',
        )}
      >
        <h2 id={titleId} className="text-lg font-semibold text-ink">
          {title}
        </h2>
        <div id={descId} className="mt-2 text-sm text-ink-muted">
          {description}
        </div>

        {reason ? (
          <div className="mt-4">
            <label
              htmlFor={reasonId}
              className="block text-sm font-semibold text-ink"
            >
              {reason.label ?? 'Reason'}
              {reason.required ? (
                <span className="text-danger"> *</span>
              ) : (
                <span className="font-normal text-ink-muted"> (optional)</span>
              )}
            </label>
            <textarea
              ref={reasonRef}
              id={reasonId}
              rows={3}
              value={reasonValue}
              disabled={loading}
              placeholder={reason.placeholder ?? 'Add a short note for the audit log'}
              onChange={(e) => onReasonChange(e.target.value)}
              className={cn(
                'mt-1.5 w-full resize-y rounded-md border bg-surface px-3 py-2 text-sm text-ink outline-none transition-colors',
                'placeholder:text-ink-subtle focus:border-brand focus:ring-2 focus:ring-brand/20',
                reasonError ? 'border-danger' : 'border-line',
              )}
            />
            {reasonError ? (
              <p className="mt-1 text-sm text-danger" role="alert">
                {reasonError}
              </p>
            ) : reason.helperText ? (
              <p className="mt-1 text-xs text-ink-muted">{reason.helperText}</p>
            ) : null}
          </div>
        ) : null}

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="secondary"
            disabled={loading}
            onClick={onCancel}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={tone === 'danger' ? 'danger' : 'primary'}
            loading={loading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export function useConfirmDialog() {
  const [request, setRequest] = useState<ConfirmRequest | null>(null)
  const [loading, setLoading] = useState(false)
  const [reasonValue, setReasonValue] = useState('')
  const [reasonError, setReasonError] = useState<string | null>(null)

  function ask(next: ConfirmRequest) {
    setReasonValue('')
    setReasonError(null)
    setRequest(next)
  }

  function cancel() {
    if (loading) return
    setRequest(null)
    setReasonValue('')
    setReasonError(null)
  }

  async function confirm() {
    if (!request || loading) return
    const trimmed = reasonValue.trim()
    if (request.reason?.required && !trimmed) {
      setReasonError('Please add a reason before continuing.')
      return
    }
    setLoading(true)
    setReasonError(null)
    try {
      await request.onConfirm(trimmed || undefined)
      setRequest(null)
      setReasonValue('')
    } finally {
      setLoading(false)
    }
  }

  const dialog = (
    <ConfirmDialog
      open={Boolean(request)}
      title={request?.title ?? ''}
      description={request?.description ?? null}
      confirmLabel={request?.confirmLabel}
      cancelLabel={request?.cancelLabel}
      tone={request?.tone}
      reason={request?.reason}
      reasonValue={reasonValue}
      reasonError={reasonError}
      onReasonChange={(v) => {
        setReasonValue(v)
        if (reasonError) setReasonError(null)
      }}
      loading={loading}
      onCancel={cancel}
      onConfirm={() => void confirm()}
    />
  )

  return { ask, dialog }
}
