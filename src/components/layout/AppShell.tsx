import { useState, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  BriefcaseIcon,
  BuildingsIcon,
  ChartBarIcon,
  GraduationCapIcon,
  ListChecksIcon,
  ShieldCheckIcon,
  SignOutIcon,
  SquaresFourIcon,
  StudentIcon,
  UserCircleIcon,
} from '@phosphor-icons/react'
import { APP_CONFIG } from '../../config/app'
import { useAuth } from '../../lib/auth'
import { NAV_PERMISSIONS } from '../../lib/permissions'
import { roleLabel } from '../../lib/roles'
import { Button } from '../ui/Button'
import { useConfirmDialog } from '../ui/ConfirmDialog'
import { cn } from '../../lib/cn'

type NavItem = {
  to: string
  label: string
  end?: boolean
  icon: typeof SquaresFourIcon
  section: 'main' | 'system'
}

const NAV: NavItem[] = [
  {
    to: '/',
    label: 'Overview',
    end: true,
    icon: SquaresFourIcon,
    section: 'main',
  },
  {
    to: '/users',
    label: 'Users & students',
    icon: StudentIcon,
    section: 'main',
  },
  {
    to: '/companies',
    label: 'Companies',
    icon: BuildingsIcon,
    section: 'main',
  },
  {
    to: '/career',
    label: 'Career profiles',
    icon: ChartBarIcon,
    section: 'main',
  },
  {
    to: '/resources',
    label: 'Career resources',
    icon: GraduationCapIcon,
    section: 'main',
  },
  {
    to: '/survey',
    label: 'Survey',
    icon: ListChecksIcon,
    section: 'main',
  },
  {
    to: '/staff',
    label: 'Staff & privileges',
    icon: ShieldCheckIcon,
    section: 'system',
  },
  {
    to: '/profile',
    label: 'My profile',
    icon: UserCircleIcon,
    section: 'system',
  },
]

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout, can } = useAuth()
  const navigate = useNavigate()
  const { ask, dialog: confirmDialog } = useConfirmDialog()
  const [mobileOpen, setMobileOpen] = useState(false)

  if (!user) return <>{children}</>

  const nav = NAV.filter((item) => {
    const needed = NAV_PERMISSIONS[item.to]
    if (!needed || needed.length === 0) return true
    return can(needed)
  })
  const mainNav = nav.filter((i) => i.section === 'main')
  const systemNav = nav.filter((i) => i.section === 'system')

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

  function NavSection({
    title,
    items,
  }: {
    title: string
    items: NavItem[]
  }) {
    if (items.length === 0) return null
    return (
      <div className="mb-6">
        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
          {title}
        </p>
        <ul className="space-y-1">
          {items.map((item) => {
            const Icon = item.icon
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-10 items-center gap-3 rounded-md px-3 text-sm font-semibold transition-colors',
                      isActive
                        ? 'bg-accent-subtle text-brand'
                        : 'text-ink-muted hover:bg-paper hover:text-ink',
                    )
                  }
                >
                  <Icon className="h-5 w-5 shrink-0" weight="duotone" />
                  {item.label}
                </NavLink>
              </li>
            )
          })}
        </ul>
      </div>
    )
  }

  const sidebar = (
    <>
      <div className="flex items-center gap-3 border-b border-line px-4 py-4">
        <img
          src={APP_CONFIG.logoMark}
          alt=""
          className="h-9 w-9 rounded-lg object-cover"
        />
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-semibold text-brand">
            {APP_CONFIG.shortName}
          </p>
          <p className="truncate text-xs text-ink-muted">
            Platform administration
          </p>
        </div>
        <span className="ml-auto shrink-0 rounded-md bg-teal-subtle px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-teal">
          {roleLabel(user.role)}
        </span>
      </div>

      <nav
        aria-label="Admin"
        className="flex flex-1 flex-col overflow-y-auto px-3 py-4"
      >
        <NavSection title="Main menu" items={mainNav} />
        <NavSection title="System" items={systemNav} />
        <div className="mt-auto border-t border-line pt-4">
          <a
            href={APP_CONFIG.mainAppUrl}
            className="mb-2 flex min-h-10 items-center gap-3 rounded-md px-3 text-sm font-semibold text-ink-muted hover:bg-paper hover:text-ink"
          >
            <BriefcaseIcon className="h-5 w-5" weight="duotone" />
            Open main app
          </a>
          <button
            type="button"
            onClick={requestLogout}
            className="flex w-full min-h-10 items-center gap-3 rounded-md px-3 text-sm font-semibold text-ink-muted hover:bg-danger-subtle hover:text-danger"
          >
            <SignOutIcon className="h-5 w-5" weight="duotone" />
            Log out
          </button>
        </div>
      </nav>
    </>
  )

  return (
    <div className="relative flex min-h-dvh bg-paper">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top_left,_rgba(98,38,176,0.07),_transparent_55%)]"
      />

      {/* Desktop sidebar */}
      <aside className="relative z-20 hidden w-64 shrink-0 flex-col border-r border-line bg-surface md:flex">
        {sidebar}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-ink/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-[min(18rem,88vw)] flex-col bg-surface shadow-lg">
            {sidebar}
          </aside>
        </div>
      ) : null}

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-md">
          <div className="flex h-14 items-center gap-3 px-4 sm:h-16 sm:px-6">
            <Button
              type="button"
              variant="secondary"
              className="!min-h-10 !px-3 md:hidden"
              onClick={() => setMobileOpen(true)}
            >
              Menu
            </Button>
            <div className="min-w-0 md:ml-0">
              <p className="truncate text-sm font-semibold text-ink">
                {APP_CONFIG.consoleName}
              </p>
              <p className="truncate text-xs text-ink-muted">
                Welcome back, {user.username}
              </p>
            </div>
            <div className="ml-auto flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-sm font-medium text-ink">{user.username}</p>
                <p className="text-xs text-ink-muted">{user.email}</p>
              </div>
              <span
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-brand text-sm font-semibold text-white"
                aria-hidden="true"
              >
                {user.username.slice(0, 1).toUpperCase()}
              </span>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 md:py-8">
          {children}
        </main>
      </div>

      {confirmDialog}
    </div>
  )
}
