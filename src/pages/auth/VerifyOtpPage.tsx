import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { OtpInput } from '../../components/ui/OtpInput'
import { APP_CONFIG } from '../../config/app'
import { ApiError } from '../../lib/api'
import { GuestOnly, useAuth } from '../../lib/auth'
import { roleHome } from '../../lib/roles'

type OtpState = {
  challengeId?: string
  emailHint?: string
  message?: string
}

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
  const submittingRef = useRef(false)

  const canSubmit = useMemo(
    () => challengeId.length > 0 && /^\d{4}$/.test(code),
    [challengeId, code],
  )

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
    if (!challengeId) return
    setPending(true)
    setError(null)
    try {
      const next = await resendOtp(challengeId)
      setInfo(next.message)
      setCode('')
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
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <img
        src={APP_CONFIG.logoMark}
        alt=""
        className="h-12 w-12 rounded-xl object-cover"
      />
      <h1 className="mt-4 font-display text-3xl font-semibold text-ink">
        Enter verification code
      </h1>
      <p className="mt-2 text-ink-muted">
        Sent to {state.emailHint ?? 'your email'}.
      </p>
      {!challengeId ? (
        <Alert variant="warning" title="Challenge missing" className="mt-6">
          <Link to="/login" className="font-semibold text-brand hover:underline">
            Log in again
          </Link>
        </Alert>
      ) : (
        <form className="mt-8 space-y-5" onSubmit={(e) => void onSubmit(e)}>
          {error ? (
            <Alert variant="danger" title="Failed">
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
            disabled={!canSubmit}
            className="w-full"
          >
            {pending ? 'Verifying…' : 'Verify'}
          </Button>
          <button
            type="button"
            className="w-full text-sm font-semibold text-brand hover:underline"
            disabled={pending}
            onClick={() => void onResend()}
          >
            Resend code
          </button>
        </form>
      )}
    </div>
  )
}
