import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { DotsThreeVerticalIcon } from '@phosphor-icons/react'
import { cn } from '../../lib/cn'

export type RowAction = {
  label: string
  icon?: ReactNode
  /** Internal route; navigates on select. */
  to?: string
  /** External link; opens in a new tab. */
  href?: string
  onSelect?: () => void
  tone?: 'default' | 'danger'
  disabled?: boolean
  hidden?: boolean
}

const MENU_WIDTH = 208
const GAP = 6
const VIEWPORT_PAD = 8

export function ActionMenu({
  actions,
  label = 'Row actions',
}: {
  actions: RowAction[]
  label?: string
}) {
  const visible = actions.filter((a) => !a.hidden)
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuId = useId()
  const navigate = useNavigate()

  const close = useCallback((restoreFocus = false) => {
    setOpen(false)
    setPos(null)
    if (restoreFocus) buttonRef.current?.focus()
  }, [])

  useLayoutEffect(() => {
    if (!open) return
    const button = buttonRef.current
    const menu = menuRef.current
    if (!button || !menu) return
    const rect = button.getBoundingClientRect()
    const menuHeight = menu.offsetHeight
    const spaceBelow = window.innerHeight - rect.bottom
    const top =
      spaceBelow < menuHeight + GAP + VIEWPORT_PAD &&
      rect.top > menuHeight + GAP + VIEWPORT_PAD
        ? rect.top - menuHeight - GAP
        : Math.min(
            rect.bottom + GAP,
            window.innerHeight - menuHeight - VIEWPORT_PAD,
          )
    const left = Math.min(
      Math.max(rect.right - MENU_WIDTH, VIEWPORT_PAD),
      window.innerWidth - MENU_WIDTH - VIEWPORT_PAD,
    )
    setPos({ top: Math.max(top, VIEWPORT_PAD), left })
  }, [open])

  useEffect(() => {
    if (!open || !pos) return
    menuRef.current
      ?.querySelector<HTMLButtonElement>('[role="menuitem"]:not([disabled])')
      ?.focus()
  }, [open, pos])

  useEffect(() => {
    if (!open) return
    function onPointerDown(e: MouseEvent) {
      const target = e.target as Node
      if (
        menuRef.current?.contains(target) ||
        buttonRef.current?.contains(target)
      ) {
        return
      }
      close()
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        close(true)
      }
    }
    const onViewportChange = () => close()
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onViewportChange, true)
    window.addEventListener('resize', onViewportChange)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onViewportChange, true)
      window.removeEventListener('resize', onViewportChange)
    }
  }, [open, close])

  if (visible.length === 0) return null

  function onMenuKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>(
        '[role="menuitem"]:not([disabled])',
      ) ?? [],
    )
    const index = items.indexOf(document.activeElement as HTMLButtonElement)
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      items[(index + 1) % items.length]?.focus()
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      items[(index - 1 + items.length) % items.length]?.focus()
    } else if (e.key === 'Home') {
      e.preventDefault()
      items[0]?.focus()
    } else if (e.key === 'End') {
      e.preventDefault()
      items[items.length - 1]?.focus()
    } else if (e.key === 'Tab') {
      close()
    }
  }

  function run(action: RowAction) {
    close()
    if (action.to) navigate(action.to)
    else if (action.href?.startsWith('mailto:')) window.location.assign(action.href)
    else if (action.href) window.open(action.href, '_blank', 'noopener')
    else action.onSelect?.()
  }

  const firstDanger = visible.findIndex((a) => a.tone === 'danger')

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => (open ? close() : setOpen(true))}
        className={cn(
          'inline-flex h-9 w-9 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-paper hover:text-ink',
          open && 'bg-accent-subtle text-brand hover:bg-accent-subtle hover:text-brand',
        )}
      >
        <DotsThreeVerticalIcon className="h-5 w-5" weight="bold" />
      </button>
      {open
        ? createPortal(
            <div
              ref={menuRef}
              id={menuId}
              role="menu"
              aria-label={label}
              onKeyDown={onMenuKeyDown}
              style={{
                position: 'fixed',
                top: pos?.top ?? -9999,
                left: pos?.left ?? -9999,
                width: MENU_WIDTH,
                visibility: pos ? 'visible' : 'hidden',
              }}
              className="z-[70] overflow-hidden rounded-lg border border-line bg-surface py-1 shadow-[0_12px_32px_rgba(33,20,58,0.16)]"
            >
              {visible.map((action, i) => (
                <div key={action.label}>
                  {i === firstDanger && i > 0 ? (
                    <div className="my-1 border-t border-line" role="separator" />
                  ) : null}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={action.disabled}
                    onClick={() => run(action)}
                    className={cn(
                      'flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm font-medium transition-colors focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50',
                      action.tone === 'danger'
                        ? 'text-danger hover:bg-danger-subtle focus-visible:bg-danger-subtle'
                        : 'text-ink hover:bg-accent-subtle hover:text-brand focus-visible:bg-accent-subtle focus-visible:text-brand',
                    )}
                  >
                    {action.icon ? (
                      <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center">
                        {action.icon}
                      </span>
                    ) : null}
                    <span className="truncate">{action.label}</span>
                  </button>
                </div>
              ))}
            </div>,
            document.body,
          )
        : null}
    </>
  )
}
