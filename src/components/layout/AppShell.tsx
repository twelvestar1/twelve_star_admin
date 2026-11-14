import type { ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { APP_CONFIG } from '../../config/app'
import { useAuth } from '../../lib/auth'
import { NAV_PERMISSIONS } from '../../lib/permissions'
import { roleLabel } from '../../lib/roles'
import { Button } from '../ui/Button'
import { useConfirmDialog } from '../ui/ConfirmDialog'
import { cn } from '../../lib/cn'

const NAV = [
  { to: '/users', label: 'Users', end: true },
  { to: '/companies', label: 'Companies' },
  { to: '/survey', label: 'Survey' },
  { to: '/career', label: 'Career' },
  { to: '/resources', label: 'Resources' },
  { to: '/staff', label: 'Staff' },
]

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout, can } = useAuth()
  const navigate = useNavigate()
  const { ask, dialog: confirmDialog } = useConfirmDialog()

  if (!user) return <>{children}</>

  const nav = NAV.filter((item) => {
    const needed = NAV_PERMISSIONS[item.to]
    return !needed || can(needed)
  })

  function requestLogout() {
    ask({
      title: 'Log out?',
      description: 'You will need to sign in again to access the admin console.',
      confirmLabel: 'Log out',
      tone: 'danger',
      onConfirm: async () => {
        await logout()
        navigate('/login')
      },
    })
  }

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:h-16 sm:px-6">
          <img
            src={APP_CONFIG.logoMark}
            alt=""
            className="h-8 w-8 rounded-lg object-cover"
          />
          <div>
            <p className="font-display text-sm font-semibold text-brand sm:text-base">
              {APP_CONFIG.consoleName}
            </p>
            <p className="text-xs text-ink-muted">
              {roleLabel(user.role)} · {user.username}
            </p>
          </div>
          <nav aria-label="Admin" className="ml-auto hidden items-center gap-1 md:flex">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'inline-flex min-h-10 items-center rounded-md px-3 text-sm font-semibold',
                    isActive
                      ? 'bg-accent-subtle text-brand'
                      : 'text-ink-muted hover:bg-paper hover:text-ink',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <Button
            variant="secondary"
            className="ml-2 min-h-10 px-3 text-sm"
            onClick={requestLogout}
          >
            Log out
          </Button>
        </div>
        <nav
          aria-label="Admin mobile"
          className="flex gap-1 overflow-x-auto border-t border-line px-4 py-2 md:hidden"
        >
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'inline-flex min-h-9 shrink-0 items-center rounded-md px-3 text-sm font-semibold',
                  isActive
                    ? 'bg-accent-subtle text-brand'
                    : 'text-ink-muted hover:bg-paper',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>
      {confirmDialog}
    </div>
  )
}
