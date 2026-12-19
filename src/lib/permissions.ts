export type StaffPermission = string

export function hasPermission(
  permissions: string[] | undefined,
  role: string | undefined,
  needed: string | string[],
): boolean {
  if (role === 'admin') return true
  if (!permissions?.length) return false
  const list = Array.isArray(needed) ? needed : [needed]
  return list.some((p) => permissions.includes(p))
}

export const NAV_PERMISSIONS: Record<string, string[]> = {
  '/': [], // overview visible to any staff
  '/students': ['users.list', 'students.list'],
  '/parents': ['users.list', 'parents.list'],
  '/guardian-requests': ['users.list', 'students.list', 'parents.list'],
  '/users': ['users.list'],
  '/companies': ['companies.list'],
  '/projects': ['projects.moderate'],
  '/subscriptions': ['billing.view', 'billing.manage'],
  '/survey': ['survey.manage'],
  '/career': ['career.list'],
  '/resources': ['resources.manage'],
  '/career-guide': ['resources.manage'],
  '/spotlights': ['resources.manage'],
  '/leads': ['resources.manage'],
  '/staff': ['staff.list', 'staff.create', 'staff.manage_permissions'],
  '/audit': ['audit.view'],
  '/legal': ['resources.manage'],
  '/profile': [], // any staff can open their own profile
}
