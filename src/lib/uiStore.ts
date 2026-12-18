import { useSyncExternalStore } from 'react'

type UiState = {
  sidebarCollapsed: boolean
  openGroups: Record<string, boolean>
}

const STORAGE_KEY = 'twelve_star_admin_ui'

const defaults: UiState = { sidebarCollapsed: false, openGroups: {} }

function readInitial(): UiState {
  if (typeof window === 'undefined') return defaults
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaults
    const parsed = JSON.parse(raw) as Partial<UiState>
    return {
      sidebarCollapsed: Boolean(parsed.sidebarCollapsed),
      openGroups:
        parsed.openGroups && typeof parsed.openGroups === 'object'
          ? parsed.openGroups
          : {},
    }
  } catch {
    return defaults
  }
}

let state: UiState = readInitial()
const listeners = new Set<() => void>()

function setState(patch: Partial<UiState>) {
  state = { ...state, ...patch }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Storage can be unavailable (private mode); keep in-memory state.
  }
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const uiActions = {
  toggleSidebar() {
    setState({ sidebarCollapsed: !state.sidebarCollapsed })
  },
  setGroupOpen(id: string, open: boolean) {
    setState({ openGroups: { ...state.openGroups, [id]: open } })
  },
}

export function useUiStore<T>(selector: (s: UiState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(state),
    () => selector(defaults),
  )
}
