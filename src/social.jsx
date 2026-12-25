import React, { useEffect, useState } from 'react'
import {
  ArrowLeft,
  Coins,
  Copy,
  Crown,
  Gamepad2,
  Gift,
  Heart,
  Lock,
  MessageCircle,
  Mic,
  Rocket,
  Send as SendIcon,
  Sparkles,
  Trophy,
  UserPlus,
  X,
} from 'lucide-react'
import Profile from './Profile'
import { db } from './supabase'
import { BADGES, badgeFor } from './assets'
import { GAME_ASSETS } from './gameAssets'
import { LevelBadge, RankMedallion, Trophy3D } from './GameIcons'

function useFeed(table, filter) {
  const [rows, setRows] = useState([])
  useEffect(() => {
    const get = async () => {
      let q = db.from(table).select('*').order('id', { ascending: false }).limit(50)
      if (filter) q = q.eq('room_id', filter)
      const { data } = await q
      if (data) setRows(data.reverse())
    }
    get()
    const ch = db
      .channel(`${table}-${filter || 'all'}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table }, get)
      .subscribe()
    const t = setInterval(get, 30000)
    return () => {
      clearInterval(t)
      db.removeChannel(ch)
    }
  }, [table, filter])
  return rows
}

function Send({ go }) {
  const [text, setText] = useState('')
  const [msg, setMsg] = useState('')
  const send = async () => {
    const { error } = await go(text.trim())
    setMsg(error?.message || '')
    if (!error) setText('')
  }
  return (
    <div className="space-y-2">
      <form
        onSubmit={e => {
          e.preventDefault()
          if (text.trim()) send()
        }}
        className="flex items-center gap-2"
      >
        <input
          className="field rounded-full"
          maxLength={300}
          placeholder="Say something live..."
          value={text}
          onChange={e => setText(e.target.value)}
        />
        <button
          type="submit"
          className="btn-gold-sm min-h-[44px] shrink-0 rounded-full px-4"
          disabled={!text.trim()}
        >
          <SendIcon className="h-4 w-4" />
          Send
        </button>
      </form>
      <p role="alert" className="ms-alert">
        {msg}
      </p>
    </div>
  )
}

export function RoomChat({ me, id, compact = false, showInput = true, dark = false }) {
  const rows = useFeed('room_messages', id)
  const [msg, setMsg] = useState('')
  const invite = async (fn, args) => {
    const { error } = await db.rpc(fn, args)
    setMsg(error?.message || 'Invite sent')
  }
  if (compact) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        {msg && (
          <p className="rounded-xl bg-emerald-500/20 px-3 py-1 text-[11px] font-semibold text-emerald-200">
            {msg}
          </p>
        )}
        <div className="no-scrollbar flex-1 space-y-2 overflow-y-auto pr-1">
          {rows.length === 0 && (
            <div className="flex items-center gap-2 py-2 text-xs text-white/65">
              <LevelBadge level={me?.level || 1} size="xs" />
              <span className="font-semibold text-sky-300">{me?.name}</span>
              <span>Joined the Room</span>
            </div>
          )}
          {rows.map(r => (
            <div key={r.id} className="flex flex-wrap items-center gap-1.5 text-[13px] leading-snug anim-fade-in">
              <LevelBadge level={r.level || 1} size="xs" />
              <span className="font-bold text-sky-300">{r.name}</span>
              <span className={dark ? 'break-words text-white/92' : 'break-words text-[#2b1f3d]'}>
                {r.text}
              </span>
            </div>
          ))}
        </div>
        {showInput && (
          <Send go={text => db.from('room_messages').insert({ room_id: id, name: me.name, text })} />
        )}
      </div>
    )
  }
  return (
    <div className="ms-glass space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f0e6fb] pb-3">
        <h3 className="font-display text-base font-bold text-[#2b1f3d]">Room Chat</h3>
        <div className="flex flex-wrap gap-2">
          <button className="btn-sm" onClick={() => invite('invite_friends', { p_room: id })}>
            <UserPlus className="h-3.5 w-3.5 text-[#ec4899]" />
            Invite friends
          </button>
          <button
            className="btn-sm"
            onClick={() => invite('world_post', { p_text: `Join my room ${id}`, p_room: id })}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#ec4899]" />
            World Chat
          </button>
        </div>
      </div>
      {msg && <p className="ms-status">{msg}</p>}
      <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
        {rows.length === 0 && (
          <div className="py-6 text-center">
            <div className="ms-empty-icon mx-auto mb-2 h-11 w-11">
              <MessageCircle className="h-5 w-5" />
            </div>
            <p className="text-xs text-[#6e6082]">No messages yet. Say hello!</p>
          </div>
        )}
        {rows.map(r => (
          <div key={r.id} className="text-sm leading-relaxed anim-fade-in">
            <span className="mr-1.5 font-bold text-[#ec4899]">{r.name}</span>
            <span className="break-words text-[#2b1f3d]">{r.text}</span>
          </div>
        ))}
      </div>
      <Send go={text => db.from('room_messages').insert({ room_id: id, name: me.name, text })} />
    </div>
  )
}

export function WorldChat({ me, join, chat }) {
  const rows = useFeed('world_chat')
  const [pick, setPick] = useState()
  const visible = rows.filter(r => Date.now() - new Date(r.created_at).getTime() < 600000)

  return (
    <div className="ms-glass space-y-3 p-4 anim-fade-up">
      <div className="flex items-center justify-between border-b border-[#f0e6fb] pb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#ec4899]" />
          <h3 className="font-display text-base font-bold text-[#2b1f3d]">World Chat</h3>
        </div>
        <span className="text-xs font-semibold text-[#8c7ba3]">Live · 10 min</span>
      </div>
      <div className="max-h-[48vh] space-y-2.5 overflow-y-auto pr-1">
        {visible.length === 0 && (
          <div className="py-10 text-center">
            <div className="ms-empty-icon mx-auto mb-2">
              <Sparkles className="h-6 w-6" />
            </div>
            <p className="font-display text-base font-bold text-[#2b1f3d]">Quiet right now</p>
            <p className="mt-0.5 text-xs text-[#6e6082]">
              Send a message to everyone live!
            </p>
          </div>
        )}
        {visible.map(r => (
          <div
            key={r.id}
            className={`rounded-2xl border px-3.5 py-2.5 text-sm leading-relaxed anim-fade-in ${
              r.room_id && !r.user_id
                ? 'border-amber-300 bg-amber-50 text-[#2b1f3d]'
                : 'border-[#efe5fa] bg-[#fcf8ff] text-[#2b1f3d]'
            }`}
          >
            {r.user_id && (
              <button
                className="mr-1.5 cursor-pointer font-bold text-[#db2777] hover:underline"
                onClick={() => setPick(r)}
              >
                {r.name}:
              </button>
            )}
            <span className="break-words">{r.text}</span>
            {r.room_id && (
              <button
                className="btn-gold-sm ml-2 inline-flex align-middle"
                onClick={() => join(r.room_id)}
              >
                Join room
              </button>
            )}
          </div>
        ))}
      </div>
      {pick && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 backdrop-blur-[2px] sm:items-center anim-fade-in">
          <div className="ms-glass-strong max-h-[88dvh] w-full max-w-md overflow-y-auto p-4 anim-sheet-up">
            <Profile
              key={pick.user_id}
              me={me}
              id={pick.user_id}
              chat={chat}
              close={() => setPick(undefined)}
            />
          </div>
        </div>
      )}
      <Send go={p_text => db.rpc('world_post', { p_text })} />
    </div>
  )
}

export function Banner({ me, join }) {
  const [rocket, setRocket] = useState()
  const [invite, setInvite] = useState()
  useEffect(() => {
    let t
    const ch = db
      .channel('banner')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'room_events', filter: 'kind=eq.rocket' },
        e => {
          setRocket({ room_id: e.new.room_id, level: e.new.data?.level || 1 })
          clearTimeout(t)
          t = setTimeout(() => setRocket(undefined), 5500)
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${me.id}` },
        e => e.new.room_id && setInvite(e.new)
      )
      .subscribe()
    return () => {
      clearTimeout(t)
      db.removeChannel(ch)
    }
  }, [me.id])
  if (!rocket && !invite) return null
  return (
    <div className="pointer-events-none fixed inset-x-3 top-14 z-50 mx-auto max-w-md space-y-2">
      {rocket && (
        <div className="pointer-events-auto flex items-center gap-3 rounded-full border-2 border-[#fde047] bg-gradient-to-r from-[#581c87] via-[#9d174d] to-[#7c2d12] px-3 py-2 text-white shadow-[0_12px_28px_rgba(0,0,0,0.45)] anim-sheet-up">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#facc15] text-[#451a03]">
            <Rocket className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-sm font-bold text-[#fef08a]">
              Level {rocket.level} rocket launched!
            </p>
            <p className="truncate font-mono text-[11px] text-white/85">
              Room ID {rocket.room_id}
            </p>
          </div>
          <button className="btn-gold-sm shrink-0 rounded-full" onClick={() => join(rocket.room_id)}>
            GO
          </button>
        </div>
      )}
      {invite && (
        <div className="pointer-events-auto ms-glass-strong flex items-center justify-between gap-3 rounded-full px-4 py-2.5 anim-sheet-up">
          <span className="min-w-0 flex-1 truncate text-sm font-bold text-[#2b1f3d]">
            {invite.text}
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              className="btn-gold-sm rounded-full"
              onClick={() => {
                join(invite.room_id)
                setInvite(undefined)
              }}
            >
              Join
            </button>
            <button
              aria-label="Dismiss"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#f4ecfc] text-[#6e6082]"
              onClick={() => setInvite(undefined)}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export function Unlocks({ me, done }) {
  const [msg, setMsg] = useState('')
  const equip = async (p_kind, p_badge) => {
    const { error } = await db.rpc('equip', { p_kind, p_badge })
    setMsg(error?.message || '')
    if (!error) done()
  }
  return (
    <div className="space-y-2.5 pt-2">
      <div className="flex items-center justify-between border-b border-[#f0e6fb] pb-2">
        <span className="font-display text-sm font-bold text-[#2b1f3d]">Level Unlocks</span>
        <span className="text-xs font-bold text-[#ec4899] tabular-nums">
          Lv.{me.level} · {badgeFor(me.level)}
        </span>
      </div>
      {msg && <p role="alert" className="ms-alert">{msg}</p>}
      <div className="space-y-2">
        {BADGES.map(([level, b]) => {
          const locked = me.level < level
          return (
            <div
              key={b}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 ${
                locked
                  ? 'border-[#efe5fa] bg-[#faf7ff] text-[#9c8cb3]'
                  : 'border-[#e6d8f7] bg-white text-[#2b1f3d] shadow-sm'
              }`}
            >
              <div className="flex items-center gap-2 text-sm">
                <LevelBadge level={level} size="xs" />
                <span className="font-bold">{b}</span>
              </div>
              {locked ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold">
                  <Lock className="h-3.5 w-3.5" />
                  Locked
                </span>
              ) : (
                <div className="flex items-center gap-1.5">
                  {['frame', 'entry'].map(k => {
                    const on = me[`equipped_${k}`] === b
                    return (
                      <button
                        key={k}
                        className={on ? 'btn-gold-sm capitalize' : 'btn-sm capitalize'}
                        onClick={() => equip(k, on ? null : b)}
                      >
                        {on ? 'Equipped' : 'Equip'} {k}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ROYAL GOLDEN PALACE LEADERBOARD (Exact Party BD Screenshot Design!) */
export function Leaders({ me, onBack }) {
  const [rows, setRows] = useState([])
  const [cat, setCat] = useState('gifter')
  const [period, setPeriod] = useState('weekly')
  const [title, setTitle] = useState()
  const [loading, setLoading] = useState(true)
  const [copiedId, setCopiedId] = useState('')

  const copyId = uid => {
    if (!uid) return
    navigator.clipboard?.writeText(String(uid))
    setCopiedId(`ID ${uid} copied`)
    setTimeout(() => setCopiedId(''), 1800)
  }

  useEffect(() => {
    db.from('app_settings')
      .select('value')
      .eq(
        'key',
        `label:${new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 7)}`
      )
      .maybeSingle()
      .then(({ data }) => setTitle(data?.value))
  }, [])

  useEffect(() => {
    let active = true
    setLoading(true)
    const fetchBoard = async () => {
      try {
        const boardKey = `board:${cat}:${period}`
        const { data: pinnedRow } = await db
          .from('app_settings')
          .select('value')
          .eq('key', boardKey)
          .maybeSingle()

        let pinned = []
        try {
          const parsed = pinnedRow?.value ? JSON.parse(pinnedRow.value) : []
          if (Array.isArray(parsed)) pinned = parsed
        } catch {
          pinned = []
        }

        let liveRows = []
        if (cat === 'room') {
          const { data } = await db
            .from('rooms')
            .select('id, name, level, host:profiles!rooms_owner_fkey(avatar_url,uid)')
            .order('level', { ascending: false })
            .order('id', { ascending: false })
            .limit(20)
          liveRows = (data || []).map(r => ({
            id: String(r.id),
            uid: r.id,
            name: r.name,
            avatar_url: r.host?.avatar_url,
            score: `Lv.${r.level || 1}`,
          }))
        } else {
          const [{ data: leaders }, { data: profiles }] = await Promise.all([
            db.rpc('monthly_leaders'),
            db
              .from('profiles')
              .select('id, uid, name, avatar_url, level')
              .order('level', { ascending: false })
              .limit(20),
          ])
          const mapKey = cat === 'recharger' ? 'seller' : cat === 'charm' ? 'vip' : 'gifter'
          const champ = (leaders || []).find(l => l.category === mapKey)
          liveRows = (profiles || []).map(p => ({
            id: p.id,
            uid: p.uid,
            name: p.name,
            avatar_url: p.avatar_url,
            score: `Lv.${p.level || 1}`,
          }))
          if (champ && !liveRows.some(x => x.name === champ.name)) {
            liveRows.unshift({
              id: champ.user_id || 'champ',
              uid: champ.uid || 'Top 1',
              name: champ.name,
              avatar_url: champ.avatar_url,
              score: 'Top 1',
            })
          }
        }

        // Hydrate pinned entries with latest live avatar/name if available
        const liveByUid = new Map(liveRows.map(x => [String(x.uid), x]))
        const missingUids = pinned
          .map(p => String(p.uid || '').trim())
          .filter(u => u && !liveByUid.has(u))

        if (missingUids.length > 0) {
          if (cat === 'room') {
            const roomIds = missingUids.map(u => Number(u)).filter(n => Number.isFinite(n) && n > 0)
            if (roomIds.length > 0) {
              const { data: extra } = await db
                .from('rooms')
                .select('id, name, level, host:profiles!rooms_owner_fkey(avatar_url)')
                .in('id', roomIds)
              extra?.forEach(r => {
                liveByUid.set(String(r.id), {
                  id: String(r.id),
                  uid: r.id,
                  name: r.name,
                  avatar_url: r.host?.avatar_url,
                  score: `Lv.${r.level || 1}`,
                })
              })
            }
          } else {
            const { data: extra } = await db
              .from('profiles')
              .select('id, uid, name, avatar_url, level')
              .in('uid', missingUids)
            extra?.forEach(p => {
              liveByUid.set(String(p.uid), {
                id: p.id,
                uid: p.uid,
                name: p.name,
                avatar_url: p.avatar_url,
                score: `Lv.${p.level || 1}`,
              })
            })
          }
        }

        const pinnedMerged = pinned.map(item => {
          const fresh = liveByUid.get(String(item.uid))
          return {
            id: fresh?.id || item.id || String(item.uid),
            uid: item.uid,
            name: fresh?.name || item.name || 'Champion',
            avatar_url: fresh?.avatar_url || item.avatar_url,
            score: item.score || fresh?.score || 'Top',
            pinned: true,
          }
        })

        const usedUids = new Set(pinnedMerged.map(x => String(x.uid)))
        const combined = [
          ...pinnedMerged,
          ...liveRows.filter(x => !usedUids.has(String(x.uid))),
        ].slice(0, 20)

        if (active) setRows(combined)
      } catch {
        if (active) setRows([])
      } finally {
        if (active) setLoading(false)
      }
    }
    fetchBoard()
    return () => {
      active = false
    }
  }, [cat, period])

  const formatShort = n => {
    const num = Number(n || 0)
    if (num >= 1e9) return `${(num / 1e9).toFixed(1)}B`
    if (num >= 1e6) return `${(num / 1e6).toFixed(1)}M`
    if (num >= 1e3) return `${(num / 1e3).toFixed(1)}K`
    return String(num)
  }

  const tabs = [
    ['gifter', 'Gifter', Gift],
    ['charm', 'Charm', Heart],
    ['room', 'Room', Mic],
    ['gamer', 'Gamer', Gamepad2],
    ['recharger', 'Recharger', Coins],
  ]

  const top1 = rows[0]
  const top2 = rows[1]
  const top3 = rows[2]
  const rest = rows.slice(3, 15)
  const myIndex = me ? rows.findIndex(r => r.id === me.id) : -1
  const monthLabel =
    title || new Date().toLocaleString('en-IN', { month: 'long', timeZone: 'Asia/Kolkata' })

  return (
    <div className="relative min-h-dvh w-full overflow-x-clip bg-[#2a080c] text-white anim-fade-in">
      {/* Full-Bleed Royal Golden Palace Hall Backdrop */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <img
          src={GAME_ASSETS.palaceBg}
          alt=""
          className="h-full w-full object-cover object-top"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-[#36080f]/45 to-[#1f0407]/92" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-dvh max-w-2xl flex-col px-3.5 pb-28">
        {/* Top Palace Header */}
        <header className="sticky top-0 z-30 -mx-3.5 flex h-14 items-center justify-between px-3.5 backdrop-blur-sm">
          <button
            aria-label="Back"
            onClick={onBack}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-black/40 text-[#fef08a] border border-amber-300/40 active:scale-95"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="rounded-full border border-[#e6b85c]/80 bg-[#3a0d12]/80 px-5 py-1 shadow-lg">
            <h1 className="font-display text-lg font-bold tracking-wide text-[#fef08a]">
              Leaderboard 🇮🇳
            </h1>
          </div>
          <div className="flex h-10 w-10 items-center justify-center">
            <Trophy3D className="h-9 w-9 drop-shadow-[0_4px_10px_rgba(250,204,21,0.6)]" />
          </div>
        </header>

        {/* 5 Category Icon Tabs (Gifter / Charm / Room / Gamer / Recharger) */}
        <div className="mt-1 grid grid-cols-5 gap-1 rounded-2xl border border-amber-300/35 bg-black/35 p-1.5 backdrop-blur-md">
          {tabs.map(([k, label, Icon]) => {
            const active = cat === k
            return (
              <button
                key={k}
                onClick={() => setCat(k)}
                className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl py-1.5 transition-all active:scale-95 ${
                  active
                    ? 'bg-gradient-to-b from-amber-400/35 to-amber-600/20 text-[#fef08a] shadow-inner'
                    : 'text-amber-100/75 hover:text-white'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'text-[#fde047] drop-shadow-[0_0_8px_rgba(250,204,21,0.75)]' : ''}`} />
                <span className="text-[11px] font-bold">{label}</span>
              </button>
            )
          })}
        </div>

        {/* Metallic Weekly / Monthly Toggle */}
        <div className="mx-auto mt-3.5 flex w-64 items-center gap-1 rounded-full p-1 palace-toggle">
          {['weekly', 'monthly'].map(p => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`flex-1 cursor-pointer rounded-full py-1.5 font-display text-sm font-bold capitalize transition-all ${
                period === p ? 'palace-toggle-active' : 'text-amber-100/80 hover:text-white'
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        <p className="mx-auto mt-2 rounded-full border border-amber-300/40 bg-black/45 px-4 py-1 text-center text-[11px] font-semibold text-[#fde68a] backdrop-blur-sm">
          {period === 'monthly' ? `${monthLabel} Season` : 'Weekly Hall of Fame'}
        </p>

        {copiedId && (
          <p className="mx-auto mt-2 rounded-full bg-emerald-500/90 px-3.5 py-1 text-center text-[11px] font-bold text-white shadow anim-scale-in">
            {copiedId}
          </p>
        )}

        {/* Grand Podium (#2 Left, #1 Center Crown, #3 Right) */}
        {loading ? (
          <div className="my-10 flex justify-center">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#fde047] border-t-transparent" />
          </div>
        ) : (
          <>
            <div className="mt-7 grid grid-cols-3 items-end gap-2">
              {/* #2 Silver-Ice */}
              <button
                type="button"
                onClick={() => copyId(top2?.uid)}
                className="flex cursor-pointer flex-col items-center rounded-[22px] border-2 border-[#7dd3fc] bg-gradient-to-b from-[#0ea5e9]/85 via-[#0369a1]/85 to-[#082f49]/95 p-2.5 pb-3 text-center shadow-[0_12px_28px_-8px_rgba(0,0,0,0.7)] transition-transform active:scale-95"
              >
                <div className="-mt-6 mb-1">
                  <RankMedallion rank={2} size="sm" />
                </div>
                <img
                  src={top2?.avatar_url || '/logo.png'}
                  alt={top2?.name || ''}
                  className="h-14 w-14 rounded-full border-2 border-[#bae6fd] object-cover shadow"
                />
                <p className="mt-1.5 w-full truncate font-display text-xs font-bold text-white">
                  {top2?.name || 'Open'}
                </p>
                {top2?.uid && (
                  <p className="font-mono text-[9px] text-sky-100/80 tabular-nums">ID {top2.uid}</p>
                )}
                <span className="mt-1 rounded-full bg-black/35 px-2 py-0.5 font-mono text-[10px] font-bold text-[#bae6fd] tabular-nums">
                  {top2?.score || '—'}
                </span>
              </button>

              {/* #1 Grand Golden Crown */}
              <button
                type="button"
                onClick={() => copyId(top1?.uid)}
                className="relative flex cursor-pointer flex-col items-center rounded-[26px] border-[3px] border-[#facc15] bg-gradient-to-b from-[#991b1b]/95 via-[#7f1d1d]/95 to-[#450a0a]/95 p-3 pb-4 text-center shadow-[0_0_34px_-2px_rgba(250,204,21,0.8)] transition-transform active:scale-95"
              >
                <div className="pointer-events-none absolute -top-6 h-24 w-24 rounded-full bg-[#facc15]/30 blur-2xl anim-glow" />
                <Crown className="relative z-10 -mt-9 mb-0.5 h-10 w-10 fill-[#facc15] text-[#fef08a] drop-shadow-[0_4px_12px_rgba(250,204,21,0.9)] anim-float" />
                <div className="relative z-10">
                  <img
                    src={top1?.avatar_url || '/logo.png'}
                    alt={top1?.name || ''}
                    className="h-[74px] w-[74px] rounded-full border-[3px] border-[#fef08a] object-cover shadow-[0_0_22px_rgba(250,204,21,0.8)]"
                  />
                  <span className="absolute -bottom-2 left-1/2 -translate-x-1/2">
                    <RankMedallion rank={1} size="sm" />
                  </span>
                </div>
                <p className="relative z-10 mt-3.5 w-full truncate font-display text-sm font-bold text-[#fef08a]">
                  {top1?.name || 'Claim #1'}
                </p>
                {top1?.uid && (
                  <p className="relative z-10 font-mono text-[9px] text-amber-200/85 tabular-nums">
                    ID {top1.uid}
                  </p>
                )}
                <span className="relative z-10 mt-1 rounded-full border border-amber-300/60 bg-black/45 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#fde047] tabular-nums">
                  {top1?.score || '—'}
                </span>
              </button>

              {/* #3 Rose-Bronze */}
              <button
                type="button"
                onClick={() => copyId(top3?.uid)}
                className="flex cursor-pointer flex-col items-center rounded-[22px] border-2 border-[#fdba74] bg-gradient-to-b from-[#ea580c]/85 via-[#9a3412]/85 to-[#431407]/95 p-2.5 pb-3 text-center shadow-[0_12px_28px_-8px_rgba(0,0,0,0.7)] transition-transform active:scale-95"
              >
                <div className="-mt-6 mb-1">
                  <RankMedallion rank={3} size="sm" />
                </div>
                <img
                  src={top3?.avatar_url || '/logo.png'}
                  alt={top3?.name || ''}
                  className="h-14 w-14 rounded-full border-2 border-[#fed7aa] object-cover shadow"
                />
                <p className="mt-1.5 w-full truncate font-display text-xs font-bold text-white">
                  {top3?.name || 'Open'}
                </p>
                {top3?.uid && (
                  <p className="font-mono text-[9px] text-orange-100/80 tabular-nums">ID {top3.uid}</p>
                )}
                <span className="mt-1 rounded-full bg-black/35 px-2 py-0.5 font-mono text-[10px] font-bold text-[#fed7aa] tabular-nums">
                  {top3?.score || '—'}
                </span>
              </button>
            </div>

            {/* Ranks #4+ Crimson & Gold Filigree Banner Rows */}
            <div className="mt-5 space-y-2.5">
              {rest.map((r, i) => (
                <button
                  type="button"
                  key={`${r.id}-${i}`}
                  onClick={() => copyId(r.uid)}
                  className="palace-row flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left transition-transform active:scale-[0.985]"
                >
                  <RankMedallion rank={i + 4} size="md" />
                  <img
                    src={r.avatar_url || '/logo.png'}
                    alt={r.name}
                    className="h-11 w-11 shrink-0 rounded-full border-2 border-[#fde68a] object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-sm font-bold text-white">
                      {r.name}
                    </p>
                    <p className="inline-flex items-center gap-1 truncate font-mono text-[11px] text-amber-200/80 tabular-nums">
                      ID: {r.uid}
                      <Copy className="h-3 w-3 opacity-70" />
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-amber-300/35 bg-black/35 px-2.5 py-1 font-mono text-xs font-bold text-[#fde68a] tabular-nums">
                    {r.score}
                  </span>
                </button>
              ))}
              {rows.length === 0 && (
                <div className="palace-row rounded-2xl p-6 text-center text-sm text-amber-100">
                  No rankings yet for this category. Be the first!
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Sticky Bottom Your Rank Card (Exact Party BD Style!) */}
      {me && (
        <div className="fixed inset-x-0 bottom-0 z-30 p-3 pb-safe">
          <div className="palace-row mx-auto flex max-w-2xl items-center gap-3 rounded-2xl px-4 py-2.5 shadow-[0_-10px_28px_rgba(0,0,0,0.65)]">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#fde047]/60 bg-black/45 font-mono text-xs font-extrabold text-[#fef08a] tabular-nums">
              {myIndex >= 0 ? `#${myIndex + 1}` : '—'}
            </span>
            <img
              src={me.avatar_url || '/logo.png'}
              alt={me.name}
              className="h-10 w-10 shrink-0 rounded-full border-2 border-[#facc15] object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-sm font-bold text-white">{me.name}</p>
              <p className="text-[11px] font-semibold text-amber-200/85">
                {myIndex >= 0 ? `Ranked #${myIndex + 1} · ${rows[myIndex]?.score || ''}` : 'Not ranked yet'}
              </p>
            </div>
            <LevelBadge level={me.level || 1} size="sm" />
          </div>
        </div>
      )}
    </div>
  )
}
