import React, { useMemo, useState } from 'react'
import { Camera, Gift, Loader2, Lock, UserRound } from 'lucide-react'
import { Country, State } from 'country-state-city'
import { db } from './supabase'

export default function Onboarding({ done }) {
  const [f, set] = useState({
    name: '',
    gender: 'none',
    dob: '',
    bio: '',
    country: 'IN',
    state: '',
    private: false,
    ref: localStorage.getItem('ref') || '',
  })
  const [photo, setPhoto] = useState()
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const previewUrl = useMemo(() => (photo ? URL.createObjectURL(photo) : ''), [photo])

  const bind = k => ({
    className: 'field',
    value: f[k],
    onChange: e => set({ ...f, [k]: e.target.value }),
  })

  const save = async e => {
    e.preventDefault()
    setBusy(true)
    setMsg('')
    let avatar = null
    if (photo) {
      const {
        data: { user },
      } = await db.auth.getUser()
      if (!user) {
        setMsg('Please sign in again')
        return setBusy(false)
      }
      const path = `avatars/${user.id}/${Date.now()}`
      const { error } = await db.storage.from('app-assets').upload(path, photo)
      if (error) {
        setMsg(error.message)
        return setBusy(false)
      }
      avatar = db.storage.from('app-assets').getPublicUrl(path).data.publicUrl
    }
    const { error } = await db.rpc('complete_onboarding', { p: { ...f, avatar } })
    setBusy(false)
    if (error) setMsg(error.message)
    else {
      localStorage.removeItem('ref')
      done()
    }
  }

  return (
    <div className="ms-stage flex items-center justify-center p-4 py-8 sm:p-6">
      <div className="ms-ambient">
        <div className="anim-glow pointer-events-none absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-violet-600/30 blur-[90px]" />
        <div className="pointer-events-none absolute bottom-0 right-0 h-72 w-72 rounded-full bg-amber-500/15 blur-[90px]" />
      </div>

      <form
        onSubmit={save}
        className="ms-glass-strong relative z-10 mx-auto w-full max-w-md space-y-5 p-6 sm:p-7 anim-fade-up"
      >
        <div className="space-y-1 text-center">
          <h1 className="ms-gold-text font-display text-2xl font-extrabold sm:text-3xl">
            Set up your profile
          </h1>
          <p className="text-xs text-slate-300/85">
            Personalize your identity before entering the stage
          </p>
        </div>

        <label className="group mx-auto flex w-fit cursor-pointer flex-col items-center gap-2">
          <span className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-[#ffc52e]/50 bg-white/[0.06] shadow-[0_10px_28px_-10px_rgba(255,197,46,0.45)] transition-transform duration-150 group-hover:scale-105 group-active:scale-95">
            {previewUrl ? (
              <img src={previewUrl} alt="Avatar preview" className="h-full w-full object-cover" />
            ) : (
              <UserRound className="h-10 w-10 text-slate-300/70" />
            )}
            <span className="absolute bottom-1 right-1 flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#ffd452] to-[#f59e0b] text-[#1f0738] shadow-md">
              <Camera className="h-3.5 w-3.5" />
            </span>
          </span>
          <span className="text-xs font-medium text-amber-200/90">Add photo (optional)</span>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={e => setPhoto(e.target.files?.[0])}
          />
        </label>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">Display name</label>
            <input {...bind('name')} placeholder="Your name" required maxLength={30} />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Gender</label>
              <select {...bind('gender')} aria-label="Gender">
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="none">Prefer not to say</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Date of birth</label>
              <input {...bind('dob')} type="date" required />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">Bio</label>
            <textarea {...bind('bio')} placeholder="Tell people a little about yourself" maxLength={150} />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Country</label>
              <select
                {...bind('country')}
                aria-label="Country"
                onChange={e => set({ ...f, country: e.target.value, state: '' })}
              >
                {Country.getAllCountries().map(c => (
                  <option key={c.isoCode} value={c.isoCode}>
                    {c.flag} {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">State</label>
              <select {...bind('state')} aria-label="State">
                <option value="">Select state</option>
                {State.getStatesOfCountry(f.country).map(s => (
                  <option key={s.isoCode}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 py-3 text-sm text-slate-100 transition-colors hover:bg-white/[0.08]">
            <span className="flex items-center gap-2.5 font-medium">
              <Lock className="h-4 w-4 text-[#ffc52e]" />
              Private account
            </span>
            <input
              type="checkbox"
              checked={f.private}
              onChange={e => set({ ...f, private: e.target.checked })}
              className="h-4 w-4 accent-[#ffc52e]"
            />
          </label>

          {localStorage.getItem('ref') ? (
            <div className="flex items-center gap-2 rounded-xl border border-[#ffc52e]/30 bg-[#ffc52e]/10 px-4 py-3 text-sm font-medium text-amber-200">
              <Gift className="h-4 w-4 shrink-0 text-[#ffc52e]" />
              <span>Referral applied: {f.ref}</span>
            </div>
          ) : (
            <input {...bind('ref')} placeholder="Referral code (optional)" />
          )}
        </div>

        <button className="btn" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          Save profile &amp; enter
        </button>

        <p role="alert" className="ms-alert text-center">
          {msg}
        </p>
      </form>
    </div>
  )
}
