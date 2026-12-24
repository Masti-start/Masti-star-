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
          placeholder="Write a message..."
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
        <div className="no-scrollbar flex-1 space-y-2 overflow-y-auto pr-1">
          {rows.length === 0 && (
            <p className="py-4 text-center text-xs text-[#737373] dark:text-[#a8a8a8]">
              No messages yet. Say hello!
            </p>
          )}
          {rows.map(r => (
            <div key={r.id} className="flex items-start gap-2.5 text-sm anim-fade-in">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0095f6]/15 text-[11px] font-bold text-[#0095f6]">
                {(r.name || 'U')[0]?.toUpperCase()}
              </span>
              <p className="min-w-0 break-words leading-snug">
                <span className="mr-1.5 font-semibold text-black dark:text-white">{r.name}</span>
                <span className="text-[#737373] dark:text-[#d4d4d4]">{r.text}</span>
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
    <div className="ms-glass space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#efefef] pb-3 dark:border-[#262626]">
        <h3 className="text-sm font-semibold text-black dark:text-white">Room Chat</h3>
        <div className="flex flex-wrap gap-2">
          <button className="btn-sm" onClick={() => invite('invite_friends', { p_room: id })}>
            <UserPlus className="h-3.5 w-3.5 text-[#0095f6]" />
            Invite friends
          </button>
          <button
            className="btn-sm"
            onClick={() => invite('world_post', { p_text: `Join my room ${id}`, p_room: id })}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#0095f6]" />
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
            <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">No messages yet. Say hello!</p>
          </div>
        )}
        {rows.map(r => (
          <div key={r.id} className="text-sm leading-relaxed anim-fade-in">
            <span className="mr-1.5 font-semibold text-black dark:text-white">{r.name}</span>
            <span className="break-words text-[#737373] dark:text-[#d4d4d4]">{r.text}</span>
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
      <div className="flex items-center justify-between border-b border-[#efefef] pb-3 dark:border-[#262626]">
        <h3 className="text-base font-semibold text-black dark:text-white">World Chat</h3>
        <span className="text-xs text-[#737373] dark:text-[#a8a8a8]">Last 10 minutes</span>
      </div>
      <div className="max-h-[50vh] space-y-2.5 overflow-y-auto pr-1">
        {visible.length === 0 && (
          <div className="py-10 text-center">
            <div className="ms-empty-icon mx-auto mb-2">
              <Sparkles className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-black dark:text-white">Quiet right now</p>
            <p className="mt-0.5 text-xs text-[#737373] dark:text-[#a8a8a8]">
              Share a message with everyone live
            </p>
          </div>
        )}
        {visible.map(r => (
          <div
            key={r.id}
            className={`rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed anim-fade-in ${
              r.room_id && !r.user_id
                ? 'border-[#0095f6]/35 bg-[#0095f6]/8 text-black dark:text-white'
                : 'border-[#efefef] bg-[#fafafa] text-black dark:border-[#262626] dark:bg-[#1a1a1a] dark:text-white'
            }`}
          >
            {r.user_id && (
              <button
                className="mr-1.5 cursor-pointer font-semibold text-[#0095f6] hover:underline"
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
          t = setTimeout(() => setRocket(undefined), 5000)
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
        <div className="pointer-events-auto ms-glass-strong flex items-center gap-3 px-3.5 py-2.5 anim-sheet-up">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-400/20 text-amber-500">
            <Rocket className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-black dark:text-white">
              Level {rocket.level} rocket launched!
            </p>
            <p className="truncate font-mono text-xs text-[#737373] dark:text-[#a8a8a8]">
              Room ID {rocket.room_id}
            </p>
          </div>
          <button className="btn-gold-sm shrink-0 rounded-full" onClick={() => join(rocket.room_id)}>
            Join
          </button>
        </div>
      )}
      {invite && (
        <div className="pointer-events-auto ms-glass-strong flex items-center justify-between gap-3 px-4 py-3 anim-sheet-up">
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-black dark:text-white">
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
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#737373] hover:bg-[#f5f5f5] dark:text-[#a8a8a8] dark:hover:bg-[#262626]"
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
      <div className="flex items-center justify-between border-b border-[#efefef] pb-2 dark:border-[#262626]">
        <span className="text-sm font-semibold text-black dark:text-white">Level Unlocks</span>
        <span className="text-xs font-medium text-[#0095f6] tabular-nums">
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
              className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 ${
                locked
                  ? 'border-[#efefef] bg-[#fafafa] text-[#737373] dark:border-[#262626] dark:bg-[#1a1a1a] dark:text-[#737373]'
                  : 'border-[#dbdbdb] bg-white text-black dark:border-[#262626] dark:bg-[#121212] dark:text-white'
              }`}
            >
              <div className="flex items-center gap-2 text-sm">
                <span className="font-semibold">{b}</span>
                <span className="font-mono text-xs text-[#737373] tabular-nums dark:text-[#a8a8a8]">
                  Lv.{level}
                </span>
              </div>
              {locked ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium">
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
    ['gifter', 'Top 1 Gifter', 'Highest gift sender this month', Trophy, 'bg-amber-400/20 text-amber-500'],
    ['seller', 'Top 1 Coin Seller', 'Official partner champion', Crown, 'bg-[#0095f6]/15 text-[#0095f6]'],
    ['vip', 'Top 1 VIP Player', 'Premier member', Sparkles, 'bg-pink-500/15 text-pink-500'],
  ]

  return (
    <div className="space-y-3 anim-fade-up">
      <div className="ms-glass p-4 text-center">
        <p className="text-xs font-medium text-[#737373] dark:text-[#a8a8a8]">Monthly Leaderboard</p>
        <h2 className="mt-0.5 text-xl font-bold text-black dark:text-white">{monthLabel}</h2>
      </div>
      <div className="ms-glass divide-y divide-[#efefef] overflow-hidden dark:divide-[#262626]">
        {cards.map(([c, label, subtitle, Icon, tone]) => {
          const w = rows.find(r => r.category === c)
          return (
            <div key={c} className="flex items-center gap-3.5 px-4 py-3.5">
              <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#0095f6]">{label}</p>
                <p className="truncate text-base font-semibold text-black dark:text-white">
                  {w?.name || 'No winner yet'}
                </p>
                <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">{subtitle}</p>
              </div>
              {w?.avatar_url && (
                <img
                  src={w.avatar_url}
                  alt={w.name || ''}
                  className="h-11 w-11 shrink-0 rounded-full border border-[#dbdbdb] object-cover dark:border-[#262626]"
                />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
