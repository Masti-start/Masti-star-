import React, { useEffect, useState } from 'react'
import {
  ChevronRight,
  Eye,
  KeyRound,
  Lock,
  Mic,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react'
import { db } from './supabase'
import Room from './Room'

export default function Rooms({ me, jump, createOpen, setCreateOpen, onRoomChange }) {
  const [rooms, setRooms] = useState([])
  const [loading, setLoading] = useState(true)
  const [showAll, setShowAll] = useState(false)
  const [q, setQ] = useState('')
  const [found, setFound] = useState()
  const [pass, setPass] = useState('')
  const [passModal, setPassModal] = useState()
  const [name, setName] = useState('')
  const [newPass, setNewPass] = useState('')
  const [invites, setInvites] = useState(true)
  const [open, setOpen] = useState()
  const [msg, setMsg] = useState('')

  useEffect(() => {
    onRoomChange?.(!!open)
  }, [open, onRoomChange])

  const loadRooms = async () => {
    setLoading(true)
    try {
      let res = await db
        .from('rooms')
        .select('*, host:profiles!rooms_owner_fkey(name,avatar_url,equipped_frame), room_members(count)')
        .order('level', { ascending: false })
        .order('id', { ascending: false })
        .limit(40)

      if (res.error) {
        res = await db
          .from('rooms')
          .select('*, host:profiles!rooms_owner_fkey(name,avatar_url)')
          .order('level', { ascending: false })
          .order('id', { ascending: false })
          .limit(40)
      }

      if (res.error) {
        res = await db.from('rooms').select('*').order('id', { ascending: false }).limit(40)
      }

      setRooms(res.data || [])
    } catch {
      setRooms([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadRooms()
    const t = setInterval(loadRooms, 25000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (jump) {
      setOpen(undefined)
      setQ(String(jump.id))
      search(jump.id)
    }
  }, [jump])

  const search = async (rid = q) => {
    if (!String(rid).trim()) return
    setMsg('')
    const { data, error } = await db
      .from('rooms')
      .select('*, host:profiles!rooms_owner_fkey(name,avatar_url)')
      .eq('id', rid)
      .maybeSingle()
    if (error) return setMsg(error.message)
    setFound(data)
    setMsg(data ? '' : 'No room found with that ID')
  }

  const enter = async (id, seat = true, p = pass) => {
    setMsg('')
    const { error } = await db.rpc('join_room', { p_room: id, p_pass: p })
    if (error) return setMsg(error.message)
    setPass('')
    setPassModal(undefined)
    setCreateOpen?.(false)
    setFound(undefined)
    setOpen({ id, seat })
  }

  const tapRoom = room => {
    setMsg('')
    if (room.is_private) {
      setPass('')
      setPassModal(room)
    } else {
      enter(room.id, true, '')
    }
  }

  const create = async () => {
    setMsg('')
    const { data, error } = await db.rpc('create_room', { p_name: name.trim(), p_pass: newPass })
    if (error) return setMsg(error.message)
    await db.rpc('set_member_invite', { p_room: data, p_on: invites })
    const r = await db.rpc('join_room', { p_room: data, p_pass: newPass })
    if (r.error) return setMsg(r.error.message)
    setName('')
    setNewPass('')
    setCreateOpen?.(false)
    setOpen({ id: data, seat: true })
  }

  const getCount = r => {
    if (Array.isArray(r.room_members) && r.room_members[0]?.count != null) {
      return r.room_members[0].count
    }
    return 1
  }

  if (open) {
    return (
      <Room
        me={me}
        {...open}
        exit={() => {
          setOpen(undefined)
          loadRooms()
        }}
      />
    )
  }

  const visibleRooms = showAll ? rooms : rooms.slice(0, 8)
  const tileGrads = [
    'from-fuchsia-500 to-purple-600',
    'from-sky-500 to-indigo-600',
    'from-amber-400 to-orange-500',
    'from-emerald-500 to-teal-600',
    'from-rose-500 to-pink-600',
  ]

  return (
    <section className="space-y-5 anim-fade-in">
      {/* Join Room Section (exact spec: Search input + Create Room row) */}
      <div className="space-y-2.5">
        <h2 className="text-base font-semibold text-black dark:text-white">Join Room</h2>
        <form
          onSubmit={e => {
            e.preventDefault()
            if (q.length >= 5) search()
          }}
          className="flex items-center gap-2"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737373] dark:text-[#a8a8a8]" />
            <input
              className="field pl-10 font-mono tabular-nums"
              inputMode="numeric"
              placeholder="Enter Room ID (5–7 digits)"
              value={q}
              onChange={e => {
                setQ(e.target.value.replace(/\D/g, '').slice(0, 7))
                if (!e.target.value) setFound(undefined)
              }}
            />
          </div>
          {q.length >= 5 && (
            <button type="submit" className="btn-gold-sm min-h-[44px] shrink-0 px-4">
              Go
            </button>
          )}
        </form>

        <button
          onClick={() => setCreateOpen?.(true)}
          className="ms-card-interactive flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left"
        >
          <span className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#dbdbdb] text-black dark:border-[#363636] dark:text-white">
              <Plus className="h-5 w-5" />
            </span>
            <span className="text-sm font-semibold text-black dark:text-white">Create Room</span>
          </span>
          <ChevronRight className="h-4 w-4 text-[#737373] dark:text-[#a8a8a8]" />
        </button>
      </div>

      {/* Found Room Spotlight */}
      {found && (
        <div className="ms-glass space-y-3 p-4 anim-scale-in">
          <div className="flex items-center gap-3">
            <img
              src={found.host?.avatar_url || '/logo.png'}
              alt={found.name}
              className="h-12 w-12 shrink-0 rounded-xl border border-[#dbdbdb] object-cover dark:border-[#262626]"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <h3 className="truncate text-sm font-semibold text-black dark:text-white">
                  {found.name}
                </h3>
                {found.is_private && <Lock className="h-3.5 w-3.5 shrink-0 text-[#0095f6]" />}
              </div>
              <p className="truncate font-mono text-xs text-[#737373] tabular-nums dark:text-[#a8a8a8]">
                ID: {found.id} · {found.host?.name || 'Host'} · Lv.{found.level}
              </p>
            </div>
            <button
              aria-label="Clear search"
              onClick={() => setFound(undefined)}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#737373] hover:bg-[#f5f5f5] dark:text-[#a8a8a8] dark:hover:bg-[#262626]"
            >
              <X className="h-4 w-4" />
            </button>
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
          <div className="grid grid-cols-2 gap-2">
            <button className="btn" onClick={() => enter(found.id, true, pass)}>
              <Mic className="h-4 w-4" />
              Join
            </button>
            <button className="btn-ghost" onClick={() => enter(found.id, false, pass)}>
              <Eye className="h-4 w-4" />
              Inspect
            </button>
          </div>
        </div>
      )}

      {msg && !createOpen && !passModal && (
        <p role="alert" className="ms-alert">
          {msg}
        </p>
      )}

      {/* Rooms for You List (exact Instagram spec!) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-black dark:text-white">Rooms for You</h2>
          <button
            onClick={() => {
              if (!showAll) setShowAll(true)
              loadRooms()
            }}
            className="cursor-pointer text-xs font-semibold text-[#0095f6] hover:underline"
          >
            {showAll ? 'Refresh' : 'See All'}
          </button>
        </div>

        {loading && rooms.length === 0 ? (
          <div className="ms-glass divide-y divide-[#efefef] dark:divide-[#262626]">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 p-4">
                <div className="ms-skeleton h-12 w-12 shrink-0 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <div className="ms-skeleton h-4 w-1/3" />
                  <div className="ms-skeleton h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleRooms.length === 0 ? (
          <div className="ms-empty">
            <div className="ms-empty-icon">
              <Mic className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-black dark:text-white">No active rooms yet</p>
              <p className="mt-0.5 text-xs text-[#737373] dark:text-[#a8a8a8]">
                Create the first live voice room above
              </p>
            </div>
          </div>
        ) : (
          <div className="ms-glass divide-y divide-[#efefef] overflow-hidden dark:divide-[#262626]">
            {visibleRooms.map((r, idx) => (
              <button key={r.id} className="ms-row" onClick={() => tapRoom(r)}>
                {r.host?.avatar_url ? (
                  <img
                    src={r.host.avatar_url}
                    alt={r.name}
                    loading="lazy"
                    className="h-12 w-12 shrink-0 rounded-xl border border-[#dbdbdb] object-cover dark:border-[#262626]"
                  />
                ) : (
                  <span
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white ${
                      tileGrads[idx % tileGrads.length]
                    }`}
                  >
                    <Mic className="h-5 w-5" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-sm font-semibold text-black dark:text-white">
                      {r.name}
                    </p>
                    {r.is_private && <Lock className="h-3.5 w-3.5 shrink-0 text-[#0095f6]" />}
                  </div>
                  <p className="truncate font-mono text-xs text-[#737373] tabular-nums dark:text-[#a8a8a8]">
                    ID: {r.id} · {getCount(r)} online
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#737373] dark:text-[#a8a8a8]" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Private Room Password Modal */}
      {passModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px] anim-fade-in">
          <div className="ms-glass-strong w-full max-w-sm space-y-4 p-5 anim-scale-in">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#0095f6]" />
                <h3 className="truncate text-base font-semibold text-black dark:text-white">
                  {passModal.name}
                </h3>
              </div>
              <button
                aria-label="Close"
                onClick={() => setPassModal(undefined)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#737373] hover:bg-[#f5f5f5] dark:text-[#a8a8a8] dark:hover:bg-[#262626]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              className="field"
              type="password"
              placeholder="Enter room password"
              value={pass}
              onChange={e => setPass(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-2">
              <button className="btn" onClick={() => enter(passModal.id, true, pass)}>
                <Mic className="h-4 w-4" />
                Join
              </button>
              <button className="btn-ghost" onClick={() => enter(passModal.id, false, pass)}>
                <Eye className="h-4 w-4" />
                Inspect
              </button>
            </div>
            {msg && <p role="alert" className="ms-alert">{msg}</p>}
          </div>
        </div>
      )}

      {/* Create Room Bottom Sheet */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[2px] sm:items-center sm:p-4 anim-fade-in">
          <div className="ms-glass-strong w-full max-w-md space-y-4 rounded-b-none p-5 pb-7 sm:rounded-b-3xl sm:pb-5 anim-sheet-up">
            <div className="mx-auto h-1 w-10 rounded-full bg-[#dbdbdb] dark:bg-[#363636] sm:hidden" />
            <div className="flex items-center justify-between border-b border-[#dbdbdb] pb-3 dark:border-[#262626]">
              <h3 className="text-base font-semibold text-black dark:text-white">Create Room</h3>
              <button
                aria-label="Close create room"
                onClick={() => {
                  setCreateOpen?.(false)
                  setMsg('')
                }}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#737373] hover:bg-[#f5f5f5] dark:text-[#a8a8a8] dark:hover:bg-[#262626]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              className="field"
              placeholder="Room name"
              maxLength={30}
              value={name}
              onChange={e => setName(e.target.value)}
            />
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737373] dark:text-[#a8a8a8]" />
              <input
                className="field pl-10"
                type="password"
                placeholder="Password (leave empty for public)"
                value={newPass}
                onChange={e => setNewPass(e.target.value)}
              />
            </div>
            <label className="block space-y-1.5">
              <span className="flex items-center gap-1.5 text-xs font-medium text-[#737373] dark:text-[#a8a8a8]">
                <Users className="h-3.5 w-3.5 text-[#0095f6]" />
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
              Create Room
            </button>
            {msg && <p role="alert" className="ms-alert">{msg}</p>}
          </div>
        </div>
      )}
    </section>
  )
}
