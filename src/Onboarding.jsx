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
      <form
        onSubmit={save}
        className="ms-glass relative z-10 mx-auto w-full max-w-md space-y-5 p-6 anim-fade-up"
      >
        <div className="space-y-1 text-center">
          <h1 className="text-2xl font-bold text-black dark:text-white">Set up your profile</h1>
          <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">
            Personalize your account before joining rooms
          </p>
        </div>

        <label className="group mx-auto flex w-fit cursor-pointer flex-col items-center gap-2">
          <span className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-[#dbdbdb] bg-[#efefef] dark:border-[#262626] dark:bg-[#1a1a1a]">
            {previewUrl ? (
              <img src={previewUrl} alt="Avatar preview" className="h-full w-full object-cover" />
            ) : (
              <UserRound className="h-10 w-10 text-[#737373] dark:text-[#a8a8a8]" />
            )}
            <span className="absolute bottom-1 right-1 flex h-8 w-8 items-center justify-center rounded-full bg-[#0095f6] text-white shadow">
              <Camera className="h-3.5 w-3.5" />
            </span>
          </span>
          <span className="text-xs font-semibold text-[#0095f6]">Add photo (optional)</span>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={e => setPhoto(e.target.files?.[0])}
          />
        </label>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#737373] dark:text-[#a8a8a8]">Display name</label>
            <input {...bind('name')} placeholder="Your name" required maxLength={30} />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#737373] dark:text-[#a8a8a8]">Gender</label>
              <select {...bind('gender')} aria-label="Gender">
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="none">Prefer not to say</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#737373] dark:text-[#a8a8a8]">Date of birth</label>
              <input {...bind('dob')} type="date" required />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#737373] dark:text-[#a8a8a8]">Bio</label>
            <textarea {...bind('bio')} placeholder="Tell people a little about yourself" maxLength={150} />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#737373] dark:text-[#a8a8a8]">Country</label>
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
              <label className="text-xs font-medium text-[#737373] dark:text-[#a8a8a8]">State</label>
              <select {...bind('state')} aria-label="State">
                <option value="">Select state</option>
                {State.getStatesOfCountry(f.country).map(s => (
                  <option key={s.isoCode}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#dbdbdb] bg-[#fafafa] px-4 py-3 text-sm text-black dark:border-[#262626] dark:bg-[#1a1a1a] dark:text-white">
            <span className="flex items-center gap-2.5 font-medium">
              <Lock className="h-4 w-4 text-[#0095f6]" />
              Private account
            </span>
            <input
              type="checkbox"
              checked={f.private}
              onChange={e => set({ ...f, private: e.target.checked })}
              className="h-4 w-4 accent-[#0095f6]"
            />
          </label>

          {localStorage.getItem('ref') ? (
            <div className="flex items-center gap-2 rounded-xl border border-[#0095f6]/30 bg-[#0095f6]/10 px-4 py-3 text-sm font-medium text-black dark:text-white">
              <Gift className="h-4 w-4 shrink-0 text-[#0095f6]" />
              <span>Referral applied: {f.ref}</span>
            </div>
          ) : (
            <input {...bind('ref')} placeholder="Referral code (optional)" />
          )}
        </div>

        <button className="btn" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          Save Profile &amp; Enter
        </button>

        <p role="alert" className="ms-alert text-center">
          {msg}
        </p>
      </form>
    </div>
  )
}
