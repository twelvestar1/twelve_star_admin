import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import {
  AddressBookIcon,
  ArrowSquareOutIcon,
  CompassIcon,
  UserMinusIcon,
  UsersIcon,
  BriefcaseIcon,
  BuildingsIcon,
  CaretDownIcon,
  ChartBarIcon,
  CreditCardIcon,
  EnvelopeSimpleIcon,
  FileTextIcon,
  GearSixIcon,
  GraduationCapIcon,
  ListIcon,
  ListChecksIcon,
  MegaphoneIcon,
  ScrollIcon,
  ShieldCheckIcon,
  SidebarSimpleIcon,
  SignOutIcon,
  SquaresFourIcon,
  StudentIcon,
  UserCircleIcon,
  UsersThreeIcon,
  XIcon,
  BooksIcon,
} from '@phosphor-icons/react'
import { useQuery } from '@tanstack/react-query'
import { APP_CONFIG } from '../../config/app'
import { api } from '../../lib/api'
import { queryKeys } from '../../lib/queryClient'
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
          leaf('/students', 'Students', StudentIcon),
          leaf('/parents', 'Parents & guardians', UsersIcon),
          leaf('/guardian-requests', 'Guardian requests', UserMinusIcon),
          leaf('/companies', 'Companies', BuildingsIcon),
          leaf('/users', 'All accounts', AddressBookIcon),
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
          leaf('/career-guide', 'Career Guide', CompassIcon),
          leaf('/resources', 'Library & resources', BooksIcon),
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
          leaf('/legal', 'Legal documents', FileTextIcon),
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

// Padding keeps icons centred in the 4.5rem rail so they never move while
// the sidebar width animates; only the labels fade.
const linkBase =
  'flex min-h-10 w-full items-center gap-3 overflow-hidden whitespace-nowrap rounded-md px-3.5 text-sm font-semibold transition-colors'
const linkIdle = 'text-ink-muted hover:bg-paper hover:text-ink'
const linkActive = 'bg-accent-subtle text-brand'

const SHORTCUT_LABEL =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
    ? '⌘B'
    : 'Ctrl+B'

/** Pending-work counts keyed by nav path, e.g. { '/guardian-requests': 3 }. */
const NavBadgesContext = createContext<Record<string, number>>({})

function NavCount({ value, hidden }: { value: number; hidden: boolean }) {
  return (
    <span
      aria-label={`${value} pending`}
      className={cn(
        'ml-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-warning px-1.5 text-[11px] font-bold text-white transition-opacity duration-150',
        hidden && 'opacity-0',
      )}
    >
      {value > 99 ? '99+' : value}
    </span>
  )
}

function IconWithDot({ icon: Icon, dot }: { icon: Icon; dot: boolean }) {
  return (
    <span className="relative shrink-0">
      <Icon className="h-5 w-5" weight="duotone" />
      {dot ? (
        <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-warning ring-2 ring-surface" />
      ) : null}
    </span>
  )
}

function FadeLabel({
  hidden,
  className,
  children,
}: {
  hidden: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <span
      className={cn(
        'truncate transition-opacity duration-150 motion-reduce:transition-none',
        hidden ? 'opacity-0' : 'opacity-100 delay-75',
        className,
      )}
    >
      {children}
    </span>
  )
}

/** Hover/focus tooltip shown to the right of rail items; portalled so the
 * sidebar's overflow clipping does not cut it off. */
