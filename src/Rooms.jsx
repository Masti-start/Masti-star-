import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  BookOpen,
  ChevronRight,
  Crown,
  Eye,
  Globe,
  KeyRound,
  Lock,
  MessageSquare,
  Mic,
  Plus,
  Search,
  Sparkles,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react'
import { Country } from 'country-state-city'
import { db } from './supabase'
import { GAME_ASSETS } from './gameAssets'
import { DailyCal3D, LevelBadge, RankMedallion } from './GameIcons'
import Profile from './Profile'
import Room from './Room'

export default function Rooms({
  me,
  jump,
  chat,
  incomingInvite,
  onClearInvite,
  onBalanceChange,
  createOpen,
  setCreateOpen,
  searchOpen,
  setSearchOpen,
  onRoomChange,
  onOpenLeaderboard,
  onOpenGames,
  onOpenVip,
  onOpenDaily,
  onOpenRules,
  themeFx,
}) {
  const [rooms, setRooms] = useState([])
  const [loading, setLoading] = useState(true)
  const [countryFilter, setCountryFilter] = useState('ALL')
  const [searchMode, setSearchMode] = useState('rooms')
  const [q, setQ] = useState('')
  const [found, setFound] = useState()
  const [foundUsers, setFoundUsers] = useState([])
  const [searching, setSearching] = useState(false)
  const [viewPersonId, setViewPersonId] = useState()
  const [pass, setPass] = useState('')
  const [passModal, setPassModal] = useState()
  const [name, setName] = useState('')
  const [newPass, setNewPass] = useState('')
  const [invites, setInvites] = useState(true)
  const [open, setOpen] = useState()
  const [msg, setMsg] = useState('')
  const [myRoom, setMyRoom] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    onRoomChange?.(!!open)
  }, [open, onRoomChange])

  const loadMyRoom = async () => {
    if (!me?.id) return null
    const { data } = await db
      .from('rooms')
      .select('*')
      .eq('owner', me.id)
      .order('id', { ascending: false })
      .limit(1)
      .maybeSingle()
    setMyRoom(data || null)
    return data || null
  }

  const loadRooms = async () => {
    setLoading(true)
    try {
      let res = await db
        .from('rooms')
        .select('*, host:profiles!rooms_owner_fkey(name,avatar_url,equipped_frame,country), room_members(count)')
        .order('level', { ascending: false })
        .order('id', { ascending: false })
        .limit(40)

      if (res.error) {
        res = await db
          .from('rooms')
          .select('*, host:profiles!rooms_owner_fkey(name,avatar_url,country)')
          .order('level', { ascending: false })
          .order('id', { ascending: false })
          .limit(40)
      }

      if (res.error) {
        res = await db.from('rooms').select('*').order('id', { ascending: false }).limit(40)
      }

      setRooms(res.data || [])
      await loadMyRoom()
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
  }, [me?.id])

  useEffect(() => {
    if (createOpen) {
      setConfirmDelete(false)
      setMsg('')
      loadMyRoom()
    }
  }, [createOpen])

  useEffect(() => {
    if (jump) {
      setOpen(undefined)
      setQ(String(jump.id))
      setSearchOpen?.(true)
      search(jump.id)
    }
  }, [jump])

  const search = async (raw = q, mode = searchMode) => {
    const term = String(raw).trim()
    if (!term) return
    setMsg('')
    setSearching(true)
    try {
      const isNum = /^\d+$/.test(term)
      if (mode === 'people') {
        setFound(undefined)
        let query = db
          .from('profiles')
          .select('id, uid, name, avatar_url, level, country, badge')
          .limit(12)
        query = isNum ? query.eq('uid', +term) : query.ilike('name', `%${term}%`)
        const { data, error } = await query
        if (error) return setMsg(error.message)
        setFoundUsers(data || [])
        setMsg(data?.length ? '' : 'No person found with that ID or name')
      } else {
        setFoundUsers([])
        let query = db
          .from('rooms')
          .select('*, host:profiles!rooms_owner_fkey(name,avatar_url,country)')
          .limit(1)
        query = isNum ? query.eq('id', +term) : query.ilike('name', `%${term}%`)
        const { data, error } = await query.maybeSingle()
        if (error) return setMsg(error.message)
        setFound(data)
        setMsg(data ? '' : 'No room found with that ID or name')
      }
    } finally {
      setSearching(false)
    }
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

  const deleteMyRoom = async roomId => {
    if (!roomId || deleting) return
    setDeleting(true)
    setMsg('')
    try {
      let { error } = await db.rpc('delete_room', { p_room: roomId })
      if (error) {
        const direct = await db.from('rooms').delete().eq('id', roomId).eq('owner', me.id)
        if (direct.error) {
          setMsg(error.message || direct.error.message || 'Could not delete room')
          setDeleting(false)
          return
        }
      }
      setConfirmDelete(false)
      setMyRoom(null)
      window.dispatchEvent(new Event('ms-room-changed'))
      await loadRooms()
    } catch (e) {
      setMsg(e.message || 'Could not delete room')
    } finally {
      setDeleting(false)
    }
  }

  const create = async () => {
    setMsg('')
    const existing = await loadMyRoom()
    if (existing) {
      return setMsg('You already have a room. Delete it before creating a new one.')
    }
    const { data, error } = await db.rpc('create_room', { p_name: name.trim(), p_pass: newPass })
    if (error) return setMsg(error.message)
    await db.rpc('set_member_invite', { p_room: data, p_on: invites }).then(() => {}, () => {})
    const r = await db.rpc('join_room', { p_room: data, p_pass: newPass })
    if (r.error) return setMsg(r.error.message)
    setName('')
    setNewPass('')
    setCreateOpen?.(false)
    window.dispatchEvent(new Event('ms-room-changed'))
    await loadMyRoom()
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
        themeFx={themeFx}
        incomingInvite={incomingInvite}
        onClearInvite={onClearInvite}
        onBalanceChange={onBalanceChange}
        {...open}
        exit={() => {
          setOpen(undefined)
          loadRooms()
        }}
      />
    )
  }

  const availableCodes = [...new Set(rooms.map(r => r.host?.country).filter(Boolean))]
  const filterCountries = [
    { code: 'ALL', label: 'All', flag: '🌐' },
    ...['IN', 'BD', 'PK', 'NP', ...availableCodes.filter(c => !['IN', 'BD', 'PK', 'NP'].includes(c))].map(code => {
      const c = Country.getCountryByCode(code)
      return { code, label: c?.name || code, flag: c?.flag || '🏳️' }
    }),
  ]

  const displayedRooms =
    countryFilter === 'ALL'
      ? rooms
      : rooms.filter(r => (r.host?.country || '').toUpperCase() === countryFilter)

  return (
    <section className="relative space-y-4 anim-fade-in">
      {/* Dual-Mode Search Bar: Search Rooms (ID/name) OR People (UID/name) */}
      {searchOpen && (
        <div className="ms-glass space-y-2.5 p-3 anim-scale-in">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-1 items-center gap-1 rounded-full bg-[#f4ecfc] p-1">
              {[
                ['rooms', 'Rooms', Mic],
                ['people', 'People', User],
              ].map(([m, label, Icon]) => {
                const active = searchMode === m
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setSearchMode(m)
                      setFound(undefined)
                      setFoundUsers([])
                      setMsg('')
                      if (q.trim()) search(q, m)
                    }}
                    className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-bold transition-all ${
                      active
                        ? 'bg-gradient-to-r from-[#f472b6] to-[#ec4899] text-white shadow'
                        : 'text-[#6e6082] hover:text-[#2b1f3d]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                )
              })}
            </div>
            <button
              type="button"
              aria-label="Close search"
              onClick={() => {
                setSearchOpen?.(false)
                setFound(undefined)
                setFoundUsers([])
                setMsg('')
              }}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#f4ecfc] text-[#6e6082]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <form
            onSubmit={e => {
              e.preventDefault()
              search()
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#ec4899]" />
              <input
                className="field rounded-full bg-[#faf5ff] pl-10"
                inputMode="text"
                placeholder={
                  searchMode === 'people'
                    ? 'Enter Person ID (UID) or name'
                    : 'Enter Room ID or room name'
                }
                value={q}
                onChange={e => {
                  setQ(e.target.value)
                  if (!e.target.value.trim()) {
                    setFound(undefined)
                    setFoundUsers([])
                  }
                }}
              />
            </div>
            <button
              type="submit"
              disabled={searching || !q.trim()}
              className="btn-gold-sm min-h-[42px] shrink-0 px-4"
            >
              {searching ? '…' : searchMode === 'people' ? 'Find' : 'Join'}
            </button>
          </form>
        </div>
      )}

      {/* Found People Results */}
      {foundUsers.length > 0 && (
        <div className="ms-glass space-y-2 p-3.5 anim-scale-in">
          <div className="flex items-center justify-between px-1">
            <p className="font-display text-sm font-bold text-[#2b1f3d]">
              People Found ({foundUsers.length})
            </p>
            <button
              aria-label="Clear results"
              onClick={() => setFoundUsers([])}
              className="text-xs font-bold text-[#8c7ba3] hover:text-[#ec4899]"
            >
              Clear
            </button>
          </div>
          <div className="space-y-2">
            {foundUsers.map(u => {
              const uFlag = Country.getCountryByCode(u.country || '')?.flag
              return (
                <div
                  key={u.id}
                  className="flex items-center gap-3 rounded-2xl border border-[#efe5fa] bg-[#faf7ff] p-2.5"
                >
                  <img
                    src={u.avatar_url || '/logo.png'}
                    alt={u.name}
                    className="h-12 w-12 shrink-0 rounded-full border-2 border-[#f9a8d4] object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate font-display text-sm font-bold text-[#2b1f3d]">
                        {u.name}
                      </p>
                      {uFlag && <span className="text-xs">{uFlag}</span>}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <span className="font-mono text-[11px] font-semibold text-[#6e6082] tabular-nums">
                        ID: {u.uid}
                      </span>
                      <LevelBadge level={u.level || 1} size="xs" />
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {chat && u.id !== me.id && (
                      <button
                        aria-label={`Message ${u.name}`}
                        onClick={() => chat(u)}
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#e0f7f4] text-[#0d9488] active:scale-90"
                      >
                        <MessageSquare className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      onClick={() => setViewPersonId(u.id)}
                      className="btn-sm min-h-[36px] px-3 text-[11px]"
                    >
                      Profile
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Found Room Spotlight */}
      {found && (
        <div className="ms-glass space-y-3 p-4 anim-scale-in">
          <div className="flex items-center gap-3">
            <img
              src={found.host?.avatar_url || '/logo.png'}
              alt={found.name}
              className="h-14 w-14 shrink-0 rounded-2xl border-2 border-[#f9a8d4] object-cover"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <h3 className="truncate font-display text-base font-bold text-[#2b1f3d]">
                  {found.name}
                </h3>
                {found.is_private && <Lock className="h-3.5 w-3.5 shrink-0 text-[#ec4899]" />}
              </div>
              <p className="truncate font-mono text-xs text-[#6e6082] tabular-nums">
                ID: {found.id} · {found.host?.name || 'Host'} · Lv.{found.level}
              </p>
            </div>
            <button
              aria-label="Clear search"
              onClick={() => setFound(undefined)}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#f4ecfc] text-[#6e6082]"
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
              Join Room
            </button>
            <button className="btn-ghost" onClick={() => enter(found.id, false, pass)}>
              <Eye className="h-4 w-4" />
              Inspect
            </button>
          </div>
        </div>
      )}

      {/* Royal SVIP Upgrade Banner (matching Party BD screenshot!) */}
      <button
        onClick={onOpenVip}
        className="relative flex w-full cursor-pointer items-center justify-between gap-3 overflow-hidden rounded-[22px] border-2 border-[#facc15]/80 bg-gradient-to-r from-[#0e1438] via-[#26124c] to-[#121640] px-4 py-3.5 text-left shadow-[0_12px_28px_-12px_rgba(38,18,76,0.75)] transition-transform active:scale-[0.99]"
      >
        <div className="pointer-events-none absolute -right-6 -top-8 h-28 w-28 rounded-full bg-amber-400/20 blur-2xl" />
        <div className="relative z-10 min-w-0 space-y-0.5">
          <p className="inline-flex items-center gap-1.5 font-display text-xs font-bold tracking-wide text-[#fde047]">
            <Crown className="h-4 w-4" />
            MASTI STAR · SVIP
          </p>
          <p className="font-display text-lg font-bold leading-tight text-white">
            Upgrade Levels & Royal Perks
          </p>
          <p className="text-[11px] text-amber-100/80">
            Exclusive frames, entry effects & daily coin bonuses
          </p>
        </div>
        <div className="relative z-10 flex shrink-0 flex-col items-end gap-1.5">
          <span className="rounded-full bg-gradient-to-b from-[#fef08a] via-[#f59e0b] to-[#d97706] px-3.5 py-1.5 font-display text-xs font-bold text-[#311600] shadow">
            VIP
          </span>
        </div>
      </button>

      {/* 3 Ornate Game-World Portal Cards (Ranking, Room, Games) */}
      <div className="grid grid-cols-3 gap-2.5">
        {[
          {
            label: 'Ranking',
            img: GAME_ASSETS.portalRanking,
            tone: 'from-[#8f0e20] to-[#4b0812]',
            onClick: onOpenLeaderboard,
          },
          {
            label: myRoom ? 'My Room' : 'Create',
            img: GAME_ASSETS.portalRoom,
            tone: 'from-[#10306d] to-[#0a1b3f]',
            onClick: () => setCreateOpen?.(true),
          },
          {
            label: 'Games',
            img: GAME_ASSETS.portalGames,
            tone: 'from-[#7a1655] to-[#40092d]',
            onClick: onOpenGames,
          },
        ].map(({ label, img, tone, onClick }) => (
          <button
            key={label}
            onClick={onClick}
            className="group relative flex cursor-pointer flex-col items-center overflow-hidden rounded-[22px] border border-[#f0e6fb] bg-white p-1.5 pt-1 shadow-[0_10px_22px_-12px_rgba(90,48,140,0.3)] transition-transform active:scale-95"
          >
            <img
              src={img}
              alt={label}
              className="aspect-square w-full object-contain mix-blend-multiply transition-transform duration-200 group-hover:scale-105"
            />
            <span
              className={`-mt-2 w-full rounded-full bg-gradient-to-r ${tone} py-1 text-center font-display text-xs font-bold text-[#fde68a] shadow-sm`}
            >
              {label}
            </span>
          </button>
        ))}
      </div>

      {/* Clear Create Room / My Room Action Bar visible to every user */}
      <button
        onClick={() => setCreateOpen?.(true)}
        className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-[20px] border border-pink-200 bg-gradient-to-r from-[#fff1f6] via-white to-[#f0fdfa] px-3.5 py-2.5 text-left shadow-sm transition-transform active:scale-[0.98]"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#f472b6] to-[#ec4899] text-white shadow">
            <Mic className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-bold text-[#2b1f3d]">
              {myRoom ? `My Room · ${myRoom.name}` : 'Create Your Voice Room'}
            </p>
            <p className="truncate text-[11px] font-medium text-[#6e6082]">
              {myRoom ? `ID: ${myRoom.id} · Tap to enter or delete` : 'Anyone can launch a live party room'}
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-gradient-to-r from-[#f472b6] to-[#ec4899] px-3.5 py-1.5 font-display text-xs font-bold text-white shadow">
          {myRoom ? 'Manage' : '+ Create'}
        </span>
      </button>

      {/* Royal Game-Style Rules Board Strip (A to Z Guide) */}
      {onOpenRules && (
        <button
          onClick={onOpenRules}
          className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-[20px] border border-amber-300/45 bg-gradient-to-r from-[#0c0818] via-[#1b1033] to-[#0a0714] px-3.5 py-2.5 text-left text-white shadow-md transition-transform active:scale-[0.98]"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#fde047] to-[#d97706] text-[#2b1500] shadow">
              <BookOpen className="h-4 w-4 stroke-[2.5]" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold text-[#fde68a]">
                Rules Board · A to Z Guide
              </p>
              <p className="truncate text-[11px] font-medium text-white/70">
                Levels, Rocket, Seats, VIP, Partner, Coins & Games
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-1 font-display text-[11px] font-bold text-[#fde047]">
            Rules
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </button>
      )}

      {/* Country Filter Pills (functional live filter!) */}
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
        {filterCountries.slice(0, 8).map(c => {
          const active = countryFilter === c.code
          return (
            <button
              key={c.code}
              onClick={() => setCountryFilter(c.code)}
              className={`flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold shadow-sm transition-all active:scale-95 ${
                active
                  ? 'border-[#f472b6] bg-gradient-to-r from-[#f472b6] to-[#ec4899] text-white'
                  : 'border-[#efe5fa] bg-white text-[#3f2c5c] hover:border-[#f9a8d4]'
              }`}
            >
              <span>{c.flag}</span>
              <span>{c.label}</span>
            </button>
          )
        })}
      </div>

      {msg && !createOpen && !passModal && (
        <p role="alert" className="ms-alert">
          {msg}
        </p>
      )}

      {/* 2-Column Ornate Live Room Cards Grid (Exact Party BD Style!) */}
      {loading && rooms.length === 0 ? (
        <div className="grid grid-cols-2 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="ms-skeleton aspect-square w-full rounded-[24px]" />
          ))}
        </div>
      ) : displayedRooms.length === 0 ? (
        <div className="ms-empty">
          <div className="ms-empty-icon">
            <Mic className="h-6 w-6" />
          </div>
          <div>
            <p className="font-display text-base font-bold text-[#2b1f3d]">
              {countryFilter === 'ALL' ? 'No live rooms right now' : 'No rooms for this region'}
            </p>
            <p className="mt-0.5 text-xs text-[#6e6082]">
              Start your own party room or switch filter to All
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <button className="btn-gold-sm" onClick={() => setCreateOpen?.(true)}>
              <Plus className="h-3.5 w-3.5" />
              Create Room
            </button>
            {countryFilter !== 'ALL' && (
              <button className="btn-sm" onClick={() => setCountryFilter('ALL')}>
                <Globe className="h-3.5 w-3.5" />
                Show All
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 pt-2">
          {displayedRooms.map((r, idx) => {
            const rank = idx + 1
            const rankClass =
              countryFilter === 'ALL' && rank === 1
                ? 'room-card-rank-1'
                : countryFilter === 'ALL' && rank === 2
                  ? 'room-card-rank-2'
                  : countryFilter === 'ALL' && rank === 3
                    ? 'room-card-rank-3'
                    : 'border border-[#efe5fa] shadow-[0_10px_22px_-12px_rgba(90,48,140,0.28)]'
            const hostFlag = Country.getCountryByCode(r.host?.country || '')?.flag
            const bgGrads = [
              'from-[#7c3aed] to-[#ec4899]',
              'from-[#0284c7] to-[#6366f1]',
              'from-[#ea580c] to-[#facc15]',
              'from-[#0d9488] to-[#34d399]',
            ]

            return (
              <button
                key={r.id}
                onClick={() => tapRoom(r)}
                className={`group relative aspect-square w-full cursor-pointer overflow-visible rounded-[22px] text-left transition-transform active:scale-[0.97] ${rankClass}`}
              >
                {/* Rank #1 / #2 / #3 Crown Medallion sitting on top edge */}
                {countryFilter === 'ALL' && rank <= 3 && (
                  <span className="absolute -top-3.5 left-1/2 z-20 -translate-x-1/2">
                    <RankMedallion rank={rank} size="sm" />
                  </span>
                )}

                <div className="relative h-full w-full overflow-hidden rounded-[19px]">
                  {r.host?.avatar_url ? (
                    <img
                      src={r.host.avatar_url}
                      alt={r.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div
                      className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${
                        bgGrads[idx % bgGrads.length]
                      } text-white`}
                    >
                      <Mic className="h-12 w-12 opacity-90" />
                    </div>
                  )}

                  {/* Subtle top-left private / My Room chip */}
                  <div className="absolute left-2 top-2 z-10 flex items-center gap-1">
                    {r.owner === me.id && (
                      <span className="rounded-full bg-gradient-to-r from-[#f472b6] to-[#ec4899] px-2 py-0.5 font-display text-[10px] font-bold text-white shadow">
                        My Room
                      </span>
                    )}
                    {r.is_private && (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-[#fde047] backdrop-blur-sm">
                        <Lock className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </div>

                  {/* Scrim overlay for razor-sharp readability */}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-2.5 pt-8">
                    <div className="flex items-end justify-between gap-1.5">
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-bold text-white drop-shadow">
                          {r.name}
                        </p>
                        <p className="truncate font-mono text-[10px] text-white/80 tabular-nums">
                          ID {r.id} · Lv.{r.level || 1}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1 rounded-full bg-black/45 px-1.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-sm tabular-nums">
                        {hostFlag && <span>{hostFlag}</span>}
                        <Users className="h-3 w-3 text-[#fde047]" />
                        {getCount(r)}
                      </div>
                    </div>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      )}

      {/* Floating Daily Reward Shortcut Button (exact screenshot!) */}
      <button
        aria-label="Open Daily Reward"
        onClick={onOpenDaily}
        className="fixed bottom-24 right-4 z-30 flex h-16 w-16 cursor-pointer items-center justify-center drop-shadow-[0_10px_18px_rgba(236,72,153,0.45)] transition-transform hover:scale-105 active:scale-95"
      >
        <DailyCal3D className="h-16 w-16 anim-float" />
      </button>

      {/* Private Room Password Modal */}
      {passModal &&
        createPortal(
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[3px] anim-fade-in">
            <div className="ms-glass-strong w-full max-w-sm space-y-4 p-5 anim-scale-in">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-[#ec4899]" />
                  <h3 className="truncate font-display text-lg font-bold text-[#2b1f3d]">
                    {passModal.name}
                  </h3>
                </div>
                <button
                  aria-label="Close"
                  onClick={() => setPassModal(undefined)}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#f4ecfc] text-[#6e6082]"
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
          </div>,
          document.body
        )}

      {/* Create Room Bottom Sheet */}
      {createOpen &&
        createPortal(
          <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/55 backdrop-blur-[3px] sm:items-center sm:p-4 anim-fade-in">
            <div className="ms-glass-strong max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-b-none p-5 pb-8 sm:rounded-b-[28px] sm:pb-5 anim-sheet-up">
              <div className="mx-auto h-1.5 w-11 rounded-full bg-[#e6d8f7] sm:hidden" />
            <div className="flex items-center justify-between border-b border-[#f0e6fb] pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#ec4899]" />
                <h3 className="font-display text-lg font-bold text-[#2b1f3d]">
                  {myRoom ? 'Manage Your Room' : 'Create Voice Room'}
                </h3>
              </div>
              <button
                aria-label="Close create room"
                onClick={() => {
                  setCreateOpen?.(false)
                  setConfirmDelete(false)
                  setMsg('')
                }}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#f4ecfc] text-[#6e6082]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {myRoom ? (
              <div className="space-y-3">
                <div className="rounded-2xl border border-[#f5d0fe] bg-gradient-to-br from-[#fdf2f8] via-white to-[#f0fdfa] p-4 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-full bg-[#ec4899] px-2 py-0.5 text-[10px] font-bold text-white">
                          Active
                        </span>
                        {myRoom.is_private && <Lock className="h-3.5 w-3.5 text-[#ec4899]" />}
                      </div>
                      <p className="mt-1 truncate font-display text-lg font-bold text-[#2b1f3d]">
                        {myRoom.name}
                      </p>
                      <p className="font-mono text-xs text-[#6e6082] tabular-nums">
                        ID: {myRoom.id} · Lv.{myRoom.level || 1}
                      </p>
                    </div>
                  </div>
                </div>

                <p className="rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800">
                  1 account can have only 1 room at a time. Delete your current room to create a new one.
                </p>

                <button className="btn" onClick={() => enter(myRoom.id, true, '')}>
                  <Mic className="h-4 w-4" />
                  Enter My Room
                </button>

                {!confirmDelete ? (
                  <button
                    className="btn-danger w-full"
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete Room
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      className="btn-ghost"
                      disabled={deleting}
                      onClick={() => setConfirmDelete(false)}
                    >
                      Cancel
                    </button>
                    <button
                      className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-full bg-rose-600 px-4 text-sm font-bold text-white shadow disabled:opacity-50"
                      disabled={deleting}
                      onClick={() => deleteMyRoom(myRoom.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                      {deleting ? 'Deleting…' : 'Confirm Delete'}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <input
                  className="field"
                  placeholder="Party room name"
                  maxLength={30}
                  value={name}
                  onChange={e => setName(e.target.value)}
                />
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9c8cb3]" />
                  <input
                    className="field pl-10"
                    type="password"
                    placeholder="Password (leave empty for public)"
                    value={newPass}
                    onChange={e => setNewPass(e.target.value)}
                  />
                </div>
                <label className="block space-y-1.5">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-[#6e6082]">
                    <Users className="h-3.5 w-3.5 text-[#ec4899]" />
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
                  Launch Party Room
                </button>
              </>
            )}
            {msg && <p role="alert" className="ms-alert">{msg}</p>}
            </div>
          </div>,
          document.body
        )}
      {/* View Searched Person Profile Modal */}
      {viewPersonId &&
        createPortal(
          <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/80 p-3 backdrop-blur-[2px] sm:items-center anim-fade-in">
            <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-[28px] bg-[#faf7ff] p-2 shadow-2xl anim-sheet-up">
              <Profile
                me={me}
                id={viewPersonId}
                chat={u => {
                  setViewPersonId(undefined)
                  chat?.(u)
                }}
                close={() => setViewPersonId(undefined)}
              />
            </div>
          </div>,
          document.body
        )}
    </section>
  )
}
