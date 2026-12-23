import React, { useState, useEffect } from 'react'
import { db } from './supabase'
import Room from './Room'

export default function Rooms({ me, jump }) {
  const [q, setQ] = useState('')
  const [found, setFound] = useState()
  const [pass, setPass] = useState('')
  const [name, setName] = useState('')
  const [newPass, setNewPass] = useState('')
  const [open, setOpen] = useState()
  const [msg, setMsg] = useState('')
  const [invites, setInvites] = useState(true)

  useEffect(() => {
    if (jump) {
      setOpen(undefined)
      setQ(String(jump.id))
      search(jump.id)
    }
  }, [jump])

  const search = async (rid = q) => {
    const { data, error } = await db
      .from('rooms')
      .select('*, host:profiles!rooms_owner_fkey(name,avatar_url)')
      .eq('id', rid)
      .maybeSingle()
    if (error) return setMsg(error.message)
    setFound(data)
    setMsg(data ? '' : 'No room with that ID')
  }

  const enter = async (id, seat) => {
    const { error } = await db.rpc('join_room', { p_room: id, p_pass: pass })
    if (error) return setMsg(error.message)
    setOpen({ id, seat })
  }

  const create = async () => {
    const { data, error } = await db.rpc('create_room', { p_name: name.trim(), p_pass: newPass })
    if (error) return setMsg(error.message)
    await db.rpc('set_member_invite', { p_room: data, p_on: invites })
    setPass(newPass)
    const r = await db.rpc('join_room', { p_room: data, p_pass: newPass })
    r.error ? setMsg(r.error.message) : setOpen({ id: data, seat: true })
  }

  if (open) return <Room me={me} {...open} exit={() => setOpen(undefined)} />

  return (
    <section className="space-y-3">
      <input
        className="field"
        inputMode="numeric"
        placeholder="Room ID (5 to 7 digits)"
        value={q}
        onChange={e => setQ(e.target.value.replace(/\D/g, '').slice(0, 7))}
      />
      <button className="btn" disabled={q.length < 5} onClick={() => search()}>
        Search room
      </button>
      {found && (
        <div className="space-y-2 rounded-2xl bg-white/10 p-4">
          <img
            src={found.host?.avatar_url || '/logo.png'}
            alt=""
            className="h-16 w-16 rounded-full object-cover ring-4 ring-[#ffc52e]"
          />
          <p>
            {found.name}, hosted by {found.host?.name || 'Host'}
          </p>
          {found.is_private && (
            <input
              className="field"
              type="password"
              placeholder="Room password"
              value={pass}
              onChange={e => setPass(e.target.value)}
            />
          )}
          <button className="btn" onClick={() => enter(found.id, true)}>
            Join
          </button>
          <button className="btn" onClick={() => enter(found.id, false)}>
            Inspect
          </button>
        </div>
      )}
      <h2 className="pt-4 text-xl font-bold">Create a room</h2>
      <input
        className="field"
        placeholder="Room name"
        maxLength={30}
        value={name}
        onChange={e => setName(e.target.value)}
      />
      <input
        className="field"
        type="password"
        placeholder="Password (leave empty for public)"
        value={newPass}
        onChange={e => setNewPass(e.target.value)}
      />
      <label className="block">
        Member invite access{' '}
        <select
          className="field"
          value={invites ? 'yes' : 'no'}
          onChange={e => setInvites(e.target.value === 'yes')}
        >
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </select>
      </label>
      <button className="btn" disabled={!name.trim()} onClick={create}>
        Create room
      </button>
      <p role="alert">{msg}</p>
    </section>
  )
}
