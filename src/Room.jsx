import React, { useEffect, useRef, useState } from 'react'
import {
  Armchair,
  Ban,
  Check,
  Coins,
  Crown,
  Gift,
  Home,
  LogOut,
  MessageCircle,
  MicOff,
  Play,
  Rocket,
  Share2,
  Sparkles,
  Trophy,
  UserPlus,
  UserX,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { Room as LiveRoom, RoomEvent } from 'livekit-client'
import { Country } from 'country-state-city'
import { db } from './supabase'
import Profile from './Profile'
import { RoomChat } from './social'
import { GIFTS, GIFT_META, clip, Overlay, Frame, url } from './media'

function GiftThumb({ amount }) {
  const [ok, setOk] = useState(true)
  const src = url(`gift_${amount}`)
  if (!src || !ok) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-fuchsia-600/35 via-purple-700/35 to-amber-500/30">
        <Gift className="h-7 w-7 text-amber-300" />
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
  const [chatInputOpen, setChatInputOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)

  const live = useRef(null)
  const audio = useRef(null)
  const offRef = useRef(false)

  const sync = target => db.functions.invoke('livekit-token', { body: { room: id, target } })

  const load = async () => {
    const [r, m] = await Promise.all([
      db.from('rooms').select('*').eq('id', id).single(),
      db
        .from('room_members')
        .select('*, p:profiles(name,avatar_url,level,equipped_frame,country)')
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
      <div className="ms-room-stage fixed inset-0 z-30 flex flex-col justify-center gap-5 p-6">
        <div className="ms-skeleton mx-auto h-10 w-56 rounded-full" />
        <div className="ms-skeleton mx-auto h-20 w-20 rounded-full" />
        <div className="mx-auto grid w-full max-w-sm grid-cols-4 gap-4">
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
  const hostFlag = Country.getCountryByCode((hostMember?.p?.country || '').toUpperCase())?.flag || ''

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
      setStatus(`Sent ${GIFTS[giftAmount]} gift to ${selectedRecipient.p?.name || 'user'}!`)
      setTimeout(() => setStatus(''), 2500)
      setGiftOpen(false)
    }
  }

  const inviteFriends = async () => {
    const { error } = await db.rpc('invite_friends', { p_room: id })
    setStatus(error ? '' : 'Invited your friends!')
    if (error) setMsg(error.message)
    setTimeout(() => setStatus(''), 2500)
  }

  const shareToWorld = async () => {
    const { error } = await db.rpc('world_post', { p_text: `Join my room ${id}`, p_room: id })
    setStatus(error ? '' : 'Shared in World Chat!')
    if (error) setMsg(error.message)
    setTimeout(() => setStatus(''), 2500)
  }

  const SeatAvatar = ({ m, size = 'md', label }) => {
    const speaking = talk.includes(m.user_id)
    const dim = size === 'lg' ? 'h-20 w-20' : 'h-14 w-14'
    const frameScale = size === 'lg' ? 'scale-[1.9]' : 'scale-[1.85]'
    return (
      <button
        onClick={() => setPick(m)}
        className="group flex cursor-pointer flex-col items-center gap-1.5 overflow-visible text-center transition-transform duration-150 active:scale-95"
      >
        <span className={`relative flex ${dim} items-center justify-center overflow-visible`}>
          <img
            src={m.p?.avatar_url || '/logo.png'}
            alt={m.p?.name || 'Member'}
            className={`relative z-0 ${dim} rounded-full object-cover transition-all duration-150 ${
              speaking
                ? 'scale-105 ring-[3px] ring-emerald-400 shadow-[0_0_22px_rgba(52,211,153,0.75)]'
                : size === 'lg'
                  ? 'ring-[2.5px] ring-amber-300 shadow-[0_0_24px_-4px_rgba(251,191,36,0.65)]'
                  : 'ring-[1.5px] ring-amber-300/80'
            }`}
          />
          <Frame badge={m.p?.equipped_frame} scale={frameScale} />
          {m.muted && (
            <span className="absolute -bottom-0.5 -right-0.5 z-20 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-white shadow ring-2 ring-[#0a0416]">
              <MicOff className="h-3 w-3" />
            </span>
          )}
        </span>
        <span className="max-w-20 truncate text-[11px] font-semibold text-white ms-text-crisp flex items-center gap-1">
          {size === 'lg' && <Home className="h-3 w-3 shrink-0 text-sky-400" />}
          <span className="truncate">{m.p?.name || 'User'}</span>
        </span>
        {label ? (
          <span className="font-mono text-[10px] font-medium text-amber-200/85 tabular-nums">
            {label}
          </span>
        ) : (
          <span className="font-mono text-[10px] font-medium text-white/60 tabular-nums">
            Lv.{m.p?.level ?? 1}
          </span>
        )}
      </button>
    )
  }

  // Seat 1 is hero host spotlight if occupied by host, otherwise hostMember or seat 1
  const seatOne = list.find(x => x.seat === 1)
  const heroMember = seatOne || hostMember
  const gridSeatNumbers = Array.from({ length: seats }, (_, i) => i + 1).filter(n => n > 1)

  return (
    <section className="ms-room-stage fixed inset-0 z-30 flex flex-col overflow-hidden anim-fade-in">
      {/* Top Capsule Header Bar */}
      <div className="relative z-20 flex items-center justify-between gap-2 px-3 pt-3 pb-2 sm:mx-auto sm:w-full sm:max-w-2xl">
        <div className="flex min-w-0 items-center gap-2 rounded-full border border-white/15 bg-black/45 p-1 pr-2 backdrop-blur-md">
          <div className="relative h-10 w-10 shrink-0 overflow-visible">
            <img
              src={hostMember?.p?.avatar_url || '/logo.png'}
              alt={room.name}
              className="h-10 w-10 rounded-full object-cover ring-2 ring-amber-300/80"
            />
          </div>
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-extrabold leading-tight text-white ms-text-crisp">
              {room.name}
            </p>
            <div className="flex items-center gap-1.5 font-mono text-[10px] text-white/75 tabular-nums">
              <span>ID:{room.id}</span>
              {hostFlag && <span>{hostFlag}</span>}
              <span className="inline-flex items-center gap-0.5 text-amber-300">
                <Users className="h-2.5 w-2.5" />
                {list.length}
              </span>
            </div>
          </div>
          <button
            aria-label="Invite friends"
            onClick={inviteFriends}
            className="ml-1 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-md transition-transform active:scale-90"
          >
            <UserPlus className="h-4 w-4" />
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            aria-label="Share room to World Chat"
            onClick={shareToWorld}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/45 text-emerald-300 backdrop-blur-md transition-transform hover:bg-white/15 active:scale-90"
          >
            <Share2 className="h-4 w-4" />
          </button>
          <button
            aria-label="Exit room"
            onClick={async () => {
              await act('leave')
              exit()
            }}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-rose-400/35 bg-rose-500/25 text-rose-100 backdrop-blur-md transition-transform hover:bg-rose-500/40 active:scale-90"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Compact Rocket Trophy & Progress Strip */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-3 pb-2 sm:mx-auto sm:w-full sm:max-w-2xl">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-bold text-pink-200 backdrop-blur-sm">
            <Trophy className="h-3.5 w-3.5 text-pink-300" />
            <span className="font-mono tabular-nums">{((left ? room.rocket_spend : 0) / 1e6).toFixed(2)}M</span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-bold text-amber-200 backdrop-blur-sm">
            <Crown className="h-3.5 w-3.5 text-amber-400" />
            Lv.{room.level}
          </span>
        </div>

        <button
          onClick={() => openGiftFor()}
          className="flex cursor-pointer items-center gap-2 rounded-full border border-amber-300/40 bg-gradient-to-r from-[#3b0764]/80 to-[#78350f]/80 px-2.5 py-1 text-[11px] font-bold text-amber-100 backdrop-blur-sm transition-transform active:scale-95"
        >
          <Rocket className="h-3.5 w-3.5 text-amber-300" />
          <span className="font-mono tabular-nums">
            Lv.{level} · {left ? `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}` : 'Start'}
          </span>
          <span className="h-1.5 w-10 overflow-hidden rounded-full bg-white/15">
            <span
              className="block h-full rounded-full bg-gradient-to-r from-amber-300 to-pink-400"
              style={{ width: `${Math.min(100, ((left ? room.rocket_spend : 0) / goal) * 100)}%` }}
            />
          </span>
        </button>
      </div>

      {/* Main Stage Content (Hero Host Seat + 4-Col Royal Seats + Translucent Chat Feed) */}
      <div className="relative z-10 mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col overflow-y-auto px-3 pt-2 pb-24 no-scrollbar">
        {/* Hero Host Spotlight Seat */}
        <div className="flex flex-col items-center justify-center py-3 overflow-visible">
          {heroMember ? (
            <SeatAvatar m={heroMember} size="lg" label={mine?.user_id === heroMember.user_id ? 'On Stage' : 'Host Seat'} />
          ) : (
            <button
              onClick={() => act('seat', 1)}
              className="flex cursor-pointer flex-col items-center gap-1.5 transition-transform active:scale-95"
            >
              <span className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-amber-300/75 bg-gradient-to-b from-[#172554]/80 to-[#0f172a]/90 shadow-[0_0_24px_-4px_rgba(251,191,36,0.45)]">
                <Armchair className="h-8 w-8 text-amber-300" />
              </span>
              <span className="text-xs font-semibold text-white/80">Host Seat</span>
            </button>
          )}
        </div>

        {/* 4-Column Royal Mic Seat Grid */}
        <div className="grid grid-cols-4 gap-x-2 gap-y-5 px-1 py-2 overflow-visible">
          {gridSeatNumbers.map(seatNo => {
            const m = list.find(x => x.seat === seatNo)
            return m ? (
              <SeatAvatar key={seatNo} m={m} label={`No. ${seatNo}`} />
            ) : (
              <button
                key={seatNo}
                onClick={() => act('seat', seatNo)}
                className="group mx-auto flex cursor-pointer flex-col items-center gap-1.5 transition-transform duration-150 active:scale-95"
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-full border border-amber-300/65 bg-gradient-to-b from-[#1e3a8a]/55 via-[#172554]/70 to-[#0c1433]/85 shadow-[0_4px_14px_-4px_rgba(30,58,138,0.8)] transition-all group-hover:border-amber-200 group-hover:from-blue-600/60">
                  <Armchair className="h-6 w-6 text-amber-200/90" />
                </span>
                <span className="font-mono text-[11px] font-medium text-white/80 ms-text-crisp">
                  No. {seatNo}
                </span>
              </button>
            )
          })}
        </div>

        {/* Spectators Strip */}
        {list.some(m => !m.seat) && (
          <div className="mt-2 flex items-center gap-2 overflow-x-auto no-scrollbar rounded-2xl bg-black/25 px-3 py-2 backdrop-blur-sm">
            <span className="shrink-0 font-mono text-[10px] font-semibold text-white/60">
              Audience ({list.filter(m => !m.seat).length})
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
                    className="h-8 w-8 rounded-full object-cover ring-1 ring-white/40"
                  />
                  <Frame badge={m.p?.equipped_frame} scale="scale-[1.7]" />
                </button>
              ))}
          </div>
        )}

        {/* Inline Feedback Toasts */}
        {(msg || status) && (
          <div className="mt-2 space-y-1">
            {status && <p className="ms-status py-1.5 text-center text-xs">{status}</p>}
            {msg && <p role="alert" className="ms-alert py-1.5 text-center text-xs">{msg}</p>}
          </div>
        )}

        {/* Live Translucent Room Chat Feed */}
        <div className="mt-4 flex min-h-[160px] flex-1 flex-col">
          <RoomChat me={me} id={id} compact showInput={chatInputOpen} />
        </div>
      </div>

      {/* Floating 5-Icon Bottom Room Toolbar (matching Screenshot 4) */}
      <div className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md">
        <div className="flex h-14 items-center justify-around rounded-full border border-white/15 bg-[#120826]/88 px-3 shadow-[0_14px_38px_rgba(0,0,0,0.8)] backdrop-blur-xl">
          <button
            aria-label="Toggle chat input"
            onClick={() => setChatInputOpen(v => !v)}
            className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-90 ${
              chatInputOpen ? 'bg-teal-400/25 text-teal-200' : 'text-teal-300 hover:bg-white/10'
            }`}
          >
            <MessageCircle className="h-6 w-6" />
          </button>

          <button
            aria-label={off ? 'Turn sound on' : 'Turn sound off'}
            onClick={() => {
              offRef.current = !off
              audio.current?.querySelectorAll('audio').forEach(a => (a.muted = !off))
              setOff(!off)
            }}
            className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-90 ${
              off ? 'bg-rose-500/25 text-rose-300' : 'text-pink-300 hover:bg-white/10'
            }`}
          >
            {off ? <VolumeX className="h-6 w-6" /> : <Volume2 className="h-6 w-6" />}
          </button>

          <button
            aria-label="Open gifts"
            onClick={() => openGiftFor()}
            className="flex h-12 w-12 -translate-y-1 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-pink-300 via-rose-400 to-amber-400 text-[#2d0736] shadow-[0_8px_24px_-4px_rgba(244,114,182,0.8)] ring-2 ring-white/40 transition-transform hover:scale-105 active:scale-90"
          >
            <Gift className="h-6 w-6" />
          </button>

          <button
            aria-label="Invite friends"
            onClick={inviteFriends}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-fuchsia-300 transition-transform hover:bg-white/10 active:scale-90"
          >
            <UserPlus className="h-6 w-6" />
          </button>

          <button
            aria-label="More room options"
            onClick={() => setMoreOpen(true)}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-amber-200 transition-transform hover:bg-white/10 active:scale-90"
          >
            <Sparkles className="h-6 w-6" />
          </button>
        </div>
      </div>

      {/* Tap-User Action Sheet */}
      {pick && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 backdrop-blur-sm anim-fade-in">
          <div className="ms-glass-strong w-full max-w-md space-y-4 p-5 anim-sheet-up">
            <div className="flex items-center gap-3">
              <div className="relative h-14 w-14 shrink-0 overflow-visible">
                <img
                  src={pick.p?.avatar_url || '/logo.png'}
                  alt=""
                  className="h-14 w-14 rounded-full object-cover ring-2 ring-amber-400"
                />
                <Frame badge={pick.p?.equipped_frame} scale="scale-[1.75]" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="truncate font-display text-lg font-bold text-white">
                  {pick.p?.name || 'User'}
                </h3>
                <p className="font-mono text-xs text-amber-200/80">
                  Lv.{pick.p?.level ?? 1}
                  {pick.seat ? ` · Seat ${pick.seat}` : ' · Audience'}
                </p>
              </div>
              <button
                aria-label="Close"
                onClick={() => setPick(undefined)}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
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
                    setStatus(error ? 'Already following' : 'Followed!')
                    setPick(undefined)
                  }}
                >
                  <UserPlus className="h-3.5 w-3.5 text-amber-300" />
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
                            ? 'btn-danger min-h-[36px] rounded-xl px-3 py-1.5 text-xs capitalize'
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

      {/* Visual Gift Bottom Sheet (Screenshot 5) */}
      {giftOpen && (
        <>
          <button
            aria-label="Close gift sheet"
            onClick={() => setGiftOpen(false)}
            className="fixed inset-0 z-50 cursor-pointer bg-black/55 backdrop-blur-[2px] anim-fade-in"
          />
          <div className="fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-lg rounded-t-3xl border-t border-white/15 bg-[#1a0d2e]/96 px-4 pt-2.5 pb-5 shadow-[0_-18px_50px_rgba(0,0,0,0.85)] backdrop-blur-xl anim-sheet-up">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/25" />

            {/* Recipient Selector Row */}
            <div className="mb-3 flex items-center gap-3 overflow-x-auto no-scrollbar rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
              {recipients.length === 0 ? (
                <p className="text-xs text-white/60">Invite a friend to send gifts</p>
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
                            active
                              ? 'ring-2 ring-cyan-300 shadow-[0_0_12px_rgba(103,232,249,0.7)]'
                              : 'ring-1 ring-white/25 opacity-80'
                          }`}
                        />
                        {active && (
                          <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-cyan-300 text-[#0c2444]">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        )}
                      </span>
                      <span className="max-w-14 truncate text-[10px] font-semibold text-white/90">
                        {r.p?.name || 'User'}
                      </span>
                    </button>
                  )
                })
              )}
            </div>

            {/* 4-Column Visual Gift Card Grid */}
            <div className="grid max-h-[38vh] grid-cols-4 gap-2 overflow-y-auto pr-0.5 pb-2 no-scrollbar">
              {Object.entries(GIFTS).map(([v, label]) => {
                const active = giftAmount === v
                const meta = GIFT_META[v] || { label }
                return (
                  <button
                    key={v}
                    onClick={() => setGiftAmount(v)}
                    className={`relative flex cursor-pointer flex-col items-center gap-1 rounded-2xl border p-2 transition-all duration-150 active:scale-95 ${
                      active
                        ? 'border-amber-300 bg-gradient-to-b from-amber-400/25 via-fuchsia-500/20 to-[#140926] shadow-[0_0_18px_-4px_rgba(251,191,36,0.75)]'
                        : 'border-white/10 bg-white/[0.04] hover:border-white/25 hover:bg-white/[0.08]'
                    }`}
                  >
                    <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-black/50 text-emerald-300">
                      <Play className="h-2.5 w-2.5 fill-current" />
                    </span>
                    <div className="h-14 w-full overflow-hidden rounded-xl">
                      <GiftThumb amount={v} />
                    </div>
                    <p className="truncate w-full text-center font-display text-[11px] font-bold text-white">
                      {meta.label}
                    </p>
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300 tabular-nums">
                      <Coins className="h-2.5 w-2.5" />
                      {label}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Bottom Balance & Send Bar */}
            <div className="mt-3 flex items-center justify-between gap-3 rounded-full border border-white/10 bg-black/40 p-1.5 pl-3">
              <div className="flex min-w-0 items-center gap-2">
                <Coins className="h-4 w-4 shrink-0 text-amber-400" />
                <span className="truncate font-mono text-xs font-bold text-amber-200 tabular-nums">
                  {Number(me.coins).toLocaleString('en-IN')}
                </span>
              </div>
              <button
                disabled={!selectedRecipient || sendingGift}
                onClick={sendGift}
                className="flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 px-6 font-display text-sm font-extrabold text-[#2b0938] shadow-lg shadow-amber-500/35 transition-transform hover:brightness-105 active:scale-95 disabled:opacity-45"
              >
                <Gift className="h-4 w-4" />
                {sendingGift ? 'Sending…' : `Send ${GIFTS[giftAmount]}`}
              </button>
            </div>
          </div>
        </>
      )}

      {/* More Options Drawer */}
      {moreOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 backdrop-blur-sm anim-fade-in">
          <div className="ms-glass-strong w-full max-w-md space-y-3 p-5 anim-sheet-up">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-white">Room Controls</h3>
              <button
                aria-label="Close"
                onClick={() => setMoreOpen(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"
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
            <div className="grid grid-cols-2 gap-2.5">
              <button
                className="btn-sm min-h-[44px]"
                onClick={() => {
                  inviteFriends()
                  setMoreOpen(false)
                }}
              >
                <UserPlus className="h-4 w-4 text-amber-300" />
                Invite friends
              </button>
              <button
                className="btn-sm min-h-[44px]"
                onClick={() => {
                  shareToWorld()
                  setMoreOpen(false)
                }}
              >
                <Sparkles className="h-4 w-4 text-amber-300" />
                World Chat
              </button>
            </div>
            <button
              className="btn-danger w-full"
              onClick={async () => {
                setMoreOpen(false)
                await act('leave')
                exit()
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
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center anim-fade-in">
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
