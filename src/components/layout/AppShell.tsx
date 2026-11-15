import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  BriefcaseIcon,
  BuildingsIcon,
  CaretDownIcon,
  ChartBarIcon,
  CreditCardIcon,
  EnvelopeSimpleIcon,
  GearSixIcon,
  GraduationCapIcon,
  ListIcon,
  ListChecksIcon,
  ScrollIcon,
  SparkleIcon,
  ShieldCheckIcon,
  SignOutIcon,
  SquaresFourIcon,
  StudentIcon,
  UserCircleIcon,
  XIcon,
} from '@phosphor-icons/react'
import { APP_CONFIG } from '../../config/app'
import { useAuth } from '../../lib/auth'
import { NAV_PERMISSIONS } from '../../lib/permissions'
import { roleLabel } from '../../lib/roles'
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
    to: '/projects',
    label: 'Projects',
    icon: BriefcaseIcon,
    section: 'main',
  },
  {
    to: '/subscriptions',
    label: 'Subscriptions',
    icon: CreditCardIcon,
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
    label: 'Career content',
    icon: GraduationCapIcon,
    section: 'main',
  },
  {
    to: '/spotlights',
    label: 'Spotlights',
    icon: SparkleIcon,
    section: 'main',
  },
  {
    to: '/leads',
    label: 'Coaching & leads',
    icon: EnvelopeSimpleIcon,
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
    to: '/audit',
    label: 'Audit & reports',
    icon: ScrollIcon,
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
  const [accountOpen, setAccountOpen] = useState(false)
  const accountRef = useRef<HTMLDivElement>(null)
  const accountMenuId = useId()

  useEffect(() => {
    if (!accountOpen) return
    function onPointerDown(e: MouseEvent) {
      if (
        accountRef.current &&
        !accountRef.current.contains(e.target as Node)
      ) {
        setAccountOpen(false)
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setAccountOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [accountOpen])

  if (!user) return <>{children}</>

  const nav = NAV.filter((item) => {
    const needed = NAV_PERMISSIONS[item.to]
    if (!needed || needed.length === 0) return true
    return can(needed)
  })
  const mainNav = nav.filter((i) => i.section === 'main')
  const systemNav = nav.filter((i) => i.section === 'system')

  function requestLogout() {
    setAccountOpen(false)
    setMobileOpen(false)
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
            className="flex w-full min-h-10 items-center gap-3 rounded-md px-3 text-sm font-semibold text-danger hover:bg-danger-subtle"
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
            <button
              type="button"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-brand/25 bg-surface text-ink shadow-sm hover:bg-accent-subtle md:hidden"
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              onClick={() => setMobileOpen((v) => !v)}
            >
              {mobileOpen ? (
                <XIcon className="h-5 w-5" weight="bold" />
              ) : (
                <ListIcon className="h-5 w-5" weight="bold" />
              )}
            </button>
            <div className="min-w-0 flex-1 md:ml-0">
              <p className="truncate text-sm font-semibold text-ink">
                {APP_CONFIG.consoleName}
              </p>
              <p className="truncate text-xs text-ink-muted">
                Welcome back, {user.username}
              </p>
            </div>
            <div className="relative ml-auto shrink-0" ref={accountRef}>
              <button
                type="button"
                className="inline-flex min-h-10 items-center gap-2 rounded-md px-1.5 py-1 transition-colors hover:bg-paper"
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                aria-controls={accountMenuId}
                onClick={() => setAccountOpen((v) => !v)}
              >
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
                <CaretDownIcon
                  className={cn(
                    'hidden h-3.5 w-3.5 text-ink-muted transition-transform sm:block',
                    accountOpen && 'rotate-180',
                  )}
                  weight="bold"
                />
              </button>

              {accountOpen ? (
                <div
                  id={accountMenuId}
                  role="menu"
                  className={cn(
                    'z-50 overflow-hidden rounded-lg border border-line bg-surface py-1 shadow-[0_12px_32px_rgba(33,20,58,0.12)]',
                    'fixed inset-x-4 top-[3.75rem] w-auto sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-52',
                  )}
                >
                  <Link
                    role="menuitem"
                    to="/profile"
                    className="flex items-center gap-2 px-3 py-2.5 text-sm font-medium text-ink hover:bg-accent-subtle hover:text-brand"
                    onClick={() => setAccountOpen(false)}
                  >
                    <UserCircleIcon className="h-4 w-4" weight="duotone" />
                    Profile
                  </Link>
                  <Link
                    role="menuitem"
                    to="/settings/socials"
                    className="flex items-center gap-2 px-3 py-2.5 text-sm font-medium text-ink hover:bg-accent-subtle hover:text-brand"
                    onClick={() => setAccountOpen(false)}
                  >
                    <GearSixIcon className="h-4 w-4" weight="duotone" />
                    Settings
                  </Link>
                  <button
                    role="menuitem"
                    type="button"
                    className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-semibold text-danger hover:bg-danger-subtle"
                    onClick={requestLogout}
                  >
                    <SignOutIcon className="h-4 w-4" weight="duotone" />
                    Log out
                  </button>
                </div>
              ) : null}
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
