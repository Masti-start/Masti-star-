import React, { useEffect, useRef, useState } from 'react'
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

  if (!room) return <p>Loading room…</p>
  const seats = room.level >= 5 ? 15 : room.level >= 4 ? 13 : 10
  const left = Math.max(0, Math.floor((new Date(room.rocket_ends || 0).getTime() - now) / 1000))
  const level = left ? room.rocket_level : 1
  const goal = [1, 3, 4, 5, 6][level - 1] * 1e6
  const owner = room.owner === me.id
  const mine = list.find(m => m.user_id === me.id)

  const Face = ({ m }) => (
    <button onClick={() => setPick(m)} className="flex flex-col items-center text-xs">
      <span className="relative">
        <img
          src={m.p?.avatar_url || '/logo.png'}
          alt=""
          className={`h-14 w-14 rounded-full object-cover ring-2 ${
            talk.includes(m.user_id) ? 'animate-pulse ring-4 ring-emerald-400' : 'ring-[#ffc52e]'
          }`}
        />
        <Frame badge={m.p?.equipped_frame} />
      </span>
      <span className="max-w-16 truncate">
        {m.muted ? '🔇 ' : ''}
        {m.p?.name || 'User'}
      </span>
      <span>Lv {m.p?.level ?? 1}</span>
    </button>
  )

  return (
    <section className="space-y-3">
      <div className="flex justify-between">
        <div>
          <h2 className="text-xl font-bold">{room.name}</h2>
          <p>
            ID {room.id}, room level {room.level}
          </p>
        </div>
        <button
          onClick={async () => {
            await act('leave')
            exit()
          }}
        >
          Exit
        </button>
      </div>
      <div className="rounded-xl bg-white/10 p-3">
        🚀 Rocket {level}: {((left ? room.rocket_spend : 0) / 1e6).toFixed(2)}M of {goal / 1e6}M
        <progress className="block w-full" value={left ? room.rocket_spend : 0} max={goal} />
        {left
          ? `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')} left`
          : 'The first gift starts the 59:59 timer'}
      </div>
      <div className="grid grid-cols-5 gap-3">
        {Array.from({ length: seats }, (_, i) => {
          const m = list.find(x => x.seat === i + 1)
          return m ? (
            <Face key={i} m={m} />
          ) : (
            <button
              key={i}
              onClick={() => act('seat', i + 1)}
              className="h-14 w-14 rounded-full border border-dashed border-white/40"
            >
              {i + 1}
            </button>
          )
        })}
      </div>
      <p>Spectators</p>
      <div className="flex flex-wrap gap-3">
        {list
          .filter(m => !m.seat)
          .map(m => (
            <Face key={m.user_id} m={m} />
          ))}
      </div>
      <button
        className="btn"
        onClick={() => {
          offRef.current = !off
          audio.current?.querySelectorAll('audio').forEach(a => (a.muted = !off))
          setOff(!off)
        }}
      >
        {off ? 'Turn sound on' : 'Turn sound off'}
      </button>
      {mine?.seat && (
        <p>
          You are on seat {mine.seat}
          {mine.muted ? ', muted by the host' : ''}
        </p>
      )}
      {pick && pick.user_id !== me.id && (
        <div className="space-y-2 rounded-xl bg-white/10 p-3">
          <p>
            Gift {pick.p?.name || 'User'}{' '}
            <button className="underline" onClick={() => setView(pick.user_id)}>
              Inspect
            </button>
          </p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(GIFTS).map(([v, label]) => (
              <button
                key={v}
                className="rounded-lg bg-white/15 px-3 py-2"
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
          {owner &&
            ['mute', 'kick', 'ban'].map(a => (
              <button
                key={a}
                className="mr-4 capitalize"
                onClick={() => {
                  act(a, null, pick.user_id)
                  setPick(undefined)
                }}
              >
                {a}
              </button>
            ))}
          <button
            className="mr-4"
            onClick={async () => {
              const { error } = await db.from('follows').insert({ followee: pick.user_id })
              setMsg(error ? 'Already following' : 'Followed')
            }}
          >
            Follow
          </button>
          <button onClick={() => setPick(undefined)}>Close</button>
        </div>
      )}
      {view && <Profile me={me} id={view} close={() => setView(undefined)} />}
      <RoomChat me={me} id={id} />
      <p role="alert">{msg}</p>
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
