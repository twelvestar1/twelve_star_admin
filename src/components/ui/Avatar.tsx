import { cn } from '../../lib/cn'

type Props = {
  src?: string | null
  name: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const sizes = {
  sm: 'h-9 w-9 text-xs',
  md: 'h-14 w-14 text-base',
  lg: 'h-24 w-24 text-2xl',
}

export function Avatar({ src, name, size = 'md', className }: Props) {
  const initial = (name.trim().slice(0, 1) || '?').toUpperCase()
  if (src) {
    return (
      <img
        src={src}
        alt=""
        className={cn(
          'shrink-0 rounded-full object-cover ring-2 ring-surface',
          sizes[size],
          className,
        )}
      />
    )
  }
  return (
    <div
      aria-hidden
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full bg-brand/15 font-semibold text-brand ring-2 ring-surface',
        sizes[size],
        className,
      )}
    >
      {initial}
    </div>
  )
}
