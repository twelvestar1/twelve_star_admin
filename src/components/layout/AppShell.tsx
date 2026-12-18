import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import {
  ArrowSquareOutIcon,
  BriefcaseIcon,
  BuildingsIcon,
  CaretDownIcon,
  CaretLineLeftIcon,
  CaretLineRightIcon,
  ChartBarIcon,
  CreditCardIcon,
  EnvelopeSimpleIcon,
  GearSixIcon,
  GraduationCapIcon,
  ListIcon,
  ListChecksIcon,
  MegaphoneIcon,
  ScrollIcon,
  ShieldCheckIcon,
  SignOutIcon,
  SquaresFourIcon,
  StudentIcon,
  UserCircleIcon,
  UsersThreeIcon,
  XIcon,
  BooksIcon,
} from '@phosphor-icons/react'
import { APP_CONFIG } from '../../config/app'
import { useAuth } from '../../lib/auth'
import { NAV_PERMISSIONS } from '../../lib/permissions'
import { roleLabel } from '../../lib/roles'
import { uiActions, useUiStore } from '../../lib/uiStore'
import { useConfirmDialog } from '../ui/ConfirmDialog'
import { cn } from '../../lib/cn'

type Icon = typeof SquaresFourIcon

type NavLeaf = {
  kind: 'leaf'
  to: string
  label: string
  end?: boolean
  icon: Icon
}

type NavGroup = {
  kind: 'group'
  id: string
  label: string
  icon: Icon
  children: NavLeaf[]
}

type NavEntry = NavLeaf | NavGroup

type NavSectionDef = { title: string; entries: NavEntry[] }

const leaf = (
  to: string,
  label: string,
  icon: Icon,
  end?: boolean,
): NavLeaf => ({ kind: 'leaf', to, label, icon, end })

const NAV: NavSectionDef[] = [
  {
    title: 'Main menu',
    entries: [
      leaf('/', 'Overview', SquaresFourIcon, true),
      {
        kind: 'group',
        id: 'people',
        label: 'People',
        icon: UsersThreeIcon,
        children: [
          leaf('/users', 'Users & students', StudentIcon),
          leaf('/companies', 'Companies', BuildingsIcon),
        ],
      },
      {
        kind: 'group',
        id: 'marketplace',
        label: 'Projects & billing',
        icon: BriefcaseIcon,
        children: [
          leaf('/projects', 'Projects', BriefcaseIcon),
          leaf('/subscriptions', 'Subscriptions', CreditCardIcon),
        ],
      },
      {
        kind: 'group',
        id: 'career',
        label: 'Career & content',
        icon: GraduationCapIcon,
        children: [
          leaf('/career', 'Career profiles', ChartBarIcon),
          leaf('/resources', 'Library & guides', BooksIcon),
          leaf('/spotlights', 'Spotlights', MegaphoneIcon),
          leaf('/survey', 'Survey', ListChecksIcon),
        ],
      },
      leaf('/leads', 'Coaching & leads', EnvelopeSimpleIcon),
    ],
  },
  {
    title: 'System',
    entries: [
      {
        kind: 'group',
        id: 'administration',
        label: 'Administration',
        icon: ShieldCheckIcon,
        children: [
          leaf('/staff', 'Staff & privileges', ShieldCheckIcon),
          leaf('/audit', 'Audit & reports', ScrollIcon),
          leaf('/settings', 'Settings', GearSixIcon),
        ],
      },
      leaf('/profile', 'My profile', UserCircleIcon),
    ],
  },
]

function isLeafActive(item: NavLeaf, pathname: string) {
  if (item.end || item.to === '/') return pathname === item.to
  return pathname === item.to || pathname.startsWith(`${item.to}/`)
}

function filterNav(can: (perms: string[]) => boolean): NavSectionDef[] {
  const allowed = (item: NavLeaf) => {
    const needed = NAV_PERMISSIONS[item.to]
    return !needed || needed.length === 0 || can(needed)
  }
  return NAV.map((section) => ({
    ...section,
    entries: section.entries.flatMap<NavEntry>((entry) => {
      if (entry.kind === 'leaf') return allowed(entry) ? [entry] : []
      const children = entry.children.filter(allowed)
      if (children.length === 0) return []
      return [{ ...entry, children }]
    }),
  })).filter((section) => section.entries.length > 0)
}

function findActive(sections: NavSectionDef[], pathname: string) {
  for (const section of sections) {
    for (const entry of section.entries) {
      if (entry.kind === 'leaf') {
        if (isLeafActive(entry, pathname)) return { group: null, item: entry }
      } else {
        const item = entry.children.find((c) => isLeafActive(c, pathname))
        if (item) return { group: entry, item }
      }
    }
  }
  return null
}

const linkBase =
  'flex min-h-10 items-center gap-3 rounded-md px-3 text-sm font-semibold transition-colors'
