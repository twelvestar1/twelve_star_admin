export function todayIsoDate(now = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function isPastIsoDate(value: string, now = new Date()): boolean {
  if (!value) return false
  return value < todayIsoDate(now)
}
