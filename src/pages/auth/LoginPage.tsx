import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { APP_CONFIG } from '../../config/app'
import { ApiError } from '../../lib/api'
import { GuestOnly, isOtpLoginResult, useAuth } from '../../lib/auth'
import { roleHome } from '../../lib/roles'
import { StaffAuthLayout } from './StaffAuthLayout'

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
  const [identifier, setIdentifier] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [pending, setPending] = useState(false)

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setFieldErrors({})
    setPending(true)
    const fd = new FormData(e.currentTarget)
    const nextIdentifier = String(fd.get('identifier') ?? '').trim()
    setIdentifier(nextIdentifier)
    try {
      const result = await login({
        usernameOrEmail: nextIdentifier,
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
      if (err instanceof ApiError) {
        setError(err.message)
        if (err.hasFieldErrors) setFieldErrors(err.fields)
      } else {
        setError('Could not sign in. Check your details.')
      }
    } finally {
      setPending(false)
    }
  }

  return (
    <StaffAuthLayout
      step="login"
      title="Staff sign-in"
      description={
        <>
          Access the {APP_CONFIG.consoleName} console. Students, parents, and
          companies use the{' '}
          <a
            href={APP_CONFIG.mainAppUrl}
            className="font-semibold text-brand hover:underline"
          >
            main app
          </a>
          .
        </>
      }
      footer={
        <p>
          First sign-in may ask for a 4-digit email code before you enter the
          console.
        </p>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => void onSubmit(e)}
        aria-busy={pending}
      >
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
          disabled={pending}
          defaultValue={identifier}
          error={fieldErrors.identifier ?? fieldErrors.usernameOrEmail}
          autoFocus
        />
        <Input
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          disabled={pending}
          error={fieldErrors.password}
        />
        <Button
          type="submit"
          loading={pending}
          disabled={pending}
          className="w-full"
        >
          {pending ? 'Signing in…' : 'Continue'}
        </Button>
      </form>
    </StaffAuthLayout>
  )
}
