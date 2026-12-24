import React, { useMemo, useState } from 'react'
import { Camera, Gift, Loader2, Lock, UserRound } from 'lucide-react'
import { Country, State } from 'country-state-city'
import { db } from './supabase'
import { GAME_ASSETS } from './gameAssets'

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
      <div className="pointer-events-none fixed inset-0 z-0">
        <img src={GAME_ASSETS.pastelCloudBg} alt="" className="h-full w-full object-cover" />
      </div>
      <form
        onSubmit={save}
        className="ms-glass-strong relative z-10 mx-auto w-full max-w-md space-y-5 p-6 anim-fade-up"
      >
        <div className="space-y-1 text-center">
          <h1 className="font-display text-2xl font-bold text-[#2b1f3d]">Create your avatar</h1>
          <p className="text-xs font-medium text-[#6e6082]">
            Personalize your profile before joining voice parties
          </p>
        </div>

        <label className="group mx-auto flex w-fit cursor-pointer flex-col items-center gap-2">
          <span className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-4 border-[#fce7f3] bg-[#faf5ff] shadow">
            {previewUrl ? (
              <img src={previewUrl} alt="Avatar preview" className="h-full w-full object-cover" />
            ) : (
              <UserRound className="h-10 w-10 text-[#9c8cb3]" />
            )}
            <span className="absolute bottom-1 right-1 flex h-8 w-8 items-center justify-center rounded-full bg-[#ec4899] text-white shadow">
              <Camera className="h-3.5 w-3.5" />
            </span>
          </span>
          <span className="text-xs font-bold text-[#ec4899]">Add photo (optional)</span>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={e => setPhoto(e.target.files?.[0])}
          />
        </label>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#6e6082]">Display name</label>
            <input {...bind('name')} placeholder="Your name" required maxLength={30} />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#6e6082]">Gender</label>
              <select {...bind('gender')} aria-label="Gender">
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="none">Prefer not to say</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#6e6082]">Date of birth</label>
              <input {...bind('dob')} type="date" required />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#6e6082]">Bio</label>
            <textarea {...bind('bio')} placeholder="Tell people a little about yourself" maxLength={150} />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#6e6082]">Country</label>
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
              <label className="text-xs font-bold text-[#6e6082]">State</label>
              <select {...bind('state')} aria-label="State">
                <option value="">Select state</option>
                {State.getStatesOfCountry(f.country).map(s => (
                  <option key={s.isoCode}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-[#e6d8f7] bg-[#faf5ff] px-4 py-3 text-sm text-[#2b1f3d]">
            <span className="flex items-center gap-2.5 font-semibold">
              <Lock className="h-4 w-4 text-[#ec4899]" />
              Private account
            </span>
            <input
              type="checkbox"
              checked={f.private}
              onChange={e => set({ ...f, private: e.target.checked })}
              className="h-4 w-4 accent-[#ec4899]"
            />
          </label>

          {localStorage.getItem('ref') ? (
            <div className="flex items-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-900">
              <Gift className="h-4 w-4 shrink-0 text-amber-600" />
              <span>Referral applied: {f.ref} (+3M bonus coins!)</span>
            </div>
          ) : (
            <div className="space-y-1">
              <label className="text-xs font-bold text-[#6e6082]">
                Referral Code (Optional · Get 3M Bonus Coins!)
              </label>
              <input {...bind('ref')} placeholder="Enter friend's 6-digit invite code" />
            </div>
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
