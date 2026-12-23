import React, { useEffect, useState } from 'react'
import { db, isSupabaseConfigured } from './supabase'
import { loadAssets } from './media'
import Home from './Home'
import Panel from './Panel'
import Onboarding from './Onboarding'

const ref = new URLSearchParams(location.search).get('ref')
if (ref) localStorage.setItem('ref', ref)

function Login() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState('')
  const [wait, setWait] = useState(0)
  const [msg, setMsg] = useState('')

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
    <main className="mx-auto max-w-sm space-y-3 p-6 text-center">
      <img src="/logo.png" alt="Masti Star" className="mx-auto w-56" />
      {!(window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.() && (
        <button
          className="btn"
          onClick={() =>
            db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } })
          }
        >
          Sign in with Google
        </button>
      )}
      <input
        className="field"
        type="email"
        placeholder="Email address"
        value={email}
        onChange={e => setEmail(e.target.value)}
      />
      {sent && (
        <input
          className="field"
          inputMode="numeric"
          maxLength={6}
          placeholder="6-digit code"
          value={code}
          onChange={e => type(e.target.value)}
        />
      )}
      <button className="btn" disabled={!email || wait > 0} onClick={send}>
        {wait ? `Resend code in ${wait}s` : sent ? 'Resend code' : 'Email me a code'}
      </button>
      <p role="alert">{msg}</p>
    </main>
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
      <main className="mx-auto max-w-sm space-y-2 p-6 text-center">
        <img src="/logo.png" alt="Masti Star" className="mx-auto w-40" />
        <p>Missing Supabase configuration. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment.</p>
      </main>
    )
  }
  if (error) return <p className="p-6">{error}</p>
  if (session === null) return <Login />
  if (!session || me === undefined || !assetsReady) return <p className="p-6">Loading…</p>
  if (!me) return <Onboarding done={load} />
  if (me.banned_until && new Date(me.banned_until) > new Date()) {
    return <p className="p-6">Your account is suspended</p>
  }
  if (me.role !== 'user') return <Panel me={me} />
  return <Home me={me} done={load} />
}
