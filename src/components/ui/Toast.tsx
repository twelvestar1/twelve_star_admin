import {
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import {
  CheckCircleIcon,
  InfoIcon,
  WarningCircleIcon,
  XCircleIcon,
  XIcon,
} from '@phosphor-icons/react'
import { cn } from '../../lib/cn'

export type ToastTone = 'success' | 'error' | 'warning' | 'info'

export type ToastItem = {
  id: string
  tone: ToastTone
  title?: string
  message: string
  durationMs: number
}

type ToastInput = {
  title?: string
  message: string
  durationMs?: number
}

type Listener = () => void

let toasts: ToastItem[] = []
const listeners = new Set<Listener>()

function emit() {
  for (const l of listeners) l()
}

function subscribe(listener: Listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot() {
  return toasts
}

function push(tone: ToastTone, input: string | ToastInput) {
  const payload = typeof input === 'string' ? { message: input } : input
  const item: ToastItem = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    tone,
    title: payload.title,
    message: payload.message,
    durationMs: payload.durationMs ?? 4200,
  }
  toasts = [...toasts, item].slice(-5)
  emit()
  return item.id
}

function dismiss(id: string) {
  toasts = toasts.filter((t) => t.id !== id)
  emit()
}

export const toast = {
  success: (input: string | ToastInput) => push('success', input),
  error: (input: string | ToastInput) => push('error', input),
  warning: (input: string | ToastInput) => push('warning', input),
  info: (input: string | ToastInput) => push('info', input),
  dismiss,
}

const toneUi: Record<
  ToastTone,
  { icon: typeof CheckCircleIcon; wrap: string; title: string }
> = {
  success: {
    icon: CheckCircleIcon,
    wrap: 'border-success/25 bg-success-subtle',
    title: 'text-success',
  },
  error: {
    icon: XCircleIcon,
    wrap: 'border-danger/25 bg-danger-subtle',
    title: 'text-danger',
  },
  warning: {
    icon: WarningCircleIcon,
    wrap: 'border-warning/25 bg-warning-subtle',
    title: 'text-warning',
  },
  info: {
    icon: InfoIcon,
    wrap: 'border-info/25 bg-info-subtle',
    title: 'text-info',
  },
}

function ToastCard({ item }: { item: ToastItem }) {
  const ui = toneUi[item.tone]
  const Icon = ui.icon

  useEffect(() => {
    if (item.durationMs <= 0) return
    const t = window.setTimeout(() => dismiss(item.id), item.durationMs)
    return () => window.clearTimeout(t)
  }, [item.id, item.durationMs])

  return (
    <div
      role="status"
      className={cn(
        'pointer-events-auto flex w-[min(24rem,calc(100vw-2rem))] gap-3 rounded-lg border p-3 shadow-lg',
        ui.wrap,
      )}
    >
      <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', ui.title)} weight="fill" />
      <div className="min-w-0 flex-1">
        {item.title ? (
          <p className={cn('text-sm font-semibold', ui.title)}>{item.title}</p>
        ) : null}
        <p className="text-sm text-ink">{item.message}</p>
      </div>
      <button
        type="button"
        aria-label="Dismiss"
        className="shrink-0 rounded-md p-1 text-ink-muted hover:bg-surface/70 hover:text-ink"
        onClick={() => dismiss(item.id)}
      >
        <XIcon className="h-4 w-4" />
      </button>
    </div>
  )
}

export function ToastViewport() {
  const items = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])

  if (!mounted || typeof document === 'undefined') return null

  return createPortal(
    <div
      aria-live="polite"
      aria-relevant="additions"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[90] flex flex-col items-center gap-2 p-4 sm:inset-x-auto sm:right-0 sm:items-end sm:p-6"
    >
      {items.map((item) => (
        <ToastCard key={item.id} item={item} />
      ))}
    </div>,
    document.body,
  )
}

export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <ToastViewport />
    </>
  )
}
