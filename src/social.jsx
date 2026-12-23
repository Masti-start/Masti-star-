import React, { useEffect, useState } from 'react'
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
    <>
      <div className="flex gap-2">
        <input
          className="field"
          maxLength={300}
          placeholder="Message"
          value={text}
          onChange={e => setText(e.target.value)}
        />
        <button className="rounded-xl bg-white/20 px-4" disabled={!text.trim()} onClick={send}>
          Send
        </button>
      </div>
      <p role="alert">{msg}</p>
    </>
  )
}

export function RoomChat({ me, id }) {
  const rows = useFeed('room_messages', id)
  const [msg, setMsg] = useState('')
  const invite = async (fn, args) => {
    const { error } = await db.rpc(fn, args)
    setMsg(error?.message || 'Invite sent')
  }
  return (
    <div className="space-y-2">
      <button className="mr-4 underline" onClick={() => invite('invite_friends', { p_room: id })}>
        Invite friends
      </button>
      <button
        className="underline"
        onClick={() => invite('world_post', { p_text: `Join my room ${id}`, p_room: id })}
      >
        Invite in World Chat
      </button>
      <p>{msg}</p>
      <div className="max-h-48 overflow-y-auto">
        {rows.map(r => (
          <p key={r.id}>
            <b>{r.name}:</b> {r.text}
          </p>
        ))}
      </div>
      <Send go={text => db.from('room_messages').insert({ room_id: id, name: me.name, text })} />
    </div>
  )
}

export function WorldChat({ me, join, chat }) {
  const rows = useFeed('world_chat')
  const [pick, setPick] = useState()
  return (
    <div className="space-y-2">
      {rows
        .filter(r => Date.now() - new Date(r.created_at).getTime() < 600000)
        .map(r => (
          <p key={r.id}>
            {r.user_id && (
              <button className="font-bold" onClick={() => setPick(r)}>
                {r.name}:{' '}
              </button>
            )}
            {r.text}
            {r.room_id && (
              <button className="ml-2 underline" onClick={() => join(r.room_id)}>
                Join This Room
              </button>
            )}
          </p>
        ))}
      {pick && (
        <Profile
          key={pick.user_id}
          me={me}
          id={pick.user_id}
          chat={chat}
          close={() => setPick(undefined)}
        />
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
          setRocket(e.new.room_id)
          clearTimeout(t)
          t = setTimeout(() => setRocket(undefined), 3000)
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
  return (
    <div className="fixed inset-x-3 top-3 z-40 space-y-2">
      {rocket && (
        <div className="rounded-xl bg-[#c01f8a] p-3">
          🚀 Rocket launched in room {rocket}{' '}
          <button className="underline" onClick={() => join(rocket)}>
            Join This Room
          </button>
        </div>
      )}
      {invite && (
        <div className="rounded-xl bg-[#4a1578] p-3">
          {invite.text}{' '}
          <button
            className="mx-2 underline"
            onClick={() => {
              join(invite.room_id)
              setInvite(undefined)
            }}
          >
            Join
          </button>
          <button onClick={() => setInvite(undefined)}>Dismiss</button>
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
    <div className="space-y-2">
      <p>
        Level {me.level}, {badgeFor(me.level)} badge
      </p>
      {msg && <p role="alert">{msg}</p>}
      {BADGES.map(([level, b]) => (
        <div key={b} className="flex justify-between gap-2">
          <span>
            {b} (Lv {level})
          </span>
          {me.level < level ? (
            <span>Locked</span>
          ) : (
            <span>
              {['frame', 'entry'].map(k => {
                const on = me[`equipped_${k}`] === b
                return (
                  <button
                    key={k}
                    className="ml-3 underline"
                    onClick={() => equip(k, on ? null : b)}
                  >
                    {on ? 'Unequip' : 'Equip'} {k}
                  </button>
                )
              })}
            </span>
          )}
        </div>
      ))}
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
  return (
    <div className="space-y-2">
      <h2 className="text-xl font-bold">
        Top Winner of the Month,{' '}
        {title || new Date().toLocaleString('en-IN', { month: 'long', timeZone: 'Asia/Kolkata' })}
      </h2>
      {[
        ['gifter', 'Top 1 Gifter'],
        ['seller', 'Top 1 Coin Seller'],
        ['vip', 'Top 1 VIP Player'],
      ].map(([c, label]) => {
        const w = rows.find(r => r.category === c)
        return (
          <div key={c} className="rounded-2xl bg-white/10 p-4 shadow-[0_0_16px_#ffc52e66]">
            {label}: {w?.name || 'No winner yet'}
          </div>
        )
      })}
    </div>
  )
}
