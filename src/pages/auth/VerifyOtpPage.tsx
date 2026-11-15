import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeftIcon } from '@phosphor-icons/react/ArrowLeft'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { OtpInput } from '../../components/ui/OtpInput'
import { ApiError } from '../../lib/api'
import { GuestOnly, useAuth } from '../../lib/auth'
import { roleHome } from '../../lib/roles'
import { StaffAuthLayout } from './StaffAuthLayout'

type OtpState = {
  challengeId?: string
  emailHint?: string
  message?: string
}

const RESEND_COOLDOWN_SEC = 30

export function VerifyOtpPage() {
  return (
    <GuestOnly>
      <Form />
    </GuestOnly>
  )
}

function Form() {
  const { verifyOtp, resendOtp } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const state = (location.state ?? {}) as OtpState
  const challengeId = state.challengeId ?? ''
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(state.message ?? null)
  const [pending, setPending] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const submittingRef = useRef(false)

  const canSubmit = useMemo(
    () => challengeId.length > 0 && /^\d{4}$/.test(code),
    [challengeId, code],
  )

  useEffect(() => {
    if (cooldown <= 0) return
    const id = window.setInterval(() => {
      setCooldown((c) => (c <= 1 ? 0 : c - 1))
    }, 1000)
    return () => window.clearInterval(id)
  }, [cooldown])

  async function submitCode(nextCode: string) {
    if (!challengeId || !/^\d{4}$/.test(nextCode) || submittingRef.current) {
      return
    }
    submittingRef.current = true
    setError(null)
    setPending(true)
    try {
      const user = await verifyOtp({ challengeId, code: nextCode })
      navigate(roleHome(user.role), { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Verification failed')
      setCode('')
    } finally {
      setPending(false)
      submittingRef.current = false
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    await submitCode(code)
  }

  async function onResend() {
    if (!challengeId || cooldown > 0 || pending) return
    setPending(true)
    setError(null)
    try {
      const next = await resendOtp(challengeId)
      setInfo(next.message)
      setCode('')
      setCooldown(RESEND_COOLDOWN_SEC)
      navigate('.', {
        replace: true,
        state: {
          challengeId: next.challengeId,
          emailHint: next.emailHint,
          message: next.message,
        },
      })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not resend code')
    } finally {
      setPending(false)
    }
  }

  return (
    <StaffAuthLayout
      step="verify"
      title="Check your email"
      description={
        challengeId ? (
          <>
            Enter the 4-digit code sent to{' '}
            <span className="font-semibold text-ink">
              {state.emailHint ?? 'your email'}
            </span>
            .
          </>
        ) : (
          <>
            This verification step needs a fresh sign-in. Start again from
            login.
          </>
        )
      }
      footer={
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 font-semibold text-ink-muted transition-colors hover:text-brand"
        >
          <ArrowLeftIcon size={16} weight="bold" aria-hidden="true" />
          Back to sign-in
        </Link>
      }
    >
      {!challengeId ? (
        <Alert variant="warning" title="Session expired">
          <Link to="/login" className="font-semibold text-brand hover:underline">
            Log in again
          </Link>{' '}
          to receive a new code.
        </Alert>
      ) : (
        <form
          className="space-y-5"
          onSubmit={(e) => void onSubmit(e)}
          aria-busy={pending}
        >
          {error ? (
            <Alert variant="danger" title="Couldn’t verify">
              {error}
            </Alert>
          ) : null}
          {info ? (
            <Alert variant="info" title="Check your inbox">
              {info}
            </Alert>
          ) : null}
          <OtpInput
            value={code}
            onChange={setCode}
            onComplete={(value) => void submitCode(value)}
            disabled={pending}
            helperText="Paste or type the code from your email."
          />
          <Button
            type="submit"
            loading={pending}
            disabled={!canSubmit || pending}
            className="w-full"
          >
            {pending ? 'Verifying…' : 'Enter console'}
          </Button>
          <button
            type="button"
            className="w-full text-sm font-semibold text-brand disabled:cursor-not-allowed disabled:opacity-50 hover:underline"
            disabled={pending || cooldown > 0}
            onClick={() => void onResend()}
          >
            {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
          </button>
        </form>
      )}
    </StaffAuthLayout>
  )
}
