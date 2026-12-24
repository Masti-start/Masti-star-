import React, { useEffect, useState } from 'react'
import { CheckCircle2, Mic, MicOff, RefreshCw, ShieldAlert } from 'lucide-react'

export default function MicPermissionPanel({ dark = false, onGranted }) {
  const [state, setState] = useState('checking') // 'checking' | 'prompt' | 'granted' | 'denied' | 'unsupported'
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')

  const checkStatus = async () => {
    setNote('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setState('unsupported')
      return
    }
    try {
      if (navigator.permissions?.query) {
        const res = await navigator.permissions.query({ name: 'microphone' })
        setState(res.state)
        res.onchange = () => setState(res.state)
        return
      }
    } catch {
      // Safari / older Android WebViews throw on permissions.query('microphone')
    }
    setState('prompt')
  }

  useEffect(() => {
    checkStatus()
  }, [])

  const requestMic = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setState('unsupported')
      return
    }
    setBusy(true)
    setNote('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.getTracks().forEach(t => t.stop())
      setState('granted')
      setNote('Microphone is ON and ready to speak!')
      onGranted?.()
    } catch (e) {
      const name = e?.name || ''
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setState('denied')
        setNote('Permission is blocked in browser settings. Follow the steps below to allow it.')
      } else if (name === 'NotFoundError') {
        setState('unsupported')
        setNote('No microphone detected on this device.')
      } else {
        setState('prompt')
        setNote(e?.message || 'Could not turn on microphone. Try again.')
      }
    } finally {
      setBusy(false)
    }
  }

  const cardClass = dark
    ? 'rounded-2xl border border-white/15 bg-white/8 p-3.5 text-white space-y-2.5'
    : 'rounded-2xl border border-[#efe5fa] bg-[#faf7ff] p-3.5 text-[#2b1f3d] space-y-2.5'

  const mutedText = dark ? 'text-white/70' : 'text-[#6e6082]'

  const badge =
    state === 'granted' ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-500">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Allowed
      </span>
    ) : state === 'denied' ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-bold text-rose-500">
        <ShieldAlert className="h-3.5 w-3.5" />
        Blocked
      </span>
    ) : state === 'unsupported' ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-500">
        <MicOff className="h-3.5 w-3.5" />
        Unavailable
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-500">
        <Mic className="h-3.5 w-3.5" />
        Off
      </span>
    )

  return (
    <div className={cardClass}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              state === 'granted'
                ? 'bg-emerald-500/20 text-emerald-400'
                : state === 'denied'
                  ? 'bg-rose-500/20 text-rose-400'
                  : 'bg-[#ec4899]/15 text-[#ec4899]'
            }`}
          >
            {state === 'denied' ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </div>
          <div>
            <p className="font-display text-sm font-bold leading-tight">Microphone Access</p>
            <p className={`text-[11px] ${mutedText}`}>Turn on mic to talk in voice rooms</p>
          </div>
        </div>
        {badge}
      </div>

      {state === 'denied' && (
        <div
          className={`rounded-xl p-2.5 text-[11px] leading-relaxed ${
            dark
              ? 'border border-rose-400/30 bg-rose-500/15 text-rose-100'
              : 'border border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          <p className="font-bold">How to turn Microphone back ON:</p>
          <p className="mt-0.5">
            1. Tap the <strong>Lock / Settings icon</strong> next to the website address bar.
            <br />
            2. Open <strong>Permissions → Microphone → Allow</strong>.
            <br />
            3. Tap <strong>Check Again</strong> or reload the page.
          </p>
        </div>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={busy || state === 'unsupported'}
          onClick={requestMic}
          className="btn-mint-sm flex-1 min-h-[38px]"
        >
          <Mic className="h-3.5 w-3.5" />
          {busy
            ? 'Checking…'
            : state === 'granted'
              ? 'Test / Re-enable Mic'
              : 'Turn On Microphone'}
        </button>
        <button
          type="button"
          onClick={checkStatus}
          className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1 rounded-full border px-3 text-xs font-bold transition-colors ${
            dark
              ? 'border-white/20 bg-white/10 text-white hover:bg-white/20'
              : 'border-[#e5d6f5] bg-white text-[#3f2c5c] hover:bg-[#f4ecfc]'
          }`}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Check
        </button>
      </div>

      {note && (
        <p
          className={`text-[11px] font-semibold ${
            state === 'granted' ? 'text-emerald-500' : 'text-rose-400'
          }`}
        >
          {note}
        </p>
      )}
    </div>
  )
}
