import React, { useEffect, useState } from 'react'
import { KeyRound, Loader2, LogOut, Mail, ShieldAlert } from 'lucide-react'
import { db, isSupabaseConfigured } from './supabase'
import { loadAssets } from './media'
import { GAME_ASSETS } from './gameAssets'
import { emitCoinAnim } from './CoinFX'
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
      <div className="pointer-events-none fixed inset-0 z-0">
        <img
          src={GAME_ASSETS.pastelCloudBg}
          alt=""
          className="h-full w-full object-cover"
        />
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
      <main className="mx-auto w-full max-w-sm space-y-5 anim-fade-up">
        <div className="space-y-2 text-center">
          <img
            src="/logo.png"
            alt="Masti Star"
            className="mx-auto w-28 rounded-3xl border-4 border-white shadow-[0_14px_30px_-10px_rgba(236,72,153,0.45)] anim-float"
          />
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#2b1f3d]">
            Masti Star
          </h1>
          <p className="text-sm font-semibold text-[#6e6082]">
            Voice Party · Gifts · Games World
          </p>
        </div>

        <section className="ms-glass-strong space-y-4 p-6">
          <div className="space-y-1 text-center">
            <h2 className="font-display text-lg font-bold text-[#2b1f3d]">Enter the Party</h2>
            <p className="text-xs text-[#6e6082]">
              Quick sign-in with Google or email code
            </p>
          </div>

          {!isNative && (
            <button
              className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border-2 border-[#efe5fa] bg-white px-4 py-2.5 text-sm font-bold text-[#2b1f3d] shadow-sm transition-all hover:border-[#f9a8d4] active:scale-[0.98]"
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
              <span className="h-px flex-1 bg-[#efe5fa]" />
              <span className="text-xs font-bold text-[#9c8cb3]">OR</span>
              <span className="h-px flex-1 bg-[#efe5fa]" />
            </div>
          )}

          <div className="space-y-3">
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#ec4899]" />
              <input
                className="field rounded-full pl-10"
                type="email"
                placeholder="Email address"
                value={email}
                onChange={e => setEmail(e.target.value)}
              />
            </div>

            {sent && (
              <div className="relative anim-fade-up">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#ec4899]" />
                <input
                  className="field rounded-full pl-10 text-center font-mono text-base font-semibold tracking-[0.45em] tabular-nums"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="000000"
                  value={code}
                  onChange={e => type(e.target.value)}
                />
                <p className="mt-1.5 text-center text-xs font-semibold text-[#ec4899]">
                  Enter the 6-digit code sent to your email.
                </p>
              </div>
            )}

            <button className="btn" disabled={!email || wait > 0} onClick={send}>
              {wait ? `Resend code in ${wait}s` : sent ? 'Resend code' : 'Send login code'}
            </button>
          </div>

          <p role="alert" className="ms-alert text-center">
            {msg}
          </p>
        </section>
      </main>
    </StageShell>
  )
}

function LoadingView() {
  return (
    <StageShell>
      <div className="mx-auto flex max-w-xs flex-col items-center space-y-4 text-center anim-fade-in">
        <img
          src="/logo.png"
          alt="Masti Star"
          className="w-24 rounded-3xl border-4 border-white shadow-lg anim-float"
        />
        <p className="flex items-center gap-2 font-display text-sm font-bold text-[#2b1f3d]">
          <Loader2 className="h-4 w-4 animate-spin text-[#ec4899]" />
          Entering Masti Star…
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

  // Live wallet & custom UID sync: refresh whenever a transaction lands or app regains focus
  useEffect(() => {
    const userId = session?.user?.id
    if (!userId) return

    const txCh = db
      .channel(`live-wallet-${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'transactions', filter: `user_id=eq.${userId}` },
        payload => {
          const tx = payload?.new as { amount?: number | string; reason?: string } | undefined
          load()
          const delta = Number(tx?.amount || 0)
          if (delta !== 0 && (tx?.reason === 'from staff' || tx?.reason === 'admin deduct')) {
            emitCoinAnim({
              delta,
              label: delta > 0 ? 'Coins from Admin!' : 'Deducted by Admin',
            })
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        () => {
          load()
        }
      )
      .subscribe()

    const onFocus = () => load()
    const onVis = () => {
      if (document.visibilityState === 'visible') load()
    }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVis)

    return () => {
      db.removeChannel(txCh)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVis)
    }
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
          <img src="/logo.png" alt="Masti Star" className="mx-auto w-28 rounded-2xl" />
          <h1 className="font-display text-lg font-bold text-[#2b1f3d]">Configuration required</h1>
          <p className="text-sm text-[#6e6082]">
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
          <ShieldAlert className="mx-auto h-10 w-10 text-rose-500" />
          <p className="text-sm font-semibold text-rose-600">{error}</p>
          {session && (
            <button className="btn-danger w-full" onClick={() => db.auth.signOut()}>
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          )}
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
          <ShieldAlert className="mx-auto h-10 w-10 text-rose-500" />
          <h1 className="font-display text-xl font-bold text-[#2b1f3d]">Account Suspended</h1>
          <p className="text-sm text-[#6e6082]">Your account is suspended</p>
          <button className="btn-danger w-full" onClick={() => db.auth.signOut()}>
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </main>
      </StageShell>
    )
  }
  if (me.role !== 'user') return <Panel me={me} />
  return <Home me={me} done={load} />
}
