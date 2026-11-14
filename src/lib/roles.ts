export type UserRole =
  | 'student'
  | 'parent'
  | 'company'
  | 'admin'
  | 'moderator'

export function roleHome(role: UserRole): string {
  switch (role) {
    case 'admin':
    case 'moderator':
      return '/users'
    default:
      return '/login'
  }
}

export function roleLabel(role: UserRole): string {
  switch (role) {
    case 'student':
      return 'Student'
    case 'parent':
      return 'Parent'
    case 'company':
      return 'Company'
    case 'admin':
      return 'Admin'
    case 'moderator':
      return 'Moderator'
    default:
      return role
  }
}

export function isStaffRole(role: UserRole): boolean {
  return role === 'admin' || role === 'moderator'
}
