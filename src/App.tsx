import React, { useEffect, useState } from 'react'
import { KeyRound, Loader2, Mail, ShieldAlert } from 'lucide-react'
import { db, isSupabaseConfigured } from './supabase'
import { loadAssets } from './media'
import Home from './Home'
import Panel from './Panel'
import Onboarding from './Onboarding'

const ref = new URLSearchParams(location.search).get('ref')
if (ref) localStorage.setItem('ref', ref)

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  )
}

function StageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="ms-stage flex items-center justify-center p-4 sm:p-6">
      <div className="ms-ambient">
        <div className="anim-glow pointer-events-none absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-violet-600/30 blur-[90px]" />
        <div className="anim-glow pointer-events-none absolute -bottom-24 right-[-10%] h-72 w-72 rounded-full bg-amber-500/20 blur-[90px]" />
        <div className="pointer-events-none absolute bottom-1/3 left-[-8%] h-64 w-64 rounded-full bg-fuchsia-600/15 blur-[85px]" />
      </div>
      <div className="relative z-10 w-full">{children}</div>
    </div>
  )
}

function Login() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState('')
  const [wait, setWait] = useState(0)
  const [msg, setMsg] = useState('')
  const isNative = !!(window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()

  useEffect(() => {
    if (!wait) return
    const t = setTimeout(() => setWait(w => w - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  const send = async () => {
    const { error } = await db.auth.signInWithOtp({ email })
    setMsg(error?.message || '')
    if (!error) {
      setSent(true)
      setWait(60)
    }
  }

  const type = async (v: string) => {
    const c = v.replace(/\D/g, '')
    setCode(c)
    if (c.length === 6) {
      const { error } = await db.auth.verifyOtp({ email, token: c, type: 'email' })
      setMsg(error?.message || '')
    }
  }

  return (
    <StageShell>
      <main className="mx-auto w-full max-w-md space-y-6 anim-fade-up">
        <div className="space-y-2 text-center">
          <div className="relative mx-auto w-fit">
            <div className="anim-glow pointer-events-none absolute inset-2 rounded-full bg-[#ffc52e]/25 blur-2xl" />
            <img
              src="/logo.png"
              alt="Masti Star"
              className="anim-float relative mx-auto w-44 drop-shadow-[0_12px_28px_rgba(255,197,46,0.3)] sm:w-52"
            />
          </div>
          <h1 className="ms-gold-text font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            Live Voice, Royal Vibes
          </h1>
          <p className="mx-auto max-w-xs text-sm leading-relaxed text-slate-300/90">
            Join audio rooms, gift your favorite hosts, and rise to the top of the leaderboard.
          </p>
        </div>

        <section className="ms-glass-strong space-y-4 p-6 sm:p-7 anim-scale-in">
          <div className="space-y-1 text-center">
            <h2 className="font-display text-xl font-bold text-white">Welcome to Masti Star</h2>
            <p className="text-xs text-slate-400">Sign in or create your account in seconds</p>
          </div>

          {!isNative && (
            <button
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-3 rounded-xl border border-white/20 bg-white px-4 py-3 font-display text-sm font-bold text-[#140829] shadow-[0_10px_28px_-10px_rgba(255,255,255,0.45)] transition-all duration-150 ease-out hover:bg-slate-100 active:scale-[0.97]"
              onClick={() =>
                db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } })
              }
            >
              <GoogleIcon />
              Continue with Google
            </button>
          )}

          {!isNative && (
            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-white/10" />
              <span className="text-xs font-medium text-slate-400">or use email</span>
              <span className="h-px flex-1 bg-white/10" />
            </div>
          )}

          <div className="space-y-3">
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                className="field pl-10"
                type="email"
                placeholder="Enter your email address"
                value={email}
                onChange={e => setEmail(e.target.value)}
              />
            </div>

            {sent && (
              <div className="relative anim-fade-up">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#ffc52e]" />
                <input
                  className="field pl-10 text-center font-mono text-base font-semibold tracking-[0.45em] tabular-nums"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="000000"
                  value={code}
                  onChange={e => type(e.target.value)}
                />
                <p className="mt-1.5 text-center text-xs text-emerald-300/90">
                  We sent a 6-digit verification code to your email.
                </p>
              </div>
            )}

            <button className="btn" disabled={!email || wait > 0} onClick={send}>
              {wait ? `Resend code in ${wait}s` : sent ? 'Resend verification code' : 'Email me a code'}
            </button>
          </div>

          <p role="alert" className="ms-alert text-center">
            {msg}
          </p>
        </section>

        <p className="text-center text-xs text-slate-400/80">
          Fast, passwordless sign-in · Secure rooms &amp; instant gifting
        </p>
      </main>
    </StageShell>
  )
}

function LoadingView() {
  return (
    <StageShell>
      <div className="mx-auto flex max-w-xs flex-col items-center space-y-5 text-center anim-fade-in">
        <div className="relative">
          <div className="anim-glow pointer-events-none absolute inset-0 rounded-full bg-[#ffc52e]/25 blur-xl" />
          <img src="/logo.png" alt="Masti Star" className="relative w-32" />
        </div>
        <div className="w-full space-y-2.5">
          <div className="ms-skeleton mx-auto h-3 w-40" />
          <div className="ms-skeleton h-12 w-full" />
        </div>
        <p className="flex items-center gap-2 text-xs font-medium text-slate-300">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#ffc52e]" />
          Loading Masti Star…
        </p>
      </div>
    </StageShell>
  )
}

export default function App() {
  const [session, setSession] = useState<any>(undefined)
  const [me, setMe] = useState<any>(undefined)
  const [error, setError] = useState('')

  const [assetsReady, setAssetsReady] = useState(false)

  const load = async () => {
    const { data, error: err } = await db.rpc('my_profile').maybeSingle()
    setError(err?.message || '')
    if (!err) setMe(data)
  }

  useEffect(() => {
    const { data } = db.auth.onAuthStateChange((_, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    setMe(undefined)
    if (session) load()
  }, [session?.user?.id])

  useEffect(() => {
    if (!session) {
      setAssetsReady(false)
      return
    }
    let active = true
    loadAssets()
      .catch(console.warn)
      .finally(() => {
        if (active) setAssetsReady(true)
      })
    return () => {
      active = false
    }
  }, [session?.user?.id])

  if (!isSupabaseConfigured) {
    return (
      <StageShell>
        <main className="ms-glass-strong mx-auto max-w-sm space-y-3 p-6 text-center anim-scale-in">
          <img src="/logo.png" alt="Masti Star" className="mx-auto w-36" />
          <h1 className="font-display text-lg font-bold text-white">Configuration required</h1>
          <p className="text-sm text-slate-300">
            Missing Supabase configuration. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment.
          </p>
        </main>
      </StageShell>
    )
  }
  if (error) {
    return (
      <StageShell>
        <main className="ms-glass-strong mx-auto max-w-sm space-y-3 p-6 text-center anim-scale-in">
          <ShieldAlert className="mx-auto h-10 w-10 text-rose-400" />
          <p className="text-sm text-rose-100">{error}</p>
        </main>
      </StageShell>
    )
  }
  if (session === null) return <Login />
  if (!session || me === undefined || !assetsReady) return <LoadingView />
  if (!me) return <Onboarding done={load} />
  if (me.banned_until && new Date(me.banned_until) > new Date()) {
    return (
      <StageShell>
        <main className="ms-glass-strong mx-auto max-w-sm space-y-3 p-6 text-center anim-scale-in">
          <ShieldAlert className="mx-auto h-10 w-10 text-rose-400" />
          <h1 className="font-display text-xl font-bold text-white">Account Suspended</h1>
          <p className="text-sm text-slate-300">Your account is suspended</p>
        </main>
      </StageShell>
    )
  }
  if (me.role !== 'user') return <Panel me={me} />
  return <Home me={me} done={load} />
}
