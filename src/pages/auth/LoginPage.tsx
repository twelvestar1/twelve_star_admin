import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { APP_CONFIG } from '../../config/app'
import { ApiError } from '../../lib/api'
import { GuestOnly, isOtpLoginResult, useAuth } from '../../lib/auth'
import { roleHome } from '../../lib/roles'

export function LoginPage() {
  return (
    <GuestOnly>
      <LoginForm />
    </GuestOnly>
  )
}

function LoginForm() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setPending(true)
    const fd = new FormData(e.currentTarget)
    try {
      const result = await login({
        usernameOrEmail: String(fd.get('identifier') ?? ''),
        password: String(fd.get('password') ?? ''),
      })
      if (isOtpLoginResult(result)) {
        navigate('/verify-otp', {
          replace: true,
          state: {
            challengeId: result.challengeId,
            emailHint: result.emailHint,
            message: result.message,
          },
        })
        return
      }
      navigate(roleHome(result.role), { replace: true })
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not sign in. Check your details.',
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <img
        src={APP_CONFIG.logoMark}
        alt=""
        className="h-12 w-12 rounded-xl object-cover"
      />
      <h1 className="mt-4 font-display text-3xl font-semibold text-ink">
        {APP_CONFIG.consoleName}
      </h1>
      <p className="mt-2 text-ink-muted">
        Staff sign-in for {APP_CONFIG.name}. Student, parent, and company
        accounts use the{' '}
        <a
          href={APP_CONFIG.mainAppUrl}
          className="font-semibold text-brand hover:underline"
        >
          main app
        </a>
        .
      </p>
      <form className="mt-8 space-y-4" onSubmit={(e) => void onSubmit(e)}>
        {error ? (
          <Alert variant="danger" title="Sign-in failed">
            {error}
          </Alert>
        ) : null}
        <Input
          label="Username or email"
          name="identifier"
          autoComplete="username"
          required
        />
        <Input
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
        <Button type="submit" loading={pending} className="w-full">
          {pending ? 'Signing in…' : 'Log in'}
        </Button>
      </form>
      <p className="mt-6 text-sm text-ink-muted">
        <Link to="/verify-otp" className="hidden" />
        First login may ask for a 4-digit email code.
      </p>
    </div>
  )
}
