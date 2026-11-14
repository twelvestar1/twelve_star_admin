import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '../../lib/cn'
import { Spinner } from './Spinner'

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'danger'
  | 'inverse'
  | 'ghostDark'

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-accent text-white hover:bg-accent-hover border border-transparent',
  secondary:
    'bg-surface border border-brand/45 text-ink hover:bg-accent-subtle hover:border-brand/65',
  tertiary:
    'bg-transparent text-brand hover:underline border border-transparent',
  danger: 'bg-danger text-white hover:opacity-90 border border-transparent',
  /** Light button on dark surfaces — brand text on white (never inherit white) */
  inverse:
    'bg-white text-brand border border-white hover:bg-accent-subtle hover:text-brand hover:border-accent-subtle',
  /** Outline on dark surfaces — white text, never ink */
  ghostDark:
    'bg-transparent text-white border border-white/55 hover:bg-white/10 hover:text-white hover:border-white/80',
}

type CommonProps = {
  variant?: ButtonVariant
  className?: string
  disabled?: boolean
  loading?: boolean
  children?: ReactNode
}

type ButtonAsButton = CommonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'children'> & {
    to?: undefined
  }

type ButtonAsLink = CommonProps &
  Omit<ComponentProps<typeof Link>, 'className' | 'children'> & {
    to: string
  }

export type ButtonProps = ButtonAsButton | ButtonAsLink

const base =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-5 text-base font-semibold transition-[color,background-color,border-color,transform,opacity] duration-200 ease-out active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100'

function isLinkProps(props: ButtonProps): props is ButtonAsLink {
  return typeof (props as ButtonAsLink).to === 'string'
}

export function Button(props: ButtonProps) {
  const {
    variant = 'primary',
    className,
    disabled,
    loading = false,
    children,
  } = props
  const classes = cn(base, variantClasses[variant], className)
  const busy = Boolean(loading)
  const content = (
    <>
      {busy ? <Spinner size={18} label="Loading" /> : null}
      <span
        className={cn(
          'inline-flex items-center justify-center gap-2',
          busy && 'opacity-90',
        )}
      >
        {children}
      </span>
    </>
  )

  if (isLinkProps(props)) {
    const {
      variant: _variant,
      className: _className,
      disabled: _disabled,
      loading: _loading,
      children: _children,
      to,
      ...linkRest
    } = props
    if (disabled || busy) {
      return (
        <span
          className={cn(classes, 'pointer-events-none opacity-50')}
          aria-disabled="true"
        >
          {content}
        </span>
      )
    }
    return (
      <Link to={to} className={classes} {...linkRest}>
        {content}
      </Link>
    )
  }

  const {
    type = 'button',
    variant: _variant,
    className: _className,
    disabled: _disabled,
    loading: _loading,
    children: _children,
    to: _to,
    ...buttonRest
  } = props

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...buttonRest}
    >
      {content}
    </button>
  )
}