function RailTip({
  label,
  hint,
  enabled,
  children,
}: {
  label: string
  hint?: string
  enabled: boolean
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)

  const show = () => {
    const rect = ref.current?.getBoundingClientRect()
    if (rect) setPos({ top: rect.top + rect.height / 2, left: rect.right + 10 })
  }
  const hide = () => setPos(null)

  useEffect(() => {
    if (!enabled) setPos(null)
  }, [enabled])

  return (
    <div
      ref={ref}
      onMouseEnter={enabled ? show : undefined}
      onMouseLeave={hide}
      onFocus={enabled ? show : undefined}
      onBlur={hide}
      onClick={hide}
    >
      {children}
      {enabled && pos
        ? createPortal(
            <div
              role="tooltip"
              className="pointer-events-none fixed z-[80] flex -translate-y-1/2 items-center gap-2 whitespace-nowrap rounded-md bg-ink px-2.5 py-1.5 text-xs font-semibold text-white shadow-lg"
              style={{ top: pos.top, left: pos.left }}
            >
              {label}
              {hint ? (
                <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-sans text-[10px] font-medium text-white/80">
                  {hint}
                </kbd>
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}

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
  const badge = useContext(NavBadgesContext)[item.to] ?? 0
  return (
    <RailTip
      label={badge ? `${item.label} (${badge})` : item.label}
      enabled={collapsed}
    >
      <NavLink
        to={item.to}
        end={item.end}
        aria-label={collapsed ? item.label : undefined}
        onClick={onNavigate}
        className={({ isActive }) =>
          cn(
            linkBase,
            nested && 'min-h-9 pl-[2.875rem] pr-2 font-medium',
            isActive ? linkActive : linkIdle,
          )
        }
      >
        {nested ? null : (
          <IconWithDot icon={item.icon} dot={collapsed && badge > 0} />
        )}
        <FadeLabel hidden={collapsed}>{item.label}</FadeLabel>
        {badge > 0 ? <NavCount value={badge} hidden={collapsed} /> : null}
      </NavLink>
    </RailTip>
  )
}

/** Children of a group shown beside the collapsed rail. */
function GroupFlyout({
  group,
  pathname,
  anchor,
  onNavigate,
  onClose,
  onPointerEnter,
  onPointerLeave,
}: {
  group: NavGroup
  pathname: string
  anchor: DOMRect
  onNavigate: () => void
  onClose: () => void
  onPointerEnter: () => void
  onPointerLeave: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const badges = useContext(NavBadgesContext)
  const [top, setTop] = useState(anchor.top)

  useLayoutEffect(() => {
    const height = ref.current?.offsetHeight ?? 0
    setTop(Math.max(8, Math.min(anchor.top, window.innerHeight - height - 8)))
  }, [anchor])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    function onPointerDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onPointerDown)
    window.addEventListener('resize', onClose)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('resize', onClose)
    }
  }, [onClose])

  return createPortal(
    <div
      ref={ref}
      role="menu"
      aria-label={group.label}
      onMouseEnter={onPointerEnter}
      onMouseLeave={onPointerLeave}
      className="fixed z-[80] w-56 rounded-lg border border-line bg-surface p-1.5 shadow-[0_12px_32px_rgba(33,20,58,0.16)]"
      style={{ top, left: anchor.right + 8 }}
    >
      <p className="px-2.5 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
        {group.label}
      </p>
      <ul className="space-y-0.5">
        {group.children.map((child) => {
          const Icon = child.icon
          const active = isLeafActive(child, pathname)
          return (
            <li key={child.to}>
              <Link
                role="menuitem"
                to={child.to}
                onClick={() => {
                  onClose()
                  onNavigate()
                }}
                className={cn(
                  'flex min-h-9 items-center gap-2.5 rounded-md px-2.5 text-sm font-medium transition-colors',
                  active ? linkActive : 'text-ink hover:bg-paper',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" weight="duotone" />
                <span className="truncate">{child.label}</span>
                {badges[child.to] ? (
                  <NavCount value={badges[child.to]} hidden={false} />
                ) : null}
              </Link>
            </li>
          )
        })}
      </ul>
    </div>,
    document.body,
  )
}

function NavGroupItem({
  group,
  collapsed,
  pathname,
  onNavigate,
}: {
  group: NavGroup
  collapsed: boolean
  pathname: string
  onNavigate: () => void
}) {
  const storedOpen = useUiStore((s) => s.openGroups[group.id] ?? false)
  const open = storedOpen && !collapsed
  const panelId = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const closeTimer = useRef<number | undefined>(undefined)
  const [flyout, setFlyout] = useState<DOMRect | null>(null)
  const badges = useContext(NavBadgesContext)
  const groupBadge = group.children.reduce(
    (sum, c) => sum + (badges[c.to] ?? 0),
    0,
  )
  const containsActive = group.children.some((c) => isLeafActive(c, pathname))

  const openFlyout = () => {
    window.clearTimeout(closeTimer.current)
    const rect = buttonRef.current?.getBoundingClientRect()
    if (rect) setFlyout(rect)
  }
  const closeFlyout = useCallback(() => {
    window.clearTimeout(closeTimer.current)
    setFlyout(null)
  }, [])
  const scheduleClose = () => {
    window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => setFlyout(null), 160)
  }

  useEffect(() => {
    if (!collapsed) closeFlyout()
  }, [collapsed, closeFlyout])

  useEffect(() => () => window.clearTimeout(closeTimer.current), [])

  return (
    <li>
      <button
        ref={buttonRef}
        type="button"
        aria-label={collapsed ? group.label : undefined}
        aria-haspopup={collapsed ? 'menu' : undefined}
        aria-expanded={collapsed ? flyout !== null : open}
        aria-controls={collapsed ? undefined : panelId}
        onClick={() => {
          if (collapsed) {
            if (flyout) closeFlyout()
            else openFlyout()
          } else {
            uiActions.setGroupOpen(group.id, !storedOpen)
          }
        }}
        onMouseEnter={collapsed ? openFlyout : undefined}
        onMouseLeave={collapsed ? scheduleClose : undefined}
        className={cn(
          linkBase,
          'text-left',
          containsActive && (collapsed || !open)
            ? collapsed
              ? linkActive
              : 'text-brand hover:bg-paper'
            : linkIdle,
          collapsed && flyout && !containsActive && 'bg-paper text-ink',
        )}
      >
        <IconWithDot icon={group.icon} dot={collapsed && groupBadge > 0} />
        <FadeLabel hidden={collapsed} className="flex-1">
          {group.label}
        </FadeLabel>
        {groupBadge > 0 && !open && !collapsed ? (
          <NavCount value={groupBadge} hidden={false} />
        ) : null}
        <CaretDownIcon
          className={cn(
            'h-3.5 w-3.5 shrink-0 text-ink-subtle transition-[transform,opacity] duration-150',
            open ? 'rotate-0' : '-rotate-90',
            collapsed && 'opacity-0',
          )}
          weight="bold"
        />
      </button>
      <div
        id={panelId}
        inert={!open}
        className={cn(
          'grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none',
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
        )}
      >
        <ul className="relative mt-0.5 space-y-0.5 overflow-hidden before:absolute before:bottom-1 before:left-6 before:top-1 before:w-px before:bg-line">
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
      {collapsed && flyout ? (
        <GroupFlyout
          group={group}
          pathname={pathname}
          anchor={flyout}
          onNavigate={onNavigate}
          onClose={closeFlyout}
          onPointerEnter={openFlyout}
          onPointerLeave={scheduleClose}
        />
      ) : null}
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
      className="flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-contain px-3 py-4 scrollbar-thin"
    >
      {sections.map((section) => (
        <div key={section.title} className="mb-5">
          <div className="relative mb-2 h-4 px-3.5">
            <p
              className={cn(
                'truncate text-[11px] font-semibold uppercase tracking-wider text-ink-subtle transition-opacity duration-150',
                collapsed && 'opacity-0',
              )}
            >
              {section.title}
            </p>
            <span
              aria-hidden
              className={cn(
                'absolute inset-x-2 top-1/2 border-t border-line transition-opacity duration-150',
                collapsed ? 'opacity-100' : 'opacity-0',
              )}
            />
          </div>
          <ul className="space-y-1">
            {section.entries.map((entry) =>
              entry.kind === 'leaf' ? (
                <li key={entry.to}>
                  <NavLeafLink
                    item={entry}
                    collapsed={collapsed}
                    onNavigate={onNavigate}
                  />
                </li>
              ) : (
                <NavGroupItem
                  key={entry.id}
                  group={entry}
                  collapsed={collapsed}
                  pathname={pathname}
                  onNavigate={onNavigate}
                />
              ),
            )}
          </ul>
        </div>
      ))}

      <div className="mt-auto space-y-1 border-t border-line pt-4">
        <RailTip label="Open main app" enabled={collapsed}>
          <a
            href={APP_CONFIG.mainAppUrl}
            aria-label={collapsed ? 'Open main app' : undefined}
            className={cn(linkBase, linkIdle)}
          >
            <ArrowSquareOutIcon className="h-5 w-5 shrink-0" weight="duotone" />
            <FadeLabel hidden={collapsed}>Open main app</FadeLabel>
          </a>
        </RailTip>
        <RailTip label="Log out" enabled={collapsed}>
          <button
            type="button"
            onClick={onLogout}
            aria-label={collapsed ? 'Log out' : undefined}
            className={cn(linkBase, 'text-danger hover:bg-danger-subtle')}
          >
            <SignOutIcon className="h-5 w-5 shrink-0" weight="duotone" />
            <FadeLabel hidden={collapsed}>Log out</FadeLabel>
          </button>
        </RailTip>
      </div>
    </nav>
  )
}

function Brand({
  collapsed,
  role,
  onToggle,
}: {
  collapsed: boolean
  role: string
  /** Omitted in the mobile drawer, which has its own close control. */
  onToggle?: () => void
}) {
  const toggleLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar'
  return (
    <div className="flex h-16 shrink-0 items-center gap-3 overflow-hidden border-b border-line px-[1.125rem]">
      {collapsed && onToggle ? (
        <RailTip label={toggleLabel} hint={SHORTCUT_LABEL} enabled>
          <button
            type="button"
            aria-label={toggleLabel}
            onClick={onToggle}
            className="group relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-paper hover:text-ink"
          >
            <img
              src={APP_CONFIG.logoMark}
              alt=""
              className="h-9 w-9 rounded-lg object-cover transition-opacity group-hover:opacity-0 group-focus-visible:opacity-0"
            />
            <SidebarSimpleIcon
              className="absolute h-5 w-5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
              weight="bold"
            />
          </button>
        </RailTip>
      ) : (
        <img
          src={APP_CONFIG.logoMark}
          alt=""
          className="h-9 w-9 shrink-0 rounded-lg object-cover"
        />
      )}
      <div
        className={cn(
          'min-w-0 flex-1 transition-opacity duration-150',
          collapsed ? 'pointer-events-none opacity-0' : 'opacity-100 delay-75',
        )}
        aria-hidden={collapsed}
      >
        <p className="truncate font-display text-sm font-semibold text-brand">
          {APP_CONFIG.shortName}
        </p>
        <p className="truncate text-xs text-ink-muted">{role} console</p>
      </div>
      {onToggle && !collapsed ? (
        <RailTip label={toggleLabel} hint={SHORTCUT_LABEL} enabled>
          <button
            type="button"
            aria-label={toggleLabel}
            aria-keyshortcuts="Control+B Meta+B"
            onClick={onToggle}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-paper hover:text-ink"
          >
            <SidebarSimpleIcon className="h-5 w-5" weight="bold" />
          </button>
        </RailTip>
      ) : null}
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

  const canSeeGuardianRequests = Boolean(
    user && can(NAV_PERMISSIONS['/guardian-requests']),
  )
  const guardianPending = useQuery({
    queryKey: [...queryKeys.guardianRequests, 'pending-count'],
    queryFn: async () => {
      const res = await api<{
        pendingCount?: number
        requests?: Array<{ status: string }>
      }>('/admin/parent-unlink-requests?status=pending&pageSize=1')
      return (
        res.pendingCount ??
        res.requests?.filter((r) => r.status === 'pending').length ??
        0
      )
    },
    enabled: canSeeGuardianRequests,
    refetchInterval: 120_000,
  })
  const navBadges: Record<string, number> = {
    '/guardian-requests': guardianPending.data ?? 0,
  }

  useEffect(() => {
    if (activeGroupId) uiActions.setGroupOpen(activeGroupId, true)
  }, [activeGroupId])

  useEffect(() => {
    setMobileOpen(false)
    setAccountOpen(false)
    window.scrollTo({ top: 0 })
  }, [pathname])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key.toLowerCase() !== 'b' || !(e.ctrlKey || e.metaKey)) return
      if (e.altKey || e.shiftKey) return
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.isContentEditable ||
          ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
      ) {
        return
      }
      e.preventDefault()
      uiActions.toggleSidebar()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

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
      description:
        'You will need to sign in again to access the admin console.',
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
    <NavBadgesContext.Provider value={navBadges}>
      <div className="flex min-h-dvh bg-paper">
        {/* Desktop sidebar: pinned to the viewport with its own scroll area. */}
        <aside
          className={cn(
            'sticky top-0 z-20 hidden h-dvh shrink-0 flex-col overflow-hidden border-r border-line bg-surface transition-[width] duration-200 ease-out motion-reduce:transition-none md:flex',
            collapsed ? 'w-[4.5rem]' : 'w-64',
          )}
        >
          <Brand
            collapsed={collapsed}
            role={role}
            onToggle={uiActions.toggleSidebar}
          />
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
                    <p className="text-sm font-medium text-ink">
                      {user.username}
                    </p>
                    <p className="text-xs text-ink-muted">{user.email}</p>
                  </div>
                  <span
                    className="relative inline-flex h-9 w-9 items-center justify-center rounded-full bg-brand text-sm font-semibold text-white"
                    aria-hidden="true"
                  >
                    {user.username.slice(0, 1).toUpperCase()}
                    <span className="absolute bottom-0 right-0 flex h-2.5 w-2.5 items-center justify-center">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success/70 motion-reduce:animate-none" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-success ring-2 ring-surface" />
                    </span>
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
    </NavBadgesContext.Provider>
  )
}
