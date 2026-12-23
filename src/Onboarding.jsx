import React, { useState } from 'react'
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
    <form onSubmit={save} className="mx-auto max-w-sm space-y-3 p-6">
      <h1 className="text-2xl font-bold">Set up your profile</h1>
      <label className="block">
        Photo (optional)
        <input
          type="file"
          accept="image/*"
          className="field"
          onChange={e => setPhoto(e.target.files?.[0])}
        />
      </label>
      <input {...bind('name')} placeholder="Name" required maxLength={30} />
      <select {...bind('gender')} aria-label="Gender">
        <option value="male">Male</option>
        <option value="female">Female</option>
        <option value="none">None</option>
      </select>
      <label className="block">
        Date of birth
        <input {...bind('dob')} type="date" required />
      </label>
      <textarea {...bind('bio')} placeholder="Bio" maxLength={150} />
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
      <select {...bind('state')} aria-label="State">
        <option value="">Select state</option>
        {State.getStatesOfCountry(f.country).map(s => (
          <option key={s.isoCode}>{s.name}</option>
        ))}
      </select>
      <label className="block">
        <input
          type="checkbox"
          checked={f.private}
          onChange={e => set({ ...f, private: e.target.checked })}
        />{' '}
        Private account
      </label>
      {localStorage.getItem('ref') ? (
        <p>Applied: {f.ref}</p>
      ) : (
        <input {...bind('ref')} placeholder="Referral code (optional)" />
      )}
      <button className="btn" disabled={busy}>
        Save profile
      </button>
      <p role="alert">{msg}</p>
    </form>
  )
}