const linkIdle = 'text-ink-muted hover:bg-paper hover:text-ink'
const linkActive = 'bg-accent-subtle text-brand'

function NavLeafLink({
  item,
  collapsed,
  nested,
  onNavigate,
}: {
  item: NavLeaf
  collapsed: boolean
  nested?: boolean
  onNavigate: () => void
}) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      end={item.end}
      title={collapsed ? item.label : undefined}
      aria-label={collapsed ? item.label : undefined}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          linkBase,
          collapsed && 'justify-center px-0',
          nested && !collapsed && 'min-h-9 pl-11 font-medium',
          isActive ? linkActive : linkIdle,
        )
      }
    >
      {nested && !collapsed ? null : (
        <Icon className="h-5 w-5 shrink-0" weight="duotone" />
      )}
      {collapsed ? null : <span className="truncate">{item.label}</span>}
    </NavLink>
  )
}

function NavGroupItem({
  group,
  pathname,
  onNavigate,
}: {
  group: NavGroup
  pathname: string
  onNavigate: () => void
}) {
  const open = useUiStore((s) => s.openGroups[group.id] ?? false)
  const panelId = useId()
  const Icon = group.icon
  const containsActive = group.children.some((c) => isLeafActive(c, pathname))

  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => uiActions.setGroupOpen(group.id, !open)}
        className={cn(
          linkBase,
          'w-full text-left',
          containsActive && !open ? 'text-brand' : linkIdle,
        )}
      >
        <Icon className="h-5 w-5 shrink-0" weight="duotone" />
        <span className="flex-1 truncate">{group.label}</span>
        <CaretDownIcon
          className={cn(
            'h-3.5 w-3.5 shrink-0 text-ink-subtle transition-transform',
            open ? 'rotate-0' : '-rotate-90',
          )}
          weight="bold"
        />
      </button>
      <div
        id={panelId}
        inert={!open}
        className={cn(
          'grid transition-[grid-template-rows] duration-200 ease-out',
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
        )}
      >
        <ul className="relative mt-0.5 space-y-0.5 overflow-hidden before:absolute before:bottom-1 before:left-[1.4rem] before:top-1 before:w-px before:bg-line">
          {group.children.map((child) => (
            <li key={child.to}>
              <NavLeafLink
                item={child}
                collapsed={false}
                nested
                onNavigate={onNavigate}
              />
            </li>
          ))}
        </ul>
      </div>
    </li>
  )
}

function SideNav({
  sections,
  collapsed,
  pathname,
  onNavigate,
  onLogout,
}: {
  sections: NavSectionDef[]
  collapsed: boolean
  pathname: string
  onNavigate: () => void
  onLogout: () => void
}) {
  return (
    <nav
      aria-label="Admin"
      className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-3 py-4 scrollbar-thin"
    >
      {sections.map((section, index) => (
        <div key={section.title} className="mb-5">
          {collapsed ? (
            index > 0 ? (
              <div className="mx-2 mb-3 border-t border-line" />
            ) : null
          ) : (
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
              {section.title}
            </p>
          )}
          <ul className="space-y-1">
            {section.entries.map((entry) => {
              if (entry.kind === 'leaf') {
                return (
                  <li key={entry.to}>
                    <NavLeafLink
                      item={entry}
                      collapsed={collapsed}
                      onNavigate={onNavigate}
                    />
                  </li>
                )
              }
              if (collapsed) {
                return entry.children.map((child) => (
                  <li key={child.to}>
                    <NavLeafLink
                      item={child}
                      collapsed
                      onNavigate={onNavigate}
                    />
                  </li>
                ))
              }
              return (
                <NavGroupItem
                  key={entry.id}
                  group={entry}
                  pathname={pathname}
                  onNavigate={onNavigate}
                />
              )
            })}
          </ul>
        </div>
      ))}

      <div className="mt-auto space-y-1 border-t border-line pt-4">
        <a
          href={APP_CONFIG.mainAppUrl}
          title={collapsed ? 'Open main app' : undefined}
          aria-label={collapsed ? 'Open main app' : undefined}
          className={cn(linkBase, linkIdle, collapsed && 'justify-center px-0')}
        >
          <ArrowSquareOutIcon className="h-5 w-5 shrink-0" weight="duotone" />
          {collapsed ? null : 'Open main app'}
        </a>
        <button
          type="button"
          onClick={onLogout}
          title={collapsed ? 'Log out' : undefined}
          aria-label={collapsed ? 'Log out' : undefined}
          className={cn(
            linkBase,
            'w-full text-danger hover:bg-danger-subtle',
            collapsed && 'justify-center px-0',
          )}
        >
          <SignOutIcon className="h-5 w-5 shrink-0" weight="duotone" />
          {collapsed ? null : 'Log out'}
        </button>
      </div>
    </nav>
  )
}

