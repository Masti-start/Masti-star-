import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Ban,
  Check,
  Coins,
  Crown,
  Gift,
  LogOut,
  Mic,
  MicOff,
  MoreVertical,
  Play,
  Rocket,
  Send,
  Share2,
  Sparkles,
  UserPlus,
  UserX,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { Room as LiveRoom, RoomEvent } from 'livekit-client'
import { db } from './supabase'
import Profile from './Profile'
import { RoomChat } from './social'
import { GIFTS, GIFT_META, clip, Overlay, Frame, url } from './media'

function GiftThumb({ amount }) {
  const [ok, setOk] = useState(true)
  const src = url(`gift_${amount}`)
  if (!src || !ok) {
    return (
      <div className="flex h-full w-full items-center justify-center rounded-xl bg-[#efefef] text-pink-500 dark:bg-[#1e1e1e]">
        <Gift className="h-6 w-6" />
      </div>
    )
  }
  return (
    <video
      src={src}
      muted
      loop
      autoPlay
      playsInline
      preload="metadata"
      onError={() => setOk(false)}
      className="h-full w-full object-contain mix-blend-screen"
    />
  )
}

export default function Room({ me, id, seat: autoSeat, exit }) {
  const [room, setRoom] = useState()
  const [list, setList] = useState([])
  const [talk, setTalk] = useState([])
  const [pick, setPick] = useState()
  const [view, setView] = useState()
  const [queue, setQueue] = useState([])
  const [off, setOff] = useState(false)
  const [msg, setMsg] = useState('')
  const [status, setStatus] = useState('')
  const [now, setNow] = useState(Date.now())
  const [giftOpen, setGiftOpen] = useState(false)
  const [giftTo, setGiftTo] = useState()
  const [giftAmount, setGiftAmount] = useState('5000')
  const [sendingGift, setSendingGift] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [chatText, setChatText] = useState('')

  const live = useRef(null)
  const audio = useRef(null)
  const offRef = useRef(false)

  const sync = target => db.functions.invoke('livekit-token', { body: { room: id, target } })

  const load = async () => {
    const [r, m] = await Promise.all([
      db.from('rooms').select('*').eq('id', id).single(),
      db
        .from('room_members')
        .select('*, p:profiles(name,avatar_url,level,equipped_frame)')
        .eq('room_id', id),
    ])
    if (r.data) setRoom(r.data)
    if (m.data) {
      setList(m.data)
      if (!m.data.some(x => x.user_id === me.id)) exit()
    }
    return { roomData: r.data, members: m.data || [] }
  }

  const act = async (action, seat, target) => {
    const { error } = await db.rpc('room_action', {
      p_room: id,
      p_action: action,
      p_seat: seat,
      p_target: target,
    })
    setMsg(error?.message || '')
    if (error) return
    if (action !== 'beat' && action !== 'leave') {
      await sync(target || me.id)
      await load()
    }
  }

  const mic = () => {
    const p = live.current?.localParticipant
    p?.setMicrophoneEnabled(!!p.permissions?.canPublish).catch(() =>
      setMsg('Allow microphone access to speak')
    )
  }

  useEffect(() => {
    const lk = (live.current = new LiveRoom())
    lk.on(RoomEvent.TrackSubscribed, t => {
      if (t.kind === 'audio') {
        const el = t.attach()
        el.muted = offRef.current
        audio.current?.append(el)
      }
    })
      .on(RoomEvent.TrackUnsubscribed, t => t.detach().forEach(el => el.remove()))
      .on(RoomEvent.ActiveSpeakersChanged, s => setTalk(s.map(p => p.identity)))
      .on(RoomEvent.ParticipantPermissionsChanged, (_, p) => {
        if (p === lk.localParticipant) mic()
      })

    const ch = db
      .channel(`room-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_members' }, load)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${id}` }, load)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'room_events', filter: `room_id=eq.${id}` }, e =>
        setQueue(q => [...q, e.new])
      )
      .subscribe(s => {
        if (s === 'SUBSCRIBED') db.rpc('announce_entry', { p_room: id })
      })

    ;(async () => {
      const { roomData, members } = await load()
      const { data, error } = await sync()
      if (error || !data?.url || !data?.token) return setMsg('Voice is not available right now')
      await lk.connect(data.url, data.token)
      await lk.startAudio()
      if (autoSeat) {
        const maxSeats = roomData?.level >= 5 ? 15 : roomData?.level >= 4 ? 13 : 10
        const free = Array.from({ length: maxSeats }, (_, i) => i + 1).find(
          n => !members.some(m => m.seat === n)
        )
        if (free) await act('seat', free)
      }
      mic()
    })().catch(e => setMsg(e.message))

    const beat = setInterval(() => act('beat'), 30000)
    const tick = setInterval(() => setNow(Date.now()), 1000)
    return () => {
      clearInterval(beat)
      clearInterval(tick)
      db.removeChannel(ch)
      lk.disconnect()
    }
  }, [id])

  if (!room) {
    return (
      <div className="ms-room-stage fixed inset-0 z-30 flex flex-col items-center justify-center gap-5 p-6">
        <div className="ms-skeleton h-20 w-20 rounded-full" />
        <div className="grid w-full max-w-sm grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="ms-skeleton mx-auto h-14 w-14 rounded-full" />
          ))}
        </div>
      </div>
    )
  }

  const seats = room.level >= 5 ? 15 : room.level >= 4 ? 13 : 10
  const left = Math.max(0, Math.floor((new Date(room.rocket_ends || 0).getTime() - now) / 1000))
  const level = left ? room.rocket_level : 1
  const goal = [1, 3, 4, 5, 6][level - 1] * 1e6
  const owner = room.owner === me.id
  const mine = list.find(m => m.user_id === me.id)
  const hostMember = list.find(m => m.user_id === room.owner)

  const recipients = list.filter(m => m.user_id !== me.id)
  const selectedRecipient =
    recipients.find(r => r.user_id === giftTo) ||
    recipients.find(r => r.user_id === room.owner) ||
    recipients[0]

  const openGiftFor = userId => {
    setGiftTo(userId || selectedRecipient?.user_id)
    setGiftOpen(true)
    setPick(undefined)
  }

  const sendGift = async () => {
    if (!selectedRecipient || sendingGift) return
    setSendingGift(true)
    setMsg('')
    const { error } = await db.rpc('send_gift', {
      p_room: id,
      p_to: selectedRecipient.user_id,
      p_amount: +giftAmount,
    })
    setSendingGift(false)
    if (error) {
      setMsg(error.message)
    } else {
      setStatus(`Sent ${GIFTS[giftAmount]} gift to ${selectedRecipient.p?.name || 'user'}`)
      setTimeout(() => setStatus(''), 2500)
      setGiftOpen(false)
    }
  }

  const sendChat = async e => {
    e?.preventDefault()
    if (!chatText.trim()) return
    const { error } = await db
      .from('room_messages')
      .insert({ room_id: id, name: me.name, text: chatText.trim() })
    if (error) setMsg(error.message)
    else setChatText('')
  }

  const inviteFriends = async () => {
    const { error } = await db.rpc('invite_friends', { p_room: id })
    setStatus(error ? '' : 'Invite sent to friends')
    if (error) setMsg(error.message)
    setTimeout(() => setStatus(''), 2500)
  }

  const shareToWorld = async () => {
    const { error } = await db.rpc('world_post', { p_text: `Join my room ${id}`, p_room: id })
    setStatus(error ? '' : 'Shared in World Chat')
    if (error) setMsg(error.message)
    setTimeout(() => setStatus(''), 2500)
  }

  const leaveRoom = async () => {
    await act('leave')
    exit()
  }

  const SeatAvatar = ({ m, size = 'md', label }) => {
    const speaking = talk.includes(m.user_id)
    const dim = size === 'lg' ? 'h-20 w-20' : 'h-14 w-14'
    return (
      <button
        onClick={() => setPick(m)}
        className="flex cursor-pointer flex-col items-center gap-1 overflow-visible text-center transition-transform active:scale-95"
      >
        <span className={`relative flex ${dim} items-center justify-center overflow-visible`}>
          <img
            src={m.p?.avatar_url || '/logo.png'}
            alt={m.p?.name || 'Member'}
            className={`relative z-0 ${dim} rounded-full object-cover transition-all ${
              speaking
                ? 'ring-[3px] ring-emerald-500 shadow-[0_0_16px_rgba(16,185,129,0.55)]'
                : size === 'lg'
                  ? 'ring-2 ring-amber-400'
                  : 'ring-1 ring-[#dbdbdb] dark:ring-[#363636]'
            }`}
          />
          <Frame badge={m.p?.equipped_frame} scale={size === 'lg' ? 'scale-[1.65]' : 'scale-[1.6]'} />
          {size === 'lg' && (
            <span className="absolute -bottom-1 -right-1 z-20 flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-black shadow ring-2 ring-white dark:ring-black">
              <Crown className="h-3.5 w-3.5" />
            </span>
          )}
          {m.muted && (
            <span className="absolute -bottom-0.5 -left-0.5 z-20 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-white shadow ring-2 ring-white dark:ring-black">
              <MicOff className="h-3 w-3" />
            </span>
          )}
        </span>
        <span className="max-w-20 truncate text-xs font-semibold text-black dark:text-white">
          {label || m.p?.name || 'User'}
        </span>
        {!label && (
          <span className="font-mono text-[10px] text-[#737373] tabular-nums dark:text-[#a8a8a8]">
            Lv.{m.p?.level ?? 1}
          </span>
        )}
      </button>
    )
  }

  const seatOne = list.find(x => x.seat === 1)
  const heroMember = seatOne || hostMember
  const gridSeatNumbers = Array.from({ length: seats }, (_, i) => i + 1).filter(n => n > 1)

  return (
    <section className="ms-room-stage fixed inset-0 z-30 flex flex-col overflow-hidden anim-fade-in">
      {/* Clean Instagram-style Room Header */}
      <header className="relative z-20 border-b border-[#dbdbdb] bg-white dark:border-[#262626] dark:bg-black">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-2 px-3">
          <div className="flex min-w-0 items-center gap-2">
            <button
              aria-label="Leave room"
              onClick={leaveRoom}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-black transition-colors hover:bg-[#f5f5f5] active:scale-95 dark:text-white dark:hover:bg-[#1a1a1a]"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-black dark:text-white">
                {room.name}
              </h2>
              <p className="truncate font-mono text-[11px] text-[#737373] tabular-nums dark:text-[#a8a8a8]">
                ID: {room.id} · {list.length} online
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              aria-label="Share room to World Chat"
              onClick={shareToWorld}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-black transition-colors hover:bg-[#f5f5f5] active:scale-95 dark:text-white dark:hover:bg-[#1a1a1a]"
            >
              <Share2 className="h-[18px] w-[18px]" />
            </button>
            <button
              aria-label="Room options"
              onClick={() => setMoreOpen(true)}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-black transition-colors hover:bg-[#f5f5f5] active:scale-95 dark:text-white dark:hover:bg-[#1a1a1a]"
            >
              <MoreVertical className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable Stage Body */}
      <div className="relative z-10 mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col overflow-y-auto px-4 pt-3 pb-24 no-scrollbar">
        {/* Compact Rocket Level Progress Bar */}
        <div className="mb-3 flex items-center gap-3 rounded-xl border border-[#dbdbdb] bg-[#fafafa] px-3 py-2 dark:border-[#262626] dark:bg-[#121212]">
          <Rocket className="h-4 w-4 shrink-0 text-amber-500" />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2 text-[11px] font-medium">
              <span className="text-black dark:text-white">Rocket Lv.{level}</span>
              <span className="font-mono text-[#737373] tabular-nums dark:text-[#a8a8a8]">
                {left
                  ? `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`
                  : 'Starts on first gift'}{' '}
                · {((left ? room.rocket_spend : 0) / 1e6).toFixed(2)}M / {goal / 1e6}M
              </span>
            </div>
            <progress className="ms-progress block" value={left ? room.rocket_spend : 0} max={goal} />
          </div>
        </div>

        {/* Hero Host Spotlight Seat */}
        <div className="flex flex-col items-center justify-center py-3 overflow-visible">
          {heroMember ? (
            <SeatAvatar m={heroMember} size="lg" label="Host" />
          ) : (
            <button
              onClick={() => act('seat', 1)}
              className="flex cursor-pointer flex-col items-center gap-1.5 transition-transform active:scale-95"
            >
              <span className="flex h-20 w-20 items-center justify-center rounded-full border border-[#dbdbdb] bg-[#f5f5f5] text-[#737373] dark:border-[#262626] dark:bg-[#1a1a1a] dark:text-[#a8a8a8]">
                <Mic className="h-7 w-7" />
              </span>
              <span className="text-xs font-semibold text-black dark:text-white">Host</span>
            </button>
          )}
        </div>

        {/* 4-Column Circular Mic Seats Grid (click any empty seat to switch/change seat!) */}
        <div className="grid grid-cols-4 gap-x-2 gap-y-4 py-2 overflow-visible">
          {gridSeatNumbers.map(seatNo => {
            const m = list.find(x => x.seat === seatNo)
            return m ? (
              <SeatAvatar key={seatNo} m={m} label={m.p?.name || String(seatNo)} />
            ) : (
              <button
                key={seatNo}
                onClick={() => act('seat', seatNo)}
                className="mx-auto flex cursor-pointer flex-col items-center gap-1 transition-transform active:scale-95"
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-full border border-[#dbdbdb] bg-[#f5f5f5] text-[#737373] transition-colors hover:border-[#0095f6] hover:text-[#0095f6] dark:border-[#262626] dark:bg-[#1a1a1a] dark:text-[#a8a8a8] dark:hover:border-[#0095f6] dark:hover:text-[#0095f6]">
                  <Mic className="h-5 w-5" />
                </span>
                <span className="font-mono text-xs text-[#737373] tabular-nums dark:text-[#a8a8a8]">
                  {seatNo}
                </span>
              </button>
            )
          })}
        </div>

        {/* Spectators Row */}
        {list.some(m => !m.seat) && (
          <div className="mt-2 flex items-center gap-2 overflow-x-auto no-scrollbar border-t border-[#efefef] pt-3 dark:border-[#262626]">
            <span className="shrink-0 text-[11px] font-medium text-[#737373] dark:text-[#a8a8a8]">
              Listening ({list.filter(m => !m.seat).length})
            </span>
            {list
              .filter(m => !m.seat)
              .map(m => (
                <button
                  key={m.user_id}
                  onClick={() => setPick(m)}
                  className="relative flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center overflow-visible"
                >
                  <img
                    src={m.p?.avatar_url || '/logo.png'}
                    alt={m.p?.name || ''}
                    className="h-8 w-8 rounded-full border border-[#dbdbdb] object-cover dark:border-[#262626]"
                  />
                  <Frame badge={m.p?.equipped_frame} scale="scale-[1.55]" />
                </button>
              ))}
          </div>
        )}

        {/* Inline Status / Errors */}
        {(msg || status) && (
          <div className="mt-2 space-y-1">
            {status && <p className="ms-status py-1.5 text-center text-xs">{status}</p>}
            {msg && <p role="alert" className="ms-alert py-1.5 text-center text-xs">{msg}</p>}
          </div>
        )}

        {/* Live Room Chat Stream */}
        <div className="mt-3 flex min-h-[150px] flex-1 flex-col border-t border-[#efefef] pt-3 dark:border-[#262626]">
          <RoomChat me={me} id={id} compact showInput={false} />
        </div>
      </div>

      {/* Exact Bottom Chat + Gift + Exit Bar matching design spec */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#dbdbdb] bg-white px-3 py-2.5 pb-safe dark:border-[#262626] dark:bg-black">
        <form onSubmit={sendChat} className="mx-auto flex max-w-2xl items-center gap-2">
          <div className="relative flex-1">
            <input
              className="field min-h-[42px] rounded-full pr-10"
              maxLength={300}
              placeholder="Type a message..."
              value={chatText}
              onChange={e => setChatText(e.target.value)}
            />
            {chatText.trim() && (
              <button
                type="submit"
                aria-label="Send message"
                className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-[#0095f6] text-white"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            aria-label="Open gifts"
            onClick={() => openGiftFor()}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-pink-500 text-white shadow-sm transition-transform hover:bg-pink-600 active:scale-90"
          >
            <Gift className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Exit room"
            onClick={leaveRoom}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#dbdbdb] text-rose-500 transition-colors hover:bg-rose-500/10 active:scale-90 dark:border-[#262626]"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </form>
      </div>

      {/* Tap-User Action Sheet (Gift / Profile / Follow / Host Mute-Kick-Ban) */}
      {pick && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 backdrop-blur-[2px] anim-fade-in">
          <div className="ms-glass-strong w-full max-w-md space-y-4 p-5 anim-sheet-up">
            <div className="flex items-center gap-3">
              <div className="relative h-14 w-14 shrink-0 overflow-visible">
                <img
                  src={pick.p?.avatar_url || '/logo.png'}
                  alt=""
                  className="h-14 w-14 rounded-full border border-[#dbdbdb] object-cover dark:border-[#262626]"
                />
                <Frame badge={pick.p?.equipped_frame} scale="scale-[1.6]" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-base font-semibold text-black dark:text-white">
                  {pick.p?.name || 'User'}
                </h3>
                <p className="font-mono text-xs text-[#737373] dark:text-[#a8a8a8]">
                  Lv.{pick.p?.level ?? 1}
                  {pick.seat ? ` · Seat ${pick.seat}` : ' · Listening'}
                </p>
              </div>
              <button
                aria-label="Close"
                onClick={() => setPick(undefined)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#737373] hover:bg-[#f5f5f5] dark:text-[#a8a8a8] dark:hover:bg-[#262626]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {pick.user_id !== me.id && (
                <button className="btn" onClick={() => openGiftFor(pick.user_id)}>
                  <Gift className="h-4 w-4" />
                  Send Gift
                </button>
              )}
              <button
                className="btn-ghost"
                onClick={() => {
                  setView(pick.user_id)
                  setPick(undefined)
                }}
              >
                View Profile
              </button>
            </div>

            {pick.user_id !== me.id && (
              <div className="flex flex-wrap gap-2">
                <button
                  className="btn-sm"
                  onClick={async () => {
                    const { error } = await db.from('follows').insert({ followee: pick.user_id })
                    setStatus(error ? 'Already following' : 'Followed')
                    setPick(undefined)
                  }}
                >
                  <UserPlus className="h-3.5 w-3.5 text-[#0095f6]" />
                  Follow
                </button>
                {owner &&
                  ['mute', 'kick', 'ban'].map(a => {
                    const ModIcon = a === 'mute' ? MicOff : a === 'kick' ? UserX : Ban
                    return (
                      <button
                        key={a}
                        className={
                          a === 'ban'
                            ? 'btn-danger min-h-[36px] rounded-lg px-3 py-1.5 text-xs capitalize'
                            : 'btn-sm capitalize'
                        }
                        onClick={() => {
                          act(a, null, pick.user_id)
                          setPick(undefined)
                        }}
                      >
                        <ModIcon className="h-3.5 w-3.5" />
                        {a}
                      </button>
                    )
                  })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Visual Gift Bottom Sheet */}
      {giftOpen && (
        <>
          <button
            aria-label="Close gift sheet"
            onClick={() => setGiftOpen(false)}
            className="fixed inset-0 z-50 cursor-pointer bg-black/50 backdrop-blur-[2px] anim-fade-in"
          />
          <div className="fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-lg rounded-t-3xl border-t border-[#dbdbdb] bg-white px-4 pt-2.5 pb-6 shadow-2xl dark:border-[#262626] dark:bg-[#121212] anim-sheet-up">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#dbdbdb] dark:bg-[#363636]" />

            <div className="mb-3 flex items-center gap-3 overflow-x-auto no-scrollbar rounded-2xl border border-[#dbdbdb] bg-[#fafafa] px-3 py-2.5 dark:border-[#262626] dark:bg-[#1a1a1a]">
              {recipients.length === 0 ? (
                <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">
                  Invite a friend to send gifts
                </p>
              ) : (
                recipients.map(r => {
                  const active = selectedRecipient?.user_id === r.user_id
                  return (
                    <button
                      key={r.user_id}
                      onClick={() => setGiftTo(r.user_id)}
                      className="flex shrink-0 cursor-pointer flex-col items-center gap-1 transition-transform active:scale-95"
                    >
                      <span className="relative">
                        <img
                          src={r.p?.avatar_url || '/logo.png'}
                          alt={r.p?.name || ''}
                          className={`h-11 w-11 rounded-full object-cover ${
                            active ? 'ring-2 ring-[#0095f6]' : 'opacity-75 ring-1 ring-[#dbdbdb] dark:ring-[#363636]'
                          }`}
                        />
                        {active && (
                          <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#0095f6] text-white">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        )}
                      </span>
                      <span className="max-w-14 truncate text-[10px] font-medium text-black dark:text-white">
                        {r.p?.name || 'User'}
                      </span>
                    </button>
                  )
                })
              )}
            </div>

            <div className="grid max-h-[38vh] grid-cols-4 gap-2 overflow-y-auto pb-2 no-scrollbar">
              {Object.entries(GIFTS).map(([v, label]) => {
                const active = giftAmount === v
                const meta = GIFT_META[v] || { label }
                return (
                  <button
                    key={v}
                    onClick={() => setGiftAmount(v)}
                    className={`relative flex cursor-pointer flex-col items-center gap-1 rounded-2xl border p-2 transition-all active:scale-95 ${
                      active
                        ? 'border-[#0095f6] bg-[#0095f6]/10'
                        : 'border-[#dbdbdb] bg-[#fafafa] hover:bg-[#efefef] dark:border-[#262626] dark:bg-[#1a1a1a] dark:hover:bg-[#262626]'
                    }`}
                  >
                    <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-black/50 text-white">
                      <Play className="h-2.5 w-2.5 fill-current" />
                    </span>
                    <div className="h-12 w-full overflow-hidden rounded-xl bg-black/90">
                      <GiftThumb amount={v} />
                    </div>
                    <p className="w-full truncate text-center text-[11px] font-semibold text-black dark:text-white">
                      {meta.label}
                    </p>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-amber-500 tabular-nums">
                      <Coins className="h-2.5 w-2.5" />
                      {label}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="mt-3 flex items-center justify-between gap-3 rounded-full border border-[#dbdbdb] bg-[#fafafa] p-1.5 pl-3.5 dark:border-[#262626] dark:bg-[#1a1a1a]">
              <div className="flex min-w-0 items-center gap-2">
                <Coins className="h-4 w-4 shrink-0 text-amber-500" />
                <span className="truncate font-mono text-xs font-semibold text-black tabular-nums dark:text-white">
                  {Number(me.coins).toLocaleString('en-IN')}
                </span>
              </div>
              <button
                disabled={!selectedRecipient || sendingGift}
                onClick={sendGift}
                className="flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[#0095f6] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#1877f2] active:scale-95 disabled:opacity-45"
              >
                <Gift className="h-4 w-4" />
                {sendingGift ? 'Sending…' : `Send ${GIFTS[giftAmount]}`}
              </button>
            </div>
          </div>
        </>
      )}

      {/* Room Options Sheet (Sound toggle, Seat info, Invite, Share, Leave) */}
      {moreOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 backdrop-blur-[2px] anim-fade-in">
          <div className="ms-glass-strong w-full max-w-md space-y-3 p-5 anim-sheet-up">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-black dark:text-white">Room Controls</h3>
              <button
                aria-label="Close"
                onClick={() => setMoreOpen(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#737373] hover:bg-[#f5f5f5] dark:text-[#a8a8a8] dark:hover:bg-[#262626]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {mine?.seat && (
              <p className="ms-status text-center text-xs">
                You are on seat {mine.seat}
                {mine.muted ? ' · muted by host' : ''}
              </p>
            )}
            <button
              className="btn-ghost w-full"
              onClick={() => {
                offRef.current = !off
                audio.current?.querySelectorAll('audio').forEach(a => (a.muted = !off))
                setOff(!off)
                setMoreOpen(false)
              }}
            >
              {off ? <Volume2 className="h-4 w-4 text-[#0095f6]" /> : <VolumeX className="h-4 w-4" />}
              {off ? 'Turn Sound On' : 'Turn Sound Off'}
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                className="btn-sm min-h-[42px]"
                onClick={() => {
                  inviteFriends()
                  setMoreOpen(false)
                }}
              >
                <UserPlus className="h-4 w-4 text-[#0095f6]" />
                Invite Friends
              </button>
              <button
                className="btn-sm min-h-[42px]"
                onClick={() => {
                  shareToWorld()
                  setMoreOpen(false)
                }}
              >
                <Sparkles className="h-4 w-4 text-[#0095f6]" />
                World Chat
              </button>
            </div>
            <button
              className="btn-danger w-full"
              onClick={() => {
                setMoreOpen(false)
                leaveRoom()
              }}
            >
              <LogOut className="h-4 w-4" />
              Leave Room
            </button>
          </div>
        </div>
      )}

      {/* Inspect Profile Modal */}
      {view && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 backdrop-blur-[2px] sm:items-center anim-fade-in">
          <div className="ms-glass-strong max-h-[88dvh] w-full max-w-md overflow-y-auto p-4 anim-sheet-up">
            <Profile me={me} id={view} close={() => setView(undefined)} />
          </div>
        </div>
      )}

      <div ref={audio} />
      {queue[0] && (
        <Overlay
          key={queue[0].id}
          src={clip(queue[0])}
          muted={off}
          done={() => setQueue(q => q.slice(1))}
        />
      )}
    </section>
  )
}
