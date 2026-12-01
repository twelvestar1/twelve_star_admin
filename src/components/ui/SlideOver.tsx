import { useEffect, type ReactNode } from 'react'
import { XIcon } from '@phosphor-icons/react'
import { cn } from '../../lib/cn'
import { Button } from './Button'

export type SlideOverSize = 'md' | 'lg' | 'xl'

const SIZE_CLASSES: Record<SlideOverSize, string> = {
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-3xl',
}

export type SlideOverProps = {
  open: boolean
  onClose: () => void
  title: ReactNode
  eyebrow?: ReactNode
  description?: ReactNode
  footer?: ReactNode
  size?: SlideOverSize
  bodyClassName?: string
  footerClassName?: string
  children: ReactNode
}

export function SlideOver({
  open,
  onClose,
  title,
  eyebrow,
  description,
  footer,
  size = 'lg',
  bodyClassName,
  footerClassName,
  children,
}: SlideOverProps) {
  useEffect(() => {
    if (!open) return

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Close"
        className="absolute inset-0 bg-ink/40"
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        className={cn(
          'relative z-10 flex h-full w-full animate-[drawerIn_200ms_ease-out] flex-col bg-surface shadow-xl',
          SIZE_CLASSES[size],
        )}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div className="min-w-0">
            {eyebrow ? (
              <div className="text-xs font-semibold uppercase tracking-wide text-brand">
                {eyebrow}
              </div>
            ) : null}
            <h2 className="font-display text-xl font-semibold text-ink">
              {title}
            </h2>
            {description ? (
              <div className="mt-1 text-sm text-ink-muted">{description}</div>
            ) : null}
          </div>
          <Button
            type="button"
            variant="tertiary"
            className="shrink-0"
            onClick={onClose}
          >
            <XIcon className="h-5 w-5" />
            Close
          </Button>
        </div>

        <div className={cn('flex-1 overflow-y-auto px-5 py-5', bodyClassName)}>
          {children}
        </div>

        {footer ? (
          <div
            className={cn(
              'flex shrink-0 flex-wrap items-center justify-end gap-3 border-t border-line bg-surface px-5 py-4',
              footerClassName,
            )}
          >
            {footer}
          </div>
        ) : null}
      </aside>
    </div>
  )
}
