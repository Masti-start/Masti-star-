import React, { useEffect, useRef, useState } from 'react'
import {
  Ban,
  Gift,
  LogOut,
  Mic,
  MicOff,
  Rocket,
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
import { GIFTS, clip, Overlay, Frame } from './media'

export default function Room({ me, id, seat: autoSeat, exit }) {
  const [room, setRoom] = useState()
  const [list, setList] = useState([])
  const [talk, setTalk] = useState([])
  const [pick, setPick] = useState()
  const [view, setView] = useState()
  const [queue, setQueue] = useState([])
  const [off, setOff] = useState(false)
  const [msg, setMsg] = useState('')
  const [now, setNow] = useState(Date.now())
  const live = useRef(null)
  const audio = useRef(null)
  const offRef = useRef(false)

  const sync = target => db.functions.invoke('livekit-token', { body: { room: id, target } })

  const load = async () => {
    const [r, m] = await Promise.all([
      db.from('rooms').select('*').eq('id', id).single(),
      db.from('room_members').select('*, p:profiles(name,avatar_url,level,equipped_frame)').eq('room_id', id),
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
      <div className="ms-glass space-y-3 p-5">
        <div className="ms-skeleton h-6 w-1/2" />
        <div className="ms-skeleton h-16 w-full" />
        <div className="grid grid-cols-5 gap-3">
          {Array.from({ length: 10 }).map((_, i) => (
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

  const Face = ({ m }) => {
    const speaking = talk.includes(m.user_id)
    return (
      <button
        onClick={() => setPick(m)}
        className="flex cursor-pointer flex-col items-center gap-1 text-center transition-transform duration-150 active:scale-95"
      >
        <span className="relative flex h-14 w-14 items-center justify-center">
          <img
            src={m.p?.avatar_url || '/logo.png'}
            alt=""
            className={`relative z-0 h-14 w-14 rounded-full object-cover transition-all duration-150 ${
              speaking
                ? 'scale-105 ring-[3px] ring-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.65)]'
                : 'ring-2 ring-[#ffc52e]/70'
            }`}
          />
          <Frame badge={m.p?.equipped_frame} />
          {m.muted && (
            <span className="absolute -bottom-0.5 -right-0.5 z-20 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-white shadow">
              <MicOff className="h-3 w-3" />
            </span>
          )}
        </span>
        <span className="max-w-16 truncate text-[11px] font-semibold text-white">
          {m.p?.name || 'User'}
        </span>
        <span className="font-mono text-[10px] font-medium text-amber-200/80 tabular-nums">
          Lv {m.p?.level ?? 1}
        </span>
      </button>
    )
  }

  return (
    <section className="space-y-4 anim-fade-up">
      {/* Room Header */}
      <div className="ms-glass flex items-center justify-between gap-3 p-4">
        <div className="min-w-0">
          <h2 className="truncate font-display text-lg font-bold text-white">{room.name}</h2>
          <p className="font-mono text-xs text-slate-300/85 tabular-nums">
            ID {room.id} · Room Lv {room.level}
          </p>
        </div>
        <button
          className="btn-danger shrink-0 px-3.5 text-xs"
          onClick={async () => {
            await act('leave')
            exit()
          }}
        >
          <LogOut className="h-3.5 w-3.5" />
          Exit
        </button>
      </div>

      {/* Rocket Progress Card */}
      <div className="ms-gold-card space-y-2 p-4">
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="flex items-center gap-2 font-display font-bold text-white">
            <Rocket className="h-4 w-4 text-[#ffd452]" />
            Rocket Level {level}
          </span>
          <span className="font-mono text-xs font-semibold text-[#ffd452] tabular-nums">
            {((left ? room.rocket_spend : 0) / 1e6).toFixed(2)}M / {goal / 1e6}M
          </span>
        </div>
        <progress className="ms-progress block" value={left ? room.rocket_spend : 0} max={goal} />
        <p className="font-mono text-[11px] text-amber-100/80 tabular-nums">
          {left
            ? `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')} remaining`
            : 'The first gift starts the 59:59 timer'}
        </p>
      </div>

      {/* Voice Seat Stage */}
      <div className="ms-glass space-y-4 p-4">
        <div className="grid grid-cols-5 gap-x-2 gap-y-4">
          {Array.from({ length: seats }, (_, i) => {
            const m = list.find(x => x.seat === i + 1)
            return m ? (
              <Face key={i} m={m} />
            ) : (
              <button
                key={i}
                onClick={() => act('seat', i + 1)}
                className="mx-auto flex h-14 w-14 cursor-pointer flex-col items-center justify-center rounded-full border border-dashed border-white/30 bg-white/[0.04] font-mono text-xs font-semibold text-slate-300 transition-all duration-150 hover:border-[#ffc52e]/60 hover:bg-[#ffc52e]/10 hover:text-[#ffd452] active:scale-95"
              >
                <Mic className="h-3.5 w-3.5 opacity-60" />
                <span className="text-[10px]">{i + 1}</span>
              </button>
            )
          })}
        </div>

        {/* Spectators */}
        <div className="border-t border-white/[0.08] pt-3">
          <p className="mb-2.5 text-xs font-medium text-slate-400">
            Spectators · {list.filter(m => !m.seat).length}
          </p>
          <div className="flex flex-wrap gap-3">
            {list
              .filter(m => !m.seat)
              .map(m => (
                <Face key={m.user_id} m={m} />
              ))}
          </div>
        </div>
      </div>

      {/* Sound Controls & Seat Indicator */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          className={off ? 'btn-ghost flex-1' : 'btn flex-1'}
          onClick={() => {
            offRef.current = !off
            audio.current?.querySelectorAll('audio').forEach(a => (a.muted = !off))
            setOff(!off)
          }}
        >
          {off ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          {off ? 'Turn sound on' : 'Turn sound off'}
        </button>
      </div>

      {mine?.seat && (
        <div className="ms-status text-center">
          You are on seat {mine.seat}
          {mine.muted ? ' · muted by the host' : ''}
        </div>
      )}

      {/* Selected User Gift / Moderation Drawer */}
      {pick && pick.user_id !== me.id && (
        <div className="ms-glass-strong space-y-3 border-[#ffc52e]/30 p-4 anim-scale-in">
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <Gift className="h-4 w-4 shrink-0 text-[#ffd452]" />
              <p className="truncate font-display text-sm font-bold text-white">
                Gift {pick.p?.name || 'User'}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button className="btn-sm" onClick={() => setView(pick.user_id)}>
                Inspect
              </button>
              <button
                aria-label="Close"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
                onClick={() => setPick(undefined)}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {Object.entries(GIFTS).map(([v, label]) => (
              <button
                key={v}
                className="cursor-pointer rounded-xl border border-[#ffc52e]/25 bg-gradient-to-b from-[#ffc52e]/15 to-[#f59e0b]/10 px-2 py-2.5 font-display text-xs font-bold text-[#ffd452] transition-all duration-150 hover:border-[#ffc52e]/60 hover:bg-[#ffc52e]/25 active:scale-95"
                onClick={async () => {
                  const { error } = await db.rpc('send_gift', {
                    p_room: id,
                    p_to: pick.user_id,
                    p_amount: +v,
                  })
                  setMsg(error?.message || '')
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              className="btn-sm"
              onClick={async () => {
                const { error } = await db.from('follows').insert({ followee: pick.user_id })
                setMsg(error ? 'Already following' : 'Followed')
              }}
            >
              <UserPlus className="h-3.5 w-3.5 text-[#ffd452]" />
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
        </div>
      )}

      {view && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center anim-fade-in">
          <div className="ms-glass-strong max-h-[88dvh] w-full max-w-md overflow-y-auto p-4 anim-sheet-up">
            <Profile me={me} id={view} close={() => setView(undefined)} />
          </div>
        </div>
      )}

      <RoomChat me={me} id={id} />
      <p role="alert" className="ms-alert">
        {msg}
      </p>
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
