import React, { useEffect, useState } from 'react'
import { Crown, Lock, MessageCircle, Rocket, Send as SendIcon, Sparkles, Trophy, UserPlus, X } from 'lucide-react'
import Profile from './Profile'
import { db } from './supabase'
import { BADGES, badgeFor } from './assets'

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
      <div className="flex items-center gap-2">
        <input
          className="field"
          maxLength={300}
          placeholder="Write a message..."
          value={text}
          onChange={e => setText(e.target.value)}
        />
        <button
          className="btn-gold-sm min-h-[46px] shrink-0 px-4"
          disabled={!text.trim()}
          onClick={send}
        >
          <SendIcon className="h-4 w-4" />
          Send
        </button>
      </div>
      <p role="alert" className="ms-alert">
        {msg}
      </p>
    </div>
  )
}

export function RoomChat({ me, id, compact = false, showInput = true }) {
  const rows = useFeed('room_messages', id)
  const [msg, setMsg] = useState('')
  const invite = async (fn, args) => {
    const { error } = await db.rpc(fn, args)
    setMsg(error?.message || 'Invite sent')
  }
  if (compact) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        {msg && <p className="ms-status py-1.5 text-[11px]">{msg}</p>}
        <div className="no-scrollbar flex-1 space-y-1.5 overflow-y-auto pr-1">
          {rows.length === 0 && (
            <div className="inline-flex items-center gap-2 rounded-2xl bg-black/35 px-3 py-1.5 text-xs text-white/75 backdrop-blur-sm">
              <span className="inline-flex items-center rounded-md bg-gradient-to-r from-sky-500 to-indigo-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                Room
              </span>
              <span>Welcome to the stage! Say hello to everyone.</span>
            </div>
          )}
          {rows.map(r => (
            <div
              key={r.id}
              className="flex max-w-[92%] items-start gap-2 rounded-2xl bg-black/35 px-3 py-1.5 text-[13px] leading-snug text-white backdrop-blur-sm anim-fade-in"
            >
              <span className="mt-0.5 shrink-0 rounded-md bg-gradient-to-r from-amber-500 to-orange-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-black">
                Lv.{r.level || 1}
              </span>
              <p className="min-w-0 break-words ms-text-crisp">
                <span className="mr-1.5 font-display font-bold text-sky-300">{r.name}</span>
                <span className="text-white/95">{r.text}</span>
              </p>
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
    <div className="ms-glass space-y-3 p-4 anim-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
        <h3 className="font-display text-sm font-bold text-white">Room Chat</h3>
        <div className="flex flex-wrap gap-2">
          <button
            className="btn-sm"
            onClick={() => invite('invite_friends', { p_room: id })}
          >
            <UserPlus className="h-3.5 w-3.5 text-[#ffc52e]" />
            Invite friends
          </button>
          <button
            className="btn-sm"
            onClick={() => invite('world_post', { p_text: `Join my room ${id}`, p_room: id })}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#ffc52e]" />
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
            <p className="text-xs text-white/60">No messages yet. Say hello!</p>
          </div>
        )}
        {rows.map(r => (
          <div
            key={r.id}
            className="rounded-xl border border-white/[0.06] bg-white/[0.05] px-3 py-2 text-sm leading-relaxed text-slate-100 anim-fade-in"
          >
            <span className="mr-1.5 font-display font-bold text-[#ffd452]">{r.name}</span>
            <span className="break-words text-slate-100/95">{r.text}</span>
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
      <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
        <h3 className="font-display text-base font-bold text-white">World Chat</h3>
        <span className="text-xs font-medium text-slate-400">Live · 10 min feed</span>
      </div>
      <div className="max-h-[48vh] space-y-2 overflow-y-auto pr-1">
        {visible.length === 0 && (
          <div className="ms-empty py-8">
            <div className="ms-empty-icon">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <p className="font-display text-sm font-bold text-white">Quiet right now</p>
              <p className="mt-0.5 text-xs text-white/55">Share something with everyone live</p>
            </div>
          </div>
        )}
        {visible.map(r => (
          <div
            key={r.id}
            className={`rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed anim-fade-in ${
              r.room_id && !r.user_id
                ? 'border-[#ffc52e]/30 bg-gradient-to-r from-[#2e124d]/80 to-[#2e1c14]/70 text-amber-100'
                : 'border-white/[0.07] bg-white/[0.05] text-slate-100'
            }`}
          >
            {r.user_id && (
              <button
                className="mr-1.5 cursor-pointer font-display font-bold text-[#ffd452] transition-colors hover:text-white"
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
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center anim-fade-in">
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
    <div className="pointer-events-none fixed inset-x-3 top-16 z-50 mx-auto max-w-md space-y-2">
      {rocket && (
        <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-amber-300/60 bg-gradient-to-r from-[#581c87]/95 via-[#701a75]/95 to-[#9a3412]/95 px-2.5 py-2 text-white shadow-[0_14px_34px_-6px_rgba(168,85,247,0.7)] backdrop-blur-xl anim-sheet-up">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-orange-500 text-black shadow-md ring-2 ring-amber-200/80">
            <Rocket className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-sm font-extrabold leading-tight">
              Level {rocket.level} rocket launched!
            </p>
            <p className="truncate font-mono text-[11px] text-amber-200/90">
              Room ID {rocket.room_id}
            </p>
          </div>
          <button
            className="shrink-0 cursor-pointer rounded-full bg-gradient-to-b from-amber-200 to-amber-400 px-4 py-1.5 font-display text-xs font-extrabold text-[#3b0764] shadow-md transition-transform hover:brightness-105 active:scale-95"
            onClick={() => join(rocket.room_id)}
          >
            GO
          </button>
        </div>
      )}
      {invite && (
        <div className="pointer-events-auto ms-glass-strong flex items-center justify-between gap-3 border-amber-400/40 px-4 py-3 text-sm text-white anim-sheet-up">
          <span className="min-w-0 flex-1 truncate font-medium">{invite.text}</span>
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
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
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
      <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
        <span className="font-display text-sm font-bold text-white">Level Unlocks</span>
        <span className="text-xs font-medium text-[#ffd452] tabular-nums">
          Lv {me.level} · {badgeFor(me.level)}
        </span>
      </div>
      {msg && <p role="alert" className="ms-alert">{msg}</p>}
      <div className="space-y-2">
        {BADGES.map(([level, b]) => {
          const locked = me.level < level
          return (
            <div
              key={b}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 transition-colors ${
                locked
                  ? 'border-white/[0.06] bg-white/[0.03] text-slate-400'
                  : 'border-white/[0.12] bg-white/[0.06] text-white'
              }`}
            >
              <div className="flex items-center gap-2 text-sm">
                <span className="font-semibold">{b}</span>
                <span className="font-mono text-xs text-slate-400 tabular-nums">Lv {level}</span>
              </div>
              {locked ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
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

export function Leaders() {
  const [rows, setRows] = useState([])
  const [title, setTitle] = useState()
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
    db.rpc('monthly_leaders').then(({ data }) => setRows(data || []))
  }, [])

  const monthLabel =
    title || new Date().toLocaleString('en-IN', { month: 'long', timeZone: 'Asia/Kolkata' })

  const cards = [
    ['gifter', 'Top 1 Gifter', 'Highest gift sender this month', Trophy],
    ['seller', 'Top 1 Coin Seller', 'Official partner champion', Crown],
    ['vip', 'Top 1 VIP Player', 'Premier royal member', Sparkles],
  ]

  return (
    <div className="space-y-3 anim-fade-up">
      <div className="ms-gold-card p-4 text-center">
        <p className="text-xs font-medium text-amber-200/80">Monthly Hall of Fame</p>
        <h2 className="ms-gold-text mt-1 font-display text-2xl font-bold">{monthLabel}</h2>
      </div>
      <div className="grid gap-3 sm:grid-cols-1">
        {cards.map(([c, label, subtitle, Icon], idx) => {
          const w = rows.find(r => r.category === c)
          const iconTone =
            idx === 0
              ? 'from-amber-300 via-yellow-400 to-amber-500 text-black'
              : idx === 1
                ? 'from-violet-400 to-fuchsia-500 text-white'
                : 'from-rose-400 to-amber-400 text-black'
          return (
            <div
              key={c}
              style={{ animationDelay: `${idx * 70}ms` }}
              className="ms-card-interactive flex items-center gap-4 p-4 anim-fade-up"
            >
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${iconTone} shadow-lg`}
              >
                <Icon className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-amber-300/90">{label}</p>
                <p className="truncate font-display text-lg font-bold text-white">
                  {w?.name || 'No winner yet'}
                </p>
                <p className="text-xs text-white/55">{subtitle}</p>
              </div>
              {w?.avatar_url && (
                <img
                  src={w.avatar_url}
                  alt={w.name || ''}
                  className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-amber-400/75"
                />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
