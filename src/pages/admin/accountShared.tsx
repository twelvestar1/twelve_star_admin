import { Chip } from '../../components/ui/Chip'
import type { ConfirmRequest } from '../../components/ui/ConfirmDialog'
import { toast } from '../../components/ui/Toast'
import { ApiError, api } from '../../lib/api'

export function userStatusChip(status: string) {
  switch (status) {
    case 'active':
      return <Chip tone="success">Active</Chip>
    case 'suspended':
      return <Chip tone="danger">Suspended</Chip>
    case 'pending_deletion':
      return <Chip tone="waiting">Pending deletion</Chip>
    case 'deleted':
      return <Chip tone="neutral">Deleted</Chip>
    default:
      return <Chip tone="neutral">{status}</Chip>
  }
}

export function linkStatusChip(status: string) {
  if (status === 'confirmed') return <Chip tone="success">Linked</Chip>
  if (status === 'pending') return <Chip tone="waiting">Pending</Chip>
  return <Chip tone="neutral">{status}</Chip>
}

/** Detail URL under the role's own section so the sidebar highlights correctly. */
export function accountPath(role: string, id: string) {
  if (role === 'student') return `/students/${id}`
  if (role === 'parent') return `/parents/${id}`
  if (role === 'company') return `/companies/${id}`
  return `/users/${id}`
}

export const ACCOUNT_STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'pending_deletion', label: 'Pending deletion' },
  { value: 'deleted', label: 'Deleted' },
]

/** Suspend or reactivate an account behind a confirm dialog with an audit reason. */
export function confirmAccountStatus(
  ask: (request: ConfirmRequest) => void,
  user: { id: string; username: string },
  status: 'active' | 'suspended',
  onDone: () => Promise<unknown> | void,
) {
  ask({
    title:
      status === 'suspended'
        ? `Suspend @${user.username}?`
        : `Reactivate @${user.username}?`,
    description:
      status === 'suspended'
        ? 'They will be signed out and blocked from logging in until reactivated.'
        : 'They will be able to sign in again.',
    confirmLabel: status === 'suspended' ? 'Suspend' : 'Reactivate',
    tone: status === 'suspended' ? 'danger' : 'primary',
    reason: {
      label: 'Reason',
      placeholder:
        status === 'suspended'
          ? 'Why is this account being suspended?'
          : 'Why is this account being reactivated?',
      helperText: 'Stored in the audit log for other staff.',
      required: status === 'suspended',
    },
    onConfirm: async (reason) => {
      try {
        await api(`/admin/users/${user.id}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status, reason: reason || undefined }),
        })
        toast.success({
          title:
            status === 'suspended'
              ? 'Account suspended'
              : 'Account reactivated',
          message: `@${user.username} is now ${status}.`,
        })
        await onDone()
      } catch (err) {
        toast.error(
          err instanceof ApiError ? err.message : 'Could not update account.',
        )
      }
    },
  })
}

export function ageFromDob(dob: string | null | undefined): number | null {
  if (!dob) return null
  const birth = new Date(dob)
  if (Number.isNaN(birth.getTime())) return null
  const now = new Date()
  let age = now.getFullYear() - birth.getFullYear()
  const beforeBirthday =
    now.getMonth() < birth.getMonth() ||
    (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate())
  if (beforeBirthday) age -= 1
  return age
}
