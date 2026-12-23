import React, { useState, useEffect } from 'react'
import { Eye, Hash, KeyRound, Lock, Mic, Plus, Search, Users } from 'lucide-react'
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
    <section className="space-y-4 anim-fade-up">
      {/* Find a Room Card */}
      <div className="ms-glass space-y-3 p-4 sm:p-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#ffc52e]/15 text-[#ffd452]">
            <Search className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-white">Find a room</h2>
            <p className="text-xs text-slate-400">Enter a 5 to 7 digit room ID</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Hash className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
            <input
              className="field pl-10 font-mono tracking-wider tabular-nums"
              inputMode="numeric"
              placeholder="Room ID"
              value={q}
              onChange={e => setQ(e.target.value.replace(/\D/g, '').slice(0, 7))}
            />
          </div>
          <button
            className="btn w-auto shrink-0 whitespace-nowrap px-5"
            disabled={q.length < 5}
            onClick={() => search()}
          >
            <Search className="h-4 w-4" />
            Search
          </button>
        </div>
      </div>

      {/* Found Room Spotlight Card */}
      {found && (
        <div className="ms-gold-card space-y-4 p-5 anim-scale-in">
          <div className="flex items-center gap-4">
            <img
              src={found.host?.avatar_url || '/logo.png'}
              alt=""
              className="h-16 w-16 shrink-0 rounded-full object-cover ring-2 ring-[#ffc52e]"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h3 className="truncate font-display text-lg font-bold text-white">{found.name}</h3>
                {found.is_private && <Lock className="h-4 w-4 shrink-0 text-[#ffd452]" />}
              </div>
              <p className="truncate text-xs text-amber-100/80">
                Hosted by {found.host?.name || 'Host'} · ID {found.id} · Lv {found.level}
              </p>
            </div>
          </div>
          {found.is_private && (
            <input
              className="field"
              type="password"
              placeholder="Room password"
              value={pass}
              onChange={e => setPass(e.target.value)}
            />
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <button className="btn" onClick={() => enter(found.id, true)}>
              <Mic className="h-4 w-4" />
              Join
            </button>
            <button className="btn-ghost" onClick={() => enter(found.id, false)}>
              <Eye className="h-4 w-4" />
              Inspect
            </button>
          </div>
        </div>
      )}

      {/* Create Room Card */}
      <div className="ms-glass space-y-3 p-4 sm:p-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/20 text-violet-300">
            <Plus className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-white">Create a room</h2>
            <p className="text-xs text-slate-400">Open a public or private voice stage</p>
          </div>
        </div>
        <input
          className="field"
          placeholder="Room name"
          maxLength={30}
          value={name}
          onChange={e => setName(e.target.value)}
        />
        <div className="relative">
          <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
          <input
            className="field pl-10"
            type="password"
            placeholder="Password (leave empty for public)"
            value={newPass}
            onChange={e => setNewPass(e.target.value)}
          />
        </div>
        <label className="block space-y-1.5">
          <span className="flex items-center gap-1.5 text-xs font-medium text-white/70">
            <Users className="h-3.5 w-3.5 text-amber-300" />
            Member invite access
          </span>
          <select
            className="field"
            value={invites ? 'yes' : 'no'}
            onChange={e => setInvites(e.target.value === 'yes')}
          >
            <option value="yes">Yes — members can invite friends</option>
            <option value="no">No — host only</option>
          </select>
        </label>
        <button className="btn" disabled={!name.trim()} onClick={create}>
          <Mic className="h-4 w-4" />
          Create room
        </button>
      </div>

      <p role="alert" className="ms-alert">
        {msg}
      </p>
    </section>
  )
}
