import React, { useEffect, useMemo, useState } from 'react'
import {
  Crown,
  Eye,
  Gamepad2,
  Globe,
  Hash,
  KeyRound,
  Lock,
  Mic,
  Plus,
  RefreshCw,
  Search,
  Trophy,
  Users,
  X,
} from 'lucide-react'
import { Country } from 'country-state-city'
import { db } from './supabase'
import Room from './Room'

const COUNTRIES = [
  { code: 'ALL', label: 'All', flag: '🌐' },
  { code: 'IN', label: 'India', flag: '🇮🇳' },
  { code: 'BD', label: 'Bangladesh', flag: '🇧🇩' },
  { code: 'PK', label: 'Pakistan', flag: '🇵🇰' },
  { code: 'NP', label: 'Nepal', flag: '🇳🇵' },
  { code: 'AE', label: 'UAE', flag: '🇦🇪' },
]

export default function Rooms({
  me,
  jump,
  searchOpen,
  setSearchOpen,
  createOpen,
  setCreateOpen,
  onOpenRanking,
  onOpenGames,
  onRoomChange,
}) {
  const [rooms, setRooms] = useState([])
  const [loading, setLoading] = useState(true)
  const [country, setCountry] = useState('ALL')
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
      // Rich query with host profile + live member count
      let res = await db
        .from('rooms')
        .select('*, host:profiles!rooms_owner_fkey(name,avatar_url,country,equipped_frame), room_members(count)')
        .order('level', { ascending: false })
        .order('id', { ascending: false })
        .limit(40)

      if (res.error) {
        // Fallback if RLS or aggregate syntax differs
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
      setSearchOpen?.(true)
      search(jump.id)
    }
  }, [jump])

  const search = async (rid = q) => {
    setMsg('')
    const { data, error } = await db
      .from('rooms')
      .select('*, host:profiles!rooms_owner_fkey(name,avatar_url,country)')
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
    setSearchOpen?.(false)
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

  const filteredRooms = useMemo(() => {
    if (country === 'ALL') return rooms
    return rooms.filter(r => (r.host?.country || '').toUpperCase() === country)
  }, [rooms, country])

  const getCount = r => {
    if (Array.isArray(r.room_members) && r.room_members[0]?.count != null) {
      return r.room_members[0].count
    }
    return 1
  }

  const getFlag = code => {
    if (!code) return ''
    return Country.getCountryByCode(code.toUpperCase())?.flag || ''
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

  return (
    <section className="space-y-4 anim-fade-in">
      {/* 3 Royal Showcase Cards (Ranking / Room / 3D Race) */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
        <button
          onClick={onOpenRanking}
          className="group relative flex cursor-pointer flex-col items-center justify-between overflow-hidden rounded-2xl border-2 border-amber-400/75 bg-gradient-to-b from-[#6b1120] via-[#450a18] to-[#23050d] px-2 pt-3 pb-2.5 text-center shadow-[0_10px_24px_-8px_rgba(251,191,36,0.5)] transition-transform duration-150 hover:scale-[1.02] active:scale-95"
        >
          <div className="pointer-events-none absolute -top-6 left-1/2 h-16 w-16 -translate-x-1/2 rounded-full bg-amber-300/35 blur-xl" />
          <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-amber-200 via-yellow-400 to-orange-500 text-[#450a0a] shadow-lg ring-2 ring-amber-200/80">
            <Crown className="h-6 w-6" />
          </div>
          <div className="relative mt-2">
            <p className="font-display text-xs font-extrabold tracking-tight text-amber-200 sm:text-sm">
              Ranking
            </p>
            <p className="text-[10px] font-medium text-amber-100/75">Top stars</p>
          </div>
        </button>

        <button
          onClick={() => setCreateOpen?.(true)}
          className="group relative flex cursor-pointer flex-col items-center justify-between overflow-hidden rounded-2xl border-2 border-sky-400/70 bg-gradient-to-b from-[#172554] via-[#1e1b4b] to-[#0f172a] px-2 pt-3 pb-2.5 text-center shadow-[0_10px_24px_-8px_rgba(56,189,248,0.45)] transition-transform duration-150 hover:scale-[1.02] active:scale-95"
        >
          <div className="pointer-events-none absolute -top-6 left-1/2 h-16 w-16 -translate-x-1/2 rounded-full bg-sky-400/30 blur-xl" />
          <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-sky-200 via-blue-400 to-indigo-600 text-white shadow-lg ring-2 ring-sky-200/75">
            <Mic className="h-6 w-6" />
          </div>
          <div className="relative mt-2">
            <p className="font-display text-xs font-extrabold tracking-tight text-sky-100 sm:text-sm">
              Room
            </p>
            <p className="text-[10px] font-medium text-sky-200/75">Go live</p>
          </div>
        </button>

        <button
          onClick={onOpenGames}
          className="group relative flex cursor-pointer flex-col items-center justify-between overflow-hidden rounded-2xl border-2 border-pink-400/70 bg-gradient-to-b from-[#831843] via-[#500724] to-[#2e0517] px-2 pt-3 pb-2.5 text-center shadow-[0_10px_24px_-8px_rgba(236,72,153,0.48)] transition-transform duration-150 hover:scale-[1.02] active:scale-95"
        >
          <div className="pointer-events-none absolute -top-6 left-1/2 h-16 w-16 -translate-x-1/2 rounded-full bg-pink-400/35 blur-xl" />
          <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-pink-200 via-rose-400 to-fuchsia-600 text-white shadow-lg ring-2 ring-pink-200/80">
            <Gamepad2 className="h-6 w-6" />
          </div>
          <div className="relative mt-2">
            <p className="font-display text-xs font-extrabold tracking-tight text-pink-100 sm:text-sm">
              3D Race
            </p>
            <p className="text-[10px] font-medium text-pink-200/75">Play now</p>
          </div>
        </button>
      </div>

      {/* Horizontal Country Filter Chips */}
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
        {COUNTRIES.map(c => {
          const active = country === c.code
          return (
            <button
              key={c.code}
              onClick={() => setCountry(c.code)}
              className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all duration-150 active:scale-95 ${
                active
                  ? 'bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 text-[#1d0936] shadow-md shadow-amber-500/30'
                  : 'border border-white/15 bg-white/[0.08] text-white/90 hover:bg-white/[0.15]'
              }`}
            >
              <span>{c.flag}</span>
              <span className="whitespace-nowrap">{c.label}</span>
            </button>
          )
        })}
        <button
          onClick={loadRooms}
          aria-label="Refresh rooms"
          className="ml-auto flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-white/80 hover:bg-white/[0.16] active:scale-95"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {msg && !searchOpen && !createOpen && !passModal && (
        <p role="alert" className="ms-alert">
          {msg}
        </p>
      )}

      {/* Live Suggested Rooms 2-Column Photo Card Grid */}
      {loading && rooms.length === 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="ms-skeleton aspect-square rounded-2xl" />
          ))}
        </div>
      ) : filteredRooms.length === 0 ? (
        <div className="ms-empty py-10 anim-fade-in">
          <div className="ms-empty-icon">
            <Globe className="h-6 w-6" />
          </div>
          <div>
            <p className="font-display text-base font-bold text-white ms-text-crisp">
              No live rooms in {country === 'ALL' ? 'this feed' : country} yet
            </p>
            <p className="mt-1 text-xs text-white/65">
              Start your own stage or search by room ID
            </p>
          </div>
          <div className="mt-1 flex flex-wrap justify-center gap-2.5">
            <button className="btn-gold-sm rounded-full px-5" onClick={() => setCreateOpen?.(true)}>
              <Plus className="h-4 w-4" />
              Create Room
            </button>
            <button className="btn-sm rounded-full px-4" onClick={() => setSearchOpen?.(true)}>
              <Search className="h-3.5 w-3.5" />
              Search ID
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3.5 pt-1 sm:grid-cols-3 lg:grid-cols-4">
          {filteredRooms.map((r, idx) => {
            const rank = country === 'ALL' ? idx + 1 : 0
            const rankFrame =
              rank === 1
                ? 'ms-rank-1'
                : rank === 2
                  ? 'ms-rank-2'
                  : rank === 3
                    ? 'ms-rank-3'
                    : 'border border-white/15'
            const badgeBg =
              rank === 1
                ? 'from-amber-200 via-yellow-400 to-orange-500 text-[#450a0a]'
                : rank === 2
                  ? 'from-cyan-200 via-sky-300 to-blue-500 text-[#0c2444]'
                  : 'from-orange-200 via-amber-400 to-rose-500 text-[#431407]'
            const cover = r.host?.avatar_url || '/logo.png'
            const hostFlag = getFlag(r.host?.country)
            const count = getCount(r)

            return (
              <button
                key={r.id}
                onClick={() => tapRoom(r)}
                style={{ animationDelay: `${Math.min(idx, 8) * 35}ms` }}
                className={`group relative aspect-square w-full cursor-pointer overflow-hidden rounded-2xl bg-[#1a0d36] text-left transition-transform duration-150 hover:scale-[1.02] active:scale-[0.97] anim-fade-up ${rankFrame}`}
              >
                <img
                  src={cover}
                  alt={r.name}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />

                {/* Top Corner Rank Emblem (#1, #2, #3) */}
                {rank >= 1 && rank <= 3 && (
                  <span
                    className={`absolute left-1/2 top-1.5 z-10 flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full bg-gradient-to-b font-display text-xs font-extrabold shadow-lg ring-2 ring-white/75 ${badgeBg}`}
                  >
                    {rank}
                  </span>
                )}

                {/* Lock / Level indicator */}
                <div className="absolute right-2 top-2 z-10 flex items-center gap-1">
                  {r.is_private && (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-amber-300 backdrop-blur-sm">
                      <Lock className="h-3 w-3" />
                    </span>
                  )}
                </div>

                {/* Room level mini pill top-left */}
                <span className="absolute left-2 top-2 z-10 rounded-full bg-black/50 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300 backdrop-blur-sm">
                  Lv.{r.level || 1}
                </span>

                {/* Bottom Gradient Scrim + Title + Flag + Member Count */}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent px-2.5 pt-8 pb-2">
                  <div className="flex items-end justify-between gap-1.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-[13px] font-bold leading-tight text-white ms-text-crisp">
                        {r.name}
                      </p>
                      <p className="truncate text-[10px] font-medium text-white/75">
                        {r.host?.name || `Room ${r.id}`}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1 text-[11px] font-bold text-white ms-text-crisp">
                      {hostFlag && <span>{hostFlag}</span>}
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-black/45 px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
                        <Users className="h-2.5 w-2.5 text-amber-300" />
                        {count}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      )}

      {/* Password Modal for Private Rooms */}
      {passModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm anim-fade-in">
          <div className="ms-glass-strong w-full max-w-sm space-y-4 p-5 anim-scale-in">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="h-5 w-5 text-amber-400" />
                <h3 className="font-display text-base font-bold text-white">{passModal.name}</h3>
              </div>
              <button
                aria-label="Close"
                onClick={() => setPassModal(undefined)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"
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
            <div className="grid grid-cols-2 gap-2.5">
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

      {/* Search by Room ID Drawer / Modal */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-3 backdrop-blur-sm sm:items-center anim-fade-in">
          <div className="ms-glass-strong w-full max-w-md space-y-4 p-5 anim-sheet-up">
            <div className="mx-auto h-1 w-10 rounded-full bg-white/20 sm:hidden" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-400/20 text-amber-300">
                  <Search className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-white">Find Room by ID</h3>
                  <p className="text-xs text-white/55">5 to 7 digit room number</p>
                </div>
              </div>
              <button
                aria-label="Close search"
                onClick={() => {
                  setSearchOpen?.(false)
                  setFound(undefined)
                  setMsg('')
                }}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-white/65 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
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
                Search
              </button>
            </div>

            {found && (
              <div className="ms-gold-card space-y-3 p-4 anim-scale-in">
                <div className="flex items-center gap-3">
                  <img
                    src={found.host?.avatar_url || '/logo.png'}
                    alt=""
                    className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-amber-400"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <h4 className="truncate font-display text-base font-bold text-white">
                        {found.name}
                      </h4>
                      {found.is_private && <Lock className="h-3.5 w-3.5 shrink-0 text-amber-300" />}
                    </div>
                    <p className="truncate text-xs text-amber-100/80">
                      {found.host?.name || 'Host'} · ID {found.id} · Lv.{found.level}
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

            {msg && <p role="alert" className="ms-alert">{msg}</p>}
          </div>
        </div>
      )}

      {/* Create Room Bottom Sheet */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-3 backdrop-blur-sm sm:items-center anim-fade-in">
          <div className="ms-glass-strong w-full max-w-md space-y-4 p-5 anim-sheet-up">
            <div className="mx-auto h-1 w-10 rounded-full bg-white/20 sm:hidden" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-orange-500 text-black">
                  <Trophy className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-white">Create Voice Room</h3>
                  <p className="text-xs text-white/55">Open your own live party stage</p>
                </div>
              </div>
              <button
                aria-label="Close create room"
                onClick={() => {
                  setCreateOpen?.(false)
                  setMsg('')
                }}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-white/65 hover:bg-white/10 hover:text-white"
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
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
              <input
                className="field pl-10"
                type="password"
                placeholder="Password (optional — blank for public)"
                value={newPass}
                onChange={e => setNewPass(e.target.value)}
              />
            </div>
            <label className="block space-y-1.5">
              <span className="flex items-center gap-1.5 text-xs font-medium text-white/75">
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
              Create &amp; Enter Room
            </button>
            {msg && <p role="alert" className="ms-alert">{msg}</p>}
          </div>
        </div>
      )}
    </section>
  )
}