function Brand({ collapsed, role }: { collapsed: boolean; role: string }) {
  return (
    <div
      className={cn(
        'flex h-16 shrink-0 items-center gap-3 border-b border-line',
        collapsed ? 'justify-center px-2' : 'px-4',
      )}
    >
      <img
        src={APP_CONFIG.logoMark}
        alt=""
        className="h-9 w-9 shrink-0 rounded-lg object-cover"
      />
      {collapsed ? null : (
        <>
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-semibold text-brand">
              {APP_CONFIG.shortName}
            </p>
            <p className="truncate text-xs text-ink-muted">
              Platform administration
            </p>
          </div>
          <span className="ml-auto shrink-0 rounded-md bg-teal-subtle px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-teal">
            {role}
          </span>
        </>
      )}
    </div>
  )
}

const ShellContext = createContext(false)

/**
 * Pages still wrap themselves in `AppShell`; inside the persistent
 * `AdminLayout` it renders children only so the shell is never mounted twice.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const insideLayout = useContext(ShellContext)
  if (insideLayout) return <>{children}</>
  return <ShellFrame>{children}</ShellFrame>
}

export function AdminLayout() {
  return (
    <ShellFrame>
      <ShellContext.Provider value={true}>
        <Outlet />
      </ShellContext.Provider>
    </ShellFrame>
  )
}

function ShellFrame({ children }: { children: ReactNode }) {
  const { user, logout, can } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { ask, dialog: confirmDialog } = useConfirmDialog()
  const collapsed = useUiStore((s) => s.sidebarCollapsed)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const accountRef = useRef<HTMLDivElement>(null)
  const accountMenuId = useId()

  const sections = user ? filterNav(can) : []
  const active = findActive(sections, pathname)
  const activeGroupId = active?.group?.id

  useEffect(() => {
    if (activeGroupId) uiActions.setGroupOpen(activeGroupId, true)
  }, [activeGroupId])

  useEffect(() => {
    setMobileOpen(false)
    setAccountOpen(false)
    window.scrollTo({ top: 0 })
  }, [pathname])

  useEffect(() => {
    if (!mobileOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setMobileOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      document.removeEventListener('keydown', onKey)
    }
  }, [mobileOpen])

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

  const closeMobile = () => setMobileOpen(false)
  const role = roleLabel(user.role)

  return (
    <div className="flex min-h-dvh bg-paper">
      {/* Desktop sidebar: pinned to the viewport with its own scroll area. */}
      <aside
        className={cn(
          'sticky top-0 z-20 hidden h-dvh shrink-0 flex-col border-r border-line bg-surface transition-[width] duration-200 md:flex',
          collapsed ? 'w-[4.5rem]' : 'w-64',
        )}
      >
        <Brand collapsed={collapsed} role={role} />
        <SideNav
          sections={sections}
          collapsed={collapsed}
          pathname={pathname}
          onNavigate={closeMobile}
          onLogout={requestLogout}
        />
      </aside>

      {/* Mobile drawer */}
      <div
        className={cn(
          'fixed inset-0 z-50 md:hidden',
          mobileOpen ? 'pointer-events-auto' : 'pointer-events-none',
        )}
        aria-hidden={!mobileOpen}
      >
        <button
          type="button"
          aria-label="Close menu"
          tabIndex={mobileOpen ? 0 : -1}
          className={cn(
            'absolute inset-0 bg-ink/40 transition-opacity duration-200',
            mobileOpen ? 'opacity-100' : 'opacity-0',
          )}
          onClick={closeMobile}
        />
        <aside
          className={cn(
            'relative z-10 flex h-full w-[min(18rem,88vw)] flex-col bg-surface shadow-lg transition-transform duration-200 ease-out',
            mobileOpen ? 'translate-x-0' : '-translate-x-full',
          )}
          inert={!mobileOpen}
        >
          <Brand collapsed={false} role={role} />
          <SideNav
            sections={sections}
            collapsed={false}
            pathname={pathname}
            onNavigate={closeMobile}
            onLogout={requestLogout}
          />
        </aside>
      </div>

      <div className="flex min-w-0 flex-1 flex-col overflow-x-clip">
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
            <button
              type="button"
              className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-paper hover:text-ink md:inline-flex"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              onClick={uiActions.toggleSidebar}
            >
              {collapsed ? (
                <CaretLineRightIcon className="h-5 w-5" weight="bold" />
              ) : (
                <CaretLineLeftIcon className="h-5 w-5" weight="bold" />
              )}
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs text-ink-muted">
                {active?.group ? active.group.label : APP_CONFIG.consoleName}
              </p>
              <p className="truncate text-sm font-semibold text-ink">
                {active?.item.label ?? `Welcome back, ${user.username}`}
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
