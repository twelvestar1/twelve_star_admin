import type { ReactNode } from 'react'
import { APP_CONFIG } from '../../config/app'
import { cn } from '../../lib/cn'

type Step = 'login' | 'verify'

export function StaffAuthLayout({
  step,
  title,
  description,
  children,
  footer,
}: {
  step: Step
  title: string
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      {/* Visual panel — full-bleed photo + dark wash */}
      <aside className="relative isolate hidden overflow-hidden bg-ink lg:flex lg:flex-col lg:justify-between">
        <img
          src="/images/auth-panel.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover animate-[heroFade_900ms_ease-out]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(160deg,rgba(33,20,58,0.88)_0%,rgba(33,20,58,0.72)_42%,rgba(31,122,108,0.55)_100%)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              'url("data:image/svg+xml,%3Csvg width=\'72\' height=\'72\' viewBox=\'0 0 72 72\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%23ffffff\' fill-opacity=\'0.04\'%3E%3Cpath d=\'M36 0h1v72h-1zM0 36h72v1H0z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")',
          }}
        />

        <div className="relative z-10 flex flex-1 flex-col justify-between p-10 xl:p-14">
          <div className="animate-[fadeRise_550ms_ease-out]">
            <div className="flex items-center gap-3">
              <img
                src={APP_CONFIG.logoMarkLight}
                alt=""
                className="h-11 w-11 rounded-xl object-cover ring-1 ring-white/25"
              />
              <div>
                <p className="font-display text-xl font-semibold tracking-tight text-white">
                  {APP_CONFIG.shortName}
                </p>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/70">
                  {APP_CONFIG.tagline}
                </p>
              </div>
            </div>

            <h2 className="mt-16 max-w-md font-display text-4xl font-semibold leading-[1.1] tracking-[-0.03em] text-white xl:text-5xl">
              Run the platform with clarity.
            </h2>
            <p className="mt-4 max-w-sm text-base leading-relaxed text-white/75">
              Users, projects, career content, and coaching leads — one quiet
              console for the {APP_CONFIG.name} team.
            </p>
          </div>

          <p className="relative z-10 text-xs text-white/50">
            © {new Date().getFullYear()} {APP_CONFIG.name}
          </p>
        </div>
      </aside>

      {/* Form side */}
      <div className="relative flex flex-col bg-paper">
        {/* Mobile top band with cropped image */}
        <div className="relative h-36 overflow-hidden bg-ink sm:h-44 lg:hidden">
          <img
            src="/images/auth-panel.jpg"
            alt=""
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(33,20,58,0.55)_0%,rgba(33,20,58,0.85)_100%)]" />
          <div className="relative z-10 flex h-full items-end gap-3 p-5">
            <img
              src={APP_CONFIG.logoMarkLight}
              alt=""
              className="h-10 w-10 rounded-xl object-cover ring-1 ring-white/25"
            />
            <div>
              <p className="font-display text-lg font-semibold text-white">
                {APP_CONFIG.shortName}
              </p>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/70">
                {APP_CONFIG.tagline}
              </p>
            </div>
          </div>
        </div>

        <div className="relative flex flex-1 flex-col justify-center px-4 py-8 sm:px-8 sm:py-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden lg:block"
          >
            <div className="absolute -right-20 top-10 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(31,122,108,0.1),transparent_70%)]" />
            <div className="absolute bottom-0 left-0 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(33,20,58,0.06),transparent_70%)]" />
          </div>

          <div className="relative z-10 mx-auto w-full max-w-md animate-[fadeRise_500ms_ease-out]">
            <div className="rounded-2xl border border-line bg-surface p-6 shadow-[0_18px_40px_rgba(33,20,58,0.06)] sm:p-8">
              <div className="mb-6 hidden items-center gap-3 lg:flex">
                <img
                  src={APP_CONFIG.logoMark}
                  alt=""
                  className="h-10 w-10 rounded-xl object-cover ring-1 ring-line"
                />
                <div>
                  <p className="font-display text-base font-semibold text-ink">
                    {APP_CONFIG.consoleName}
                  </p>
                  <p className="text-xs text-ink-muted">Secure staff access</p>
                </div>
              </div>

              <ol
                aria-label="Sign-in steps"
                className="flex items-center gap-2 text-xs font-semibold"
              >
                <StepPill active={step === 'login'} done={step === 'verify'}>
                  1 · Sign in
                </StepPill>
                <span aria-hidden="true" className="h-px flex-1 bg-line" />
                <StepPill active={step === 'verify'}>2 · Verify</StepPill>
              </ol>

              <h1 className="mt-6 font-display text-[1.75rem] font-semibold tracking-[-0.03em] text-ink sm:text-3xl">
                {title}
              </h1>
              {description ? (
                <div className="mt-2 text-sm leading-relaxed text-ink-muted sm:text-base">
                  {description}
                </div>
              ) : null}

              <div className="mt-6 sm:mt-7">{children}</div>

              {footer ? (
                <div className="mt-6 border-t border-line pt-5 text-sm text-ink-muted">
                  {footer}
                </div>
              ) : null}
            </div>

            <p className="mt-6 text-center text-xs text-ink-subtle lg:hidden">
              © {new Date().getFullYear()} {APP_CONFIG.name}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

function StepPill({
  active,
  done,
  children,
}: {
  active?: boolean
  done?: boolean
  children: ReactNode
}) {
  return (
    <li
      className={cn(
        'rounded-md px-2.5 py-1 transition-colors',
        active && 'bg-ink text-white',
        done && !active && 'bg-teal-subtle text-teal',
        !active && !done && 'bg-paper text-ink-subtle',
      )}
    >
      {children}
    </li>
  )
}
