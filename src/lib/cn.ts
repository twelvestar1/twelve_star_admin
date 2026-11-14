import { twMerge } from 'tailwind-merge'

/** Merge class names; later Tailwind utilities correctly override earlier ones. */
export function cn(
  ...parts: Array<string | false | null | undefined>
): string {
  return twMerge(parts.filter(Boolean).join(' '))
}
