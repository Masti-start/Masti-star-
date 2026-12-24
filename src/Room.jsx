import React, { memo, useCallback, useEffect, useRef, useState } from 'react'
import {
  Ban,
  Check,
  Coins,
  Crown,
  Gamepad2,
  Gift,
  LayoutGrid,
  Lock,
  LogOut,
  MessageCircle,
  Mic,
  MicOff,
  Play,
  Plus,
  Rocket,
  Send,
  Settings,
  Share2,
  Smile,
  Sparkles,
  Trash2,
  Trophy,
  UserPlus,
  UserX,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { Room as LiveRoom, RoomEvent } from 'livekit-client'
import { Country } from 'country-state-city'
import { db } from './supabase'
import Profile from './Profile'
import Games from './Games'
import MicPermissionPanel from './MicPermission'
import { RoomChat } from './social'
import { GAME_ASSETS } from './gameAssets'
import { LevelBadge, RoomGift3D } from './GameIcons'
import { GoldBalancePill, emitCoinAnim } from './CoinFX'
import { ChromaVideo, GIFTS, GIFT_META, clip, Overlay, Frame, url, useAssetsVersion } from './media'

const ROCKET_REWARDS = ['100K', '200K', '300K', '500K', '5M']
const ROCKET_GOALS = [1, 3, 4, 5, 6]

const useRocketClock = rocketEnds => {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!rocketEnds) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [rocketEnds])
  return Math.max(0, Math.floor((new Date(rocketEnds || 0).getTime() - now) / 1000))
}

const fmtClock = secs =>
  `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`

// Stable memoized top-level seat component so timers/chat never unmount & glitch Frame animations!
const SeatAvatar = memo(function SeatAvatar({ m, speaking, size = 'md', label, onPick }) {
  const dim = size === 'lg' ? 'h-20 w-20' : 'h-[60px] w-[60px]'
  const hasFrame = !!m.p?.equipped_frame
  return (
    <button
      onClick={() => onPick(m)}
      className="flex cursor-pointer flex-col items-center gap-1.5 overflow-visible text-center transition-transform active:scale-95"
    >
      <span className={`relative flex ${dim} items-center justify-center overflow-visible`}>
        {/* Live concentric sound-wave ripple rings when talking (visible even with Frame!) */}
        {speaking && (
          <>
            <span aria-hidden="true" className="ms-speak-wave z-[1]" />
            <span aria-hidden="true" className="ms-speak-wave-2 z-[1]" />
          </>
        )}
        <img
          src={m.p?.avatar_url || '/logo.png'}
          alt={m.p?.name || 'Member'}
          className={`relative z-[2] ${dim} rounded-full object-cover transition-all ${
            speaking
              ? 'ring-[3px] ring-emerald-400 shadow-[0_0_24px_rgba(52,211,153,0.9)]'
              : hasFrame
                ? 'ring-1 ring-white/25'
                : size === 'lg'
                  ? 'ring-2 ring-[#facc15] shadow-[0_0_18px_rgba(250,204,21,0.45)]'
                  : 'ring-[1.5px] ring-amber-300/70'
          }`}
        />
        <Frame
          dark
          badge={m.p?.equipped_frame}
          sizeClass={size === 'lg' ? 'h-[148%] w-[148%]' : 'h-[142%] w-[142%]'}
        />
        {/* Animated 3-bar audio equalizer pill when speaking */}
        {speaking && (
          <span
            aria-hidden="true"
            className="absolute -bottom-1.5 left-1/2 z-[25] flex -translate-x-1/2 items-end gap-[2px] rounded-full border border-emerald-300/70 bg-[#052e22]/95 px-2 py-1 shadow-[0_0_12px_rgba(52,211,153,0.75)]"
          >
            <span className="ms-eq-bar" style={{ animationDelay: '0ms' }} />
            <span className="ms-eq-bar" style={{ animationDelay: '180ms' }} />
            <span className="ms-eq-bar" style={{ animationDelay: '340ms' }} />
          </span>
        )}
        {size === 'lg' && !speaking && (
          <span className="absolute -bottom-1 -right-1 z-20 flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-b from-[#fde047] to-[#d97706] text-[#2c1200] shadow ring-2 ring-[#06040b]">
            <Crown className="h-3.5 w-3.5" />
          </span>
        )}
        {m.muted && (
          <span className="absolute -bottom-0.5 -right-0.5 z-20 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-white shadow ring-2 ring-[#06040b]">
            <MicOff className="h-3 w-3" />
          </span>
        )}
      </span>
      <span className="relative z-20 max-w-20 truncate text-xs font-bold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
        {label || m.p?.name || 'User'}
      </span>
      <span className="relative z-20 inline-flex items-center gap-0.5 rounded-full bg-pink-500/25 px-1.5 py-[1px] font-mono text-[10px] font-bold text-pink-100 tabular-nums backdrop-blur-sm">
        Lv.{m.p?.level ?? 1}
      </span>
    </button>
  )
})

// Isolated 1-second timer header row so the voice room & animations never re-render every second
const RocketStatsRow = memo(function RocketStatsRow({ rocketEnds, rocketLevel, rocketSpend, onOpen }) {
  const left = useRocketClock(rocketEnds)
  const level = left ? rocketLevel || 1 : 1
  const goal = (ROCKET_GOALS[level - 1] || 1) * 1e6
  return (
    <div className="mx-auto mt-2 flex max-w-2xl items-center justify-between gap-2">
      <button
        onClick={onOpen}
        className="flex cursor-pointer items-center gap-2 rounded-full border border-amber-300/30 bg-black/45 px-2.5 py-1 backdrop-blur-md active:scale-95"
      >
        <Trophy className="h-3.5 w-3.5 text-pink-300" />
        <span className="font-mono text-[11px] font-bold text-white tabular-nums">
          {((left ? rocketSpend : 0) / 1e6).toFixed(2)}M / {goal / 1e6}M
        </span>
      </button>
      <button
        onClick={onOpen}
        className="flex cursor-pointer items-center gap-1.5 rounded-full border border-emerald-400/30 bg-black/45 px-2.5 py-1 text-[11px] font-bold text-emerald-300 backdrop-blur-md active:scale-95"
      >
        <Rocket className="h-3.5 w-3.5 text-amber-300" />
        <span className="font-mono tabular-nums">
          Lv.{level} · {left ? fmtClock(left) : 'Ready'}
        </span>
      </button>
    </div>
  )
})

const RocketProgressBar = memo(function RocketProgressBar({ rocketEnds, rocketLevel, rocketSpend }) {
  const left = useRocketClock(rocketEnds)
  const level = left ? rocketLevel || 1 : 1
  const goal = (ROCKET_GOALS[level - 1] || 1) * 1e6
  return <progress className="ms-progress block" value={left ? rocketSpend || 0 : 0} max={goal} />
})

// Floating live Rocket video hovering in the bottom-right corner above the dock
const FloatingRocket = memo(function FloatingRocket({ rocketEnds, rocketLevel, rocketSpend, onOpen }) {
  useAssetsVersion()
  const left = useRocketClock(rocketEnds)
  const level = left ? rocketLevel || 1 : 1
  const goal = (ROCKET_GOALS[level - 1] || 1) * 1e6
  const spend = left ? rocketSpend || 0 : 0
  const src = url(`rocket_${level}`)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [src])

  return (
    <button
      aria-label={`Open Level ${level} Rocket`}
      onClick={onOpen}
      className="fixed bottom-[82px] right-2.5 z-30 flex cursor-pointer flex-col items-center gap-0.5 transition-transform hover:scale-105 active:scale-95 anim-float"
    >
      <div className="relative flex h-24 w-24 items-center justify-center">
        <div className="pointer-events-none absolute inset-2 rounded-full bg-amber-500/25 blur-xl" />
        {src && !failed ? (
          <ChromaVideo
            src={src}
            maxSize={220}
            threshold={14}
            softness={64}
            darkBackdrop
            onError={() => setFailed(true)}
            className="relative z-10 h-full w-full object-contain drop-shadow-[0_6px_14px_rgba(251,191,36,0.55)]"
          />
        ) : (
          <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-full border-2 border-amber-300/80 bg-gradient-to-br from-rose-600 via-orange-500 to-amber-400 text-white shadow-[0_0_24px_rgba(251,146,60,0.65)]">
            <Rocket className="h-7 w-7 -rotate-45" />
          </div>
        )}
      </div>
      <span className="-mt-1 rounded-full border border-amber-300/60 bg-[#1a0d2e]/90 px-2 py-0.5 font-mono text-[10px] font-bold text-[#fde047] shadow backdrop-blur-md tabular-nums">
        {left ? `Lv.${level} · ${fmtClock(left)}` : `${(spend / 1e6).toFixed(1)}/${goal / 1e6}M`}
      </span>
    </button>
  )
})

function RocketSheet({ room, onClose, onSendGift }) {
  useAssetsVersion()
  const left = useRocketClock(room.rocket_ends)
  const activeLevel = left ? room.rocket_level || 1 : 1
  const [previewLevel, setPreviewLevel] = useState(activeLevel)
  const goal = (ROCKET_GOALS[activeLevel - 1] || 1) * 1e6
  const spend = left ? room.rocket_spend || 0 : 0
  const previewSrc = url(`rocket_${previewLevel}`)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [previewSrc])

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-[3px] sm:items-center anim-fade-in">
      <div className="ms-dark-sheet w-full max-w-md space-y-4 p-5 pb-7 sm:rounded-[30px] sm:pb-5 anim-sheet-up">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Rocket className="h-5 w-5 text-[#fde047]" />
            <h3 className="font-display text-lg font-bold text-white">
              Room Rocket · Lv.{activeLevel}
            </h3>
          </div>
          <button
            aria-label="Close rocket panel"
            onClick={onClose}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative mx-auto flex h-44 w-full items-center justify-center overflow-hidden rounded-3xl border border-amber-300/35 bg-black">
          {previewSrc && !failed ? (
            <ChromaVideo
              src={previewSrc}
              maxSize={320}
              threshold={14}
              softness={64}
              darkBackdrop
              onError={() => setFailed(true)}
              className="relative z-10 h-40 w-40 object-contain"
            />
          ) : (
            <Rocket className="relative z-10 h-16 w-16 -rotate-45 text-amber-300" />
          )}
          <span className="absolute right-3 top-3 rounded-full bg-amber-400/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#fde047]">
            Reward: {ROCKET_REWARDS[previewLevel - 1]} coins
          </span>
        </div>

        <div className="grid grid-cols-5 gap-1.5">
          {[1, 2, 3, 4, 5].map(lv => (
            <button
              key={lv}
              onClick={() => setPreviewLevel(lv)}
              className={`cursor-pointer rounded-full py-1.5 font-mono text-xs font-bold transition-all ${
                previewLevel === lv
                  ? 'bg-gradient-to-r from-amber-300 to-amber-500 text-[#2c1200] shadow'
                  : 'border border-white/15 bg-white/5 text-white/75'
              }`}
            >
              Lv.{lv}
            </button>
          ))}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-white/80">
            <span className="font-mono tabular-nums">
              {(spend / 1e6).toFixed(2)}M / {goal / 1e6}M coins
            </span>
            <span className="font-mono text-emerald-300 tabular-nums">
              {left ? `Ends in ${fmtClock(left)}` : 'Ready to launch'}
            </span>
          </div>
          <progress className="ms-progress block" value={spend} max={goal} />
          <p className="text-[11px] text-white/60">
            Seated members earn <strong className="text-[#fde047]">{ROCKET_REWARDS[activeLevel - 1]}</strong> coins when Level {activeLevel} rocket launches!
          </p>
        </div>

        <button className="btn" onClick={onSendGift}>
          <Gift className="h-4 w-4" />
          Send Gift to Boost Rocket
        </button>
      </div>
    </div>
  )
}

function GiftThumb({ amount }) {
  useAssetsVersion()
  const [ok, setOk] = useState(true)
  const src = url(`gift_${amount}`)
  if (!src || !ok) {
    return (
      <div className="flex h-full w-full items-center justify-center rounded-xl bg-black text-pink-300">
        <Gift className="h-6 w-6" />
      </div>
    )
  }
  return (
    <ChromaVideo
      src={src}
      maxSize={140}
      threshold={16}
      softness={60}
      darkBackdrop
      onError={() => setOk(false)}
      className="h-full w-full object-contain"
    />
  )
}

export default function Room({
  me,
  id,
  seat: autoSeat,
  exit,
  themeFx,
  incomingInvite,
  onClearInvite,
  onBalanceChange,
}) {
  const [room, setRoom] = useState()
  const [list, setList] = useState([])
  const [talk, setTalk] = useState([])
  const [selfTalk, setSelfTalk] = useState(false)
  const [pick, setPick] = useState()
  const [view, setView] = useState()
  const [queue, setQueue] = useState([])
  const [off, setOff] = useState(false)
  const [micMuted, setMicMuted] = useState(false)
  const [msg, setMsg] = useState('')
  const [status, setStatus] = useState('')
  const [giftOpen, setGiftOpen] = useState(false)
  const [giftTo, setGiftTo] = useState()
  const [giftAmount, setGiftAmount] = useState('5000')
  const [sendingGift, setSendingGift] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [gamesOpen, setGamesOpen] = useState(false)
  const [rocketOpen, setRocketOpen] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [chatText, setChatText] = useState('')
  const [confirmDeleteRoom, setConfirmDeleteRoom] = useState(false)
  const [deletingRoom, setDeletingRoom] = useState(false)

  const live = useRef(null)
  const audio = useRef(null)
  const offRef = useRef(false)
  const micMutedRef = useRef(false)
  const seatBusyRef = useRef(false)
  const selfEntryQueuedRef = useRef(false)
  const lastGiftEventAtRef = useRef(0)

  useEffect(() => {
    if (incomingInvite) setGamesOpen(true)
  }, [incomingInvite])

  useEffect(() => {
    micMutedRef.current = micMuted
    if (micMuted) setSelfTalk(false)
  }, [micMuted])

  const handlePickMember = useCallback(m => setPick(m), [])
  const openRocketSheet = useCallback(() => setRocketOpen(true), [])

  const sync = target => db.functions.invoke('livekit-token', { body: { room: id, target } })

  const load = async () => {
    let [r, m] = await Promise.all([
      db.from('rooms').select('*, host:profiles!rooms_owner_fkey(country)').eq('id', id).single(),
      db
        .from('room_members')
        .select('*, p:profiles(name,avatar_url,level,equipped_frame)')
        .eq('room_id', id),
    ])
    if (!r.data) {
      r = await db.from('rooms').select('*').eq('id', id).single()
    }
    if (r.data) setRoom(r.data)
    if (m.data) {
      setList(m.data)
      if (!m.data.some(x => x.user_id === me.id)) exit()
    }
    return { roomData: r.data, members: m.data || [] }
  }

  // Instant 0ms optimistic seat switching + non-blocking background LiveKit permission sync
  const act = async (action, seat, target, roomOwnerId = room?.owner) => {
    if (action === 'seat') {
      if (seat === 1 && roomOwnerId && roomOwnerId !== me.id) {
        setMsg('Seat 1 is reserved for the room host only')
        return
      }
      if (seatBusyRef.current) return
      seatBusyRef.current = true
      setMsg('')
      let snapshot = null
      setList(prev => {
        snapshot = prev
        if (prev.some(x => x.user_id === me.id)) {
          return prev.map(x => (x.user_id === me.id ? { ...x, seat } : x))
        }
        return [
          ...prev,
          {
            user_id: me.id,
            room_id: id,
            seat,
            muted: false,
            p: {
              name: me.name,
              avatar_url: me.avatar_url,
              level: me.level || 1,
              equipped_frame: me.equipped_frame,
            },
          },
        ]
      })

      try {
        const { error } = await db.rpc('room_action', {
          p_room: id,
          p_action: 'seat',
          p_seat: seat,
          p_target: target,
        })
        if (error) {
          if (snapshot) setList(snapshot)
          setMsg(error.message)
          return
        }
        // Refresh LiveKit publish permission in background so UI never freezes waiting for edge fn
        sync(target || me.id)
          .then(() => mic())
          .catch(() => {})
        load()
      } finally {
        seatBusyRef.current = false
      }
      return
    }

    const { error } = await db.rpc('room_action', {
      p_room: id,
      p_action: action,
      p_seat: seat,
      p_target: target,
    })
    setMsg(error?.message || '')
    if (error) return
    if (action !== 'beat' && action !== 'leave') {
      sync(target || me.id).catch(() => {})
      load()
    }
  }

  const mic = () => {
    const p = live.current?.localParticipant
    const allowed = !!p?.permissions?.canPublish
    p?.setMicrophoneEnabled(allowed && !micMutedRef.current).catch(() =>
      setMsg('Allow microphone access to speak')
    )
  }

  const toggleMyMic = async () => {
    const p = live.current?.localParticipant
    if (!p?.permissions?.canPublish) {
      setMsg('Take a mic seat first to speak')
      return
    }
    const next = !micMuted
    setMicMuted(next)
    micMutedRef.current = next
    if (next) setSelfTalk(false)
    await p.setMicrophoneEnabled(!next).catch(() => {})
  }

  useEffect(() => {
    const lk = (live.current = new LiveRoom())
    let meterTimer = 0
    let audioCtx = null
    let analyser = null
    let sourceNode = null
    let attachedTrackSid = null
    let lastLoud = 0

    const stopMeter = () => {
      if (meterTimer) clearInterval(meterTimer)
      meterTimer = 0
      try {
        sourceNode?.disconnect()
      } catch {}
      sourceNode = null
      analyser = null
      attachedTrackSid = null
    }

    const startLocalMicMeter = () => {
      try {
        const pub = [...lk.localParticipant.audioTrackPublications.values()][0]
        const mediaTrack = pub?.track?.mediaStreamTrack
        if (!mediaTrack || pub.trackSid === attachedTrackSid) return
        stopMeter()
        attachedTrackSid = pub.trackSid
        const AC = window.AudioContext || window.webkitAudioContext
        if (!AC) return
        if (!audioCtx) audioCtx = new AC()
        const stream = new MediaStream([mediaTrack])
        sourceNode = audioCtx.createMediaStreamSource(stream)
        analyser = audioCtx.createAnalyser()
        analyser.fftSize = 256
        sourceNode.connect(analyser)
        const buf = new Uint8Array(analyser.frequencyBinCount)
        meterTimer = window.setInterval(() => {
          if (micMutedRef.current || !analyser) {
            setSelfTalk(false)
            return
          }
          if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {})
          analyser.getByteFrequencyData(buf)
          let sum = 0
          for (let i = 0; i < buf.length; i++) sum += buf[i]
          const avg = sum / buf.length
          if (avg > 14) {
            lastLoud = Date.now()
            setSelfTalk(true)
          } else if (Date.now() - lastLoud > 450) {
            setSelfTalk(false)
          }
        }, 120)
      } catch {}
    }

    lk.on(RoomEvent.TrackSubscribed, t => {
      if (t.kind === 'audio') {
        const el = t.attach()
        el.muted = offRef.current
        audio.current?.append(el)
      }
    })
      .on(RoomEvent.TrackUnsubscribed, t => t.detach().forEach(el => el.remove()))
      .on(RoomEvent.ActiveSpeakersChanged, s => setTalk(s.map(p => p.identity)))
      .on(RoomEvent.LocalTrackPublished, () => startLocalMicMeter())
      .on(RoomEvent.LocalTrackUnpublished, () => {
        stopMeter()
        setSelfTalk(false)
      })
      .on(RoomEvent.ParticipantPermissionsChanged, (_, p) => {
        if (p === lk.localParticipant) mic()
      })

    const ch = db
      .channel(`room-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_members' }, load)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${id}` }, load)
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'rooms', filter: `id=eq.${id}` }, () => exit())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'room_events', filter: `room_id=eq.${id}` }, e => {
        const ev = e.new
        if (ev?.kind === 'entry' && ev?.data?.user === me.id && selfEntryQueuedRef.current) return
        if (ev?.kind === 'gift') lastGiftEventAtRef.current = Date.now()
        setQueue(q => [...q, ev])
      })
      .subscribe(s => {
        if (s === 'SUBSCRIBED') {
          db.rpc('announce_entry', { p_room: id }).then(() => {}, () => {})
        }
      })

    // Play the user's own entrance animation immediately on room join (even on quick re-entry!)
    const myEntryBadge = me.equipped_entry || me.badge
    if (myEntryBadge && url(`entry_${myEntryBadge}`) && !selfEntryQueuedRef.current) {
      selfEntryQueuedRef.current = true
      setQueue(q => [
        ...q,
        {
          id: `self-entry-${id}-${Date.now()}`,
          kind: 'entry',
          data: { badge: myEntryBadge, user: me.id, name: me.name },
        },
      ])
    }

    ;(async () => {
      const { roomData, members } = await load()
      if (autoSeat) {
        const maxSeats = roomData?.level >= 5 ? 15 : roomData?.level >= 4 ? 13 : 10
        const startSeat = roomData?.owner === me.id ? 1 : 2
        const free = Array.from({ length: maxSeats }, (_, i) => i + 1)
          .filter(n => n >= startSeat)
          .find(n => !members.some(m => m.seat === n))
        if (free) act('seat', free, undefined, roomData?.owner)
      }
      const { data, error } = await sync()
      if (error || !data?.url || !data?.token) return setMsg('Voice is not available right now')
      await lk.connect(data.url, data.token)
      await lk.startAudio()
      mic()
      startLocalMicMeter()
    })().catch(e => setMsg(e.message))

    const beat = setInterval(() => act('beat'), 30000)
    return () => {
      clearInterval(beat)
      stopMeter()
      audioCtx?.close?.().catch(() => {})
      db.removeChannel(ch)
      lk.disconnect()
    }
  }, [id])

  if (!room) {
    return (
      <div className="ms-room-stage fixed inset-0 z-30 flex flex-col items-center justify-center gap-5 p-6">
        <div className="h-20 w-20 animate-pulse rounded-full bg-white/10" />
        <div className="grid w-full max-w-sm grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="mx-auto h-14 w-14 animate-pulse rounded-full bg-white/10" />
          ))}
        </div>
      </div>
    )
  }

  const seats = room.level >= 5 ? 15 : room.level >= 4 ? 13 : 10
  const owner = room.owner === me.id
  const mine = list.find(m => m.user_id === me.id)
  const hostMember = list.find(m => m.user_id === room.owner)
  const hostFlag = Country.getCountryByCode(room.host?.country || '')?.flag
  const themeSrc = url('theme')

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
      const sentAmt = +giftAmount
      const sentAt = Date.now()
      emitCoinAnim({ delta: -sentAmt, label: `Gift to ${selectedRecipient.p?.name || 'user'}` })
      onBalanceChange?.()
      setStatus(`Sent ${GIFTS[giftAmount]} gift to ${selectedRecipient.p?.name || 'user'}`)
      setTimeout(() => setStatus(''), 2500)
      setGiftOpen(false)
      // Fallback: if realtime lags or is blocked, still play the transparent gift animation locally!
      setTimeout(() => {
        if (lastGiftEventAtRef.current < sentAt && url(`gift_${sentAmt}`)) {
          setQueue(q => [
            ...q,
            {
              id: `local-gift-${sentAt}`,
              kind: 'gift',
              data: { amount: sentAmt, to: selectedRecipient.p?.name || 'user' },
            },
          ])
        }
      }, 400)
    }
  }

  const sendChat = async e => {
    e?.preventDefault()
    if (!chatText.trim()) return
    const { error } = await db
      .from('room_messages')
      .insert({ room_id: id, name: me.name, text: chatText.trim() })
    if (error) setMsg(error.message)
    else {
      setChatText('')
      setChatOpen(false)
    }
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

  const deleteCurrentRoom = async () => {
    if (!owner || deletingRoom) return
    setDeletingRoom(true)
    setMsg('')
    try {
      let { error } = await db.rpc('delete_room', { p_room: id })
      if (error) {
        const direct = await db.from('rooms').delete().eq('id', id).eq('owner', me.id)
        if (direct.error) {
          setMsg(error.message || direct.error.message || 'Could not delete room')
          setDeletingRoom(false)
          return
        }
      }
      window.dispatchEvent(new Event('ms-room-changed'))
      live.current?.disconnect()
      exit()
    } catch (e) {
      setMsg(e.message || 'Could not delete room')
      setDeletingRoom(false)
    }
  }

  const seatOne = list.find(x => x.seat === 1)
  const heroMember = seatOne || hostMember
  const gridSeatNumbers = Array.from({ length: seats }, (_, i) => i + 1).filter(n => n > 1)

  return (
    <section className="ms-room-stage fixed inset-0 z-30 flex flex-col overflow-hidden anim-fade-in">
      {/* Live Theme Video FX layer (sits clearly visible over backdrop, never blocks taps!) */}
      {themeFx && themeSrc && (
        <video
          src={themeSrc}
          muted
          loop
          autoPlay
          playsInline
          aria-hidden="true"
          className="ms-theme-over opacity-55"
        />
      )}

      {/* Capsule Top Header matching Party BD Dark Room Screenshot */}
      <header className="relative z-20 px-3 pt-3 pb-1.5">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 rounded-full border border-white/15 bg-white/10 p-1 pr-2.5 backdrop-blur-xl">
            <img
              src={heroMember?.p?.avatar_url || '/logo.png'}
              alt={room.name}
              className="h-10 w-10 shrink-0 rounded-full border border-amber-300/70 object-cover"
            />
            <div className="min-w-0">
              <h2 className="truncate font-display text-sm font-bold leading-tight text-white">
                {room.name}
              </h2>
              <p className="truncate font-mono text-[10px] text-white/80 tabular-nums">
                ID: {room.id} {hostFlag || ''} · <span className="text-amber-300 font-bold">{list.length}</span>
              </p>
            </div>
            <button
              aria-label="Invite friends"
              onClick={inviteFriends}
              className="ml-1 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white shadow active:scale-90"
            >
              <Plus className="h-4 w-4 stroke-[2.8]" />
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              aria-label="Room settings"
              onClick={() => setMoreOpen(true)}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/10 text-fuchsia-200 backdrop-blur-md active:scale-90"
            >
              <Settings className="h-4 w-4" />
            </button>
            <button
              aria-label="Share room to World Chat"
              onClick={shareToWorld}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/10 text-teal-300 backdrop-blur-md active:scale-90"
            >
              <Share2 className="h-4 w-4" />
            </button>
            <button
              aria-label="Leave room"
              onClick={leaveRoom}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-pink-400/35 bg-pink-500/20 text-pink-200 backdrop-blur-md active:scale-90"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Second Row: Gold Balance + Trophy Score + Rocket Progress Badge */}
        <div className="mx-auto mt-1.5 flex max-w-2xl items-center justify-end px-1">
          <GoldBalancePill dark coins={me.coins} onClick={onBalanceChange} />
        </div>
        <RocketStatsRow
          rocketEnds={room.rocket_ends}
          rocketLevel={room.rocket_level}
          rocketSpend={room.rocket_spend}
          onOpen={openRocketSheet}
        />
      </header>

      {/* Scrollable Dark Cosmic Stage Body */}
      <div className="relative z-20 mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col overflow-y-auto px-3 pt-4 pb-32 no-scrollbar">
        {/* Centered Hero Host Seat */}
        <div className="flex flex-col items-center justify-center py-2.5 overflow-visible">
          {heroMember ? (
            <SeatAvatar
              m={heroMember}
              speaking={talk.includes(heroMember.user_id) || (heroMember.user_id === me.id && selfTalk)}
              size="lg"
              label={heroMember.p?.name || 'Host'}
              onPick={handlePickMember}
            />
          ) : (
            <button
              onClick={() => act('seat', 1)}
              className="relative flex cursor-pointer flex-col items-center gap-1.5 transition-transform active:scale-95"
            >
              <span className="relative flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-2 border-[#facc15]/80 bg-black shadow-[0_0_22px_rgba(250,204,21,0.3)]">
                <img
                  src={GAME_ASSETS.royalSeat}
                  alt="Host seat"
                  className="h-full w-full object-contain mix-blend-screen"
                />
                {!owner && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-[#fde047]">
                    <Lock className="h-6 w-6" />
                  </span>
                )}
              </span>
              <span className="text-xs font-bold text-[#fde047]">
                {owner ? 'Host Seat' : 'Host Only'}
              </span>
            </button>
          )}
        </div>

        {/* 4-Column Royal Velvet Throne Seats (Click any seat to switch/sit!) */}
        <div className="grid grid-cols-4 gap-x-2 gap-y-4 pt-2 pb-2 overflow-visible">
          {gridSeatNumbers.map(seatNo => {
            const m = list.find(x => x.seat === seatNo)
            return m ? (
              <SeatAvatar
                key={`seat-${seatNo}`}
                m={m}
                speaking={talk.includes(m.user_id) || (m.user_id === me.id && selfTalk)}
                label={m.p?.name || `No. ${seatNo}`}
                onPick={handlePickMember}
              />
            ) : (
              <button
                key={`seat-${seatNo}`}
                onClick={() => act('seat', seatNo)}
                className="mx-auto flex cursor-pointer flex-col items-center gap-1 transition-transform active:scale-95"
              >
                <span className="flex h-[60px] w-[60px] items-center justify-center overflow-hidden rounded-full border-[1.5px] border-amber-300/75 bg-black shadow-[0_0_14px_rgba(251,191,36,0.25)] transition-all hover:border-[#facc15] hover:shadow-[0_0_20px_rgba(250,204,21,0.55)]">
                  <img
                    src={GAME_ASSETS.royalSeat}
                    alt={`Seat ${seatNo}`}
                    className="h-[52px] w-[52px] object-contain mix-blend-screen"
                  />
                </span>
                <span className="font-mono text-[11px] font-semibold text-white/85 tabular-nums">
                  No. {seatNo - 1}
                </span>
              </button>
            )
          })}
        </div>

        {/* Rocket Progress Micro Bar */}
        <div className="mt-2 px-2">
          <RocketProgressBar
            rocketEnds={room.rocket_ends}
            rocketLevel={room.rocket_level}
            rocketSpend={room.rocket_spend}
          />
        </div>

        {/* Listening Row */}
        {list.some(m => !m.seat) && (
          <div className="mt-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar border-t border-white/10 pt-2.5">
            <span className="shrink-0 text-[11px] font-semibold text-white/65">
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
                    className="h-8 w-8 rounded-full border border-white/25 object-cover"
                  />
                  <Frame dark badge={m.p?.equipped_frame} sizeClass="h-[145%] w-[145%]" />
                </button>
              ))}
          </div>
        )}

        {/* Inline Status / Errors */}
        {(msg || status) && (
          <div className="mt-2 space-y-1">
            {status && (
              <p className="rounded-xl bg-emerald-500/20 px-3 py-1.5 text-center text-xs font-semibold text-emerald-200">
                {status}
              </p>
            )}
            {msg && (
              <div role="alert" className="flex flex-wrap items-center justify-center gap-2 rounded-xl bg-rose-500/20 px-3 py-1.5 text-center text-xs font-semibold text-rose-200">
                <span>{msg}</span>
                {msg.toLowerCase().includes('microphone') && (
                  <button
                    onClick={() => setMoreOpen(true)}
                    className="cursor-pointer rounded-full bg-emerald-400 px-2.5 py-0.5 text-[11px] font-bold text-[#052e22]"
                  >
                    Turn On Mic
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Live Room Chat Stream */}
        <div className="mt-3 flex min-h-[140px] flex-1 flex-col pt-2">
          <RoomChat me={me} id={id} compact showInput={false} dark />
        </div>
      </div>

      {/* Inline Chat Composer Popup when Chat bubble is tapped */}
      {chatOpen && (
        <div className="fixed inset-x-3 bottom-24 z-40 mx-auto max-w-2xl anim-sheet-up">
          <form
            onSubmit={sendChat}
            className="flex items-center gap-2 rounded-full border border-white/20 bg-[#140c24]/95 p-1.5 pl-4 shadow-2xl backdrop-blur-xl"
          >
            <input
              autoFocus
              className="flex-1 bg-transparent text-sm text-white placeholder:text-white/50 focus:outline-none"
              maxLength={300}
              placeholder="Say something to the room..."
              value={chatText}
              onChange={e => setChatText(e.target.value)}
            />
            <button
              type="submit"
              disabled={!chatText.trim()}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-[#f472b6] to-[#ec4899] text-white disabled:opacity-45"
            >
              <Send className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Close chat box"
              onClick={() => setChatOpen(false)}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white/75"
            >
              <X className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Rounded Dark Pill Bottom Dock (exact Party BD Screenshot!) */}
      <div className="fixed inset-x-3 bottom-3 z-40 pb-safe">
        <div className="mx-auto flex h-[60px] max-w-md items-center justify-around rounded-full border border-white/20 bg-[#120d1d]/88 px-2 shadow-[0_14px_38px_rgba(0,0,0,0.65)] backdrop-blur-2xl">
          <button
            aria-label="Open chat"
            onClick={() => setChatOpen(v => !v)}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[#99f6e4]/20 text-[#5eead4] transition-transform active:scale-90"
          >
            <MessageCircle className="h-5 w-5" />
          </button>

          <button
            aria-label={off ? 'Turn sound on' : 'Mute speaker'}
            onClick={() => {
              offRef.current = !off
              audio.current?.querySelectorAll('audio').forEach(a => (a.muted = !off))
              setOff(!off)
            }}
            className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-90 ${
              off ? 'bg-rose-500/25 text-rose-300' : 'bg-pink-400/20 text-pink-300'
            }`}
          >
            {off ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>

          <button
            aria-label={micMuted ? 'Unmute mic' : 'Mute mic'}
            onClick={toggleMyMic}
            className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-90 ${
              micMuted ? 'bg-rose-500/25 text-rose-300' : 'bg-fuchsia-400/20 text-fuchsia-200'
            }`}
          >
            {micMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </button>

          <button
            aria-label="Send gift"
            onClick={() => openGiftFor()}
            className="flex h-12 w-12 -translate-y-1 cursor-pointer items-center justify-center rounded-full bg-gradient-to-b from-[#fbcfe8]/30 to-[#ec4899]/35 shadow-[0_0_20px_rgba(244,114,182,0.55)] ring-1 ring-pink-300/60 transition-transform active:scale-90"
          >
            <RoomGift3D className="h-8 w-8" />
          </button>

          <button
            aria-label="Share to World Chat"
            onClick={shareToWorld}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-amber-300/15 text-amber-200 transition-transform active:scale-90"
          >
            <Smile className="h-5 w-5" />
          </button>

          <button
            aria-label="Room tools & games"
            onClick={() => setMoreOpen(true)}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-teal-300/20 text-teal-200 transition-transform active:scale-90"
          >
            <LayoutGrid className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Tap-User Action Sheet (Gift / Profile / Follow / Host Mute-Kick-Ban) */}
      {pick && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px] anim-fade-in">
          <div className="ms-dark-sheet w-full max-w-md space-y-4 p-5 pb-7 anim-sheet-up">
            <div className="flex items-center gap-3">
              <div className="relative h-14 w-14 shrink-0 overflow-visible">
                <img
                  src={pick.p?.avatar_url || '/logo.png'}
                  alt=""
                  className="h-14 w-14 rounded-full border-2 border-amber-300 object-cover"
                />
                <Frame dark badge={pick.p?.equipped_frame} sizeClass="h-[144%] w-[144%]" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="truncate font-display text-lg font-bold text-white">
                  {pick.p?.name || 'User'}
                </h3>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-white/75">
                  <LevelBadge level={pick.p?.level ?? 1} size="xs" />
                  <span>{pick.seat ? `Seat ${pick.seat}` : 'Listening'}</span>
                </div>
              </div>
              <button
                aria-label="Close"
                onClick={() => setPick(undefined)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white"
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
                className="btn-ghost bg-white/10 border-white/20 text-white hover:bg-white/20"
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
                  className="btn-mint-sm"
                  onClick={async () => {
                    const { error } = await db.from('follows').insert({ followee: pick.user_id })
                    setStatus(error ? 'Already following' : 'Followed')
                    setPick(undefined)
                  }}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Follow
                </button>
                {owner &&
                  ['mute', 'kick', 'ban'].map(a => {
                    const ModIcon = a === 'mute' ? MicOff : a === 'kick' ? UserX : Ban
                    return (
                      <button
                        key={a}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/40 bg-rose-500/20 px-3.5 py-1.5 text-xs font-bold capitalize text-rose-100 active:scale-95"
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
            className="fixed inset-0 z-50 cursor-pointer bg-black/55 backdrop-blur-[2px] anim-fade-in"
          />
          <div className="ms-dark-sheet fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-lg px-4 pt-2.5 pb-6 anim-sheet-up">
            <div className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-white/25" />

            <div className="mb-3 flex items-center gap-3 overflow-x-auto no-scrollbar rounded-2xl border border-white/10 bg-white/5 px-3 py-2.5">
              {recipients.length === 0 ? (
                <p className="text-xs text-white/65">Invite a friend to send gifts</p>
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
                            active ? 'ring-2 ring-[#f472b6]' : 'opacity-75 ring-1 ring-white/25'
                          }`}
                        />
                        {active && (
                          <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#ec4899] text-white">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        )}
                      </span>
                      <span className="max-w-14 truncate text-[10px] font-semibold text-white">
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
                        ? 'border-[#facc15] bg-[#facc15]/15 shadow-[0_0_16px_rgba(250,204,21,0.3)]'
                        : 'border-white/10 bg-white/5 hover:bg-white/10'
                    }`}
                  >
                    <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-black/55 text-white">
                      <Play className="h-2.5 w-2.5 fill-current" />
                    </span>
                    <div className="h-12 w-full overflow-hidden rounded-xl bg-black">
                      <GiftThumb amount={v} />
                    </div>
                    <p className="w-full truncate text-center text-[11px] font-bold text-white">
                      {meta.label}
                    </p>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#fde047] tabular-nums">
                      <Coins className="h-2.5 w-2.5" />
                      {label}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="mt-3 flex items-center justify-between gap-3 rounded-full border border-white/15 bg-white/8 p-1.5 pl-4">
              <div className="flex min-w-0 items-center gap-2">
                <Coins className="h-4 w-4 shrink-0 text-[#fde047]" />
                <span className="truncate font-mono text-xs font-bold text-white tabular-nums">
                  {Number(me.coins).toLocaleString('en-IN')}
                </span>
              </div>
              <button
                disabled={!selectedRecipient || sendingGift}
                onClick={sendGift}
                className="flex min-h-[42px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-[#f472b6] to-[#ec4899] px-6 font-display text-sm font-bold text-white shadow-lg active:scale-95 disabled:opacity-45"
              >
                <Gift className="h-4 w-4" />
                {sendingGift ? 'Sending…' : `Send ${GIFTS[giftAmount]}`}
              </button>
            </div>
          </div>
        </>
      )}

      {/* Room Tools & Games Sheet */}
      {moreOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px] anim-fade-in">
          <div className="ms-dark-sheet w-full max-w-md space-y-3 p-5 pb-7 anim-sheet-up">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">Room Controls</h3>
              <button
                aria-label="Close"
                onClick={() => {
                  setMoreOpen(false)
                  setConfirmDeleteRoom(false)
                }}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {mine?.seat && (
              <p className="rounded-xl bg-emerald-500/20 px-3 py-2 text-center text-xs font-semibold text-emerald-200">
                Seated on Seat {mine.seat}
                {mine.muted ? ' · muted by host' : ''}
              </p>
            )}
            <MicPermissionPanel
              dark
              onGranted={() => {
                setMsg('')
                setMicMuted(false)
                micMutedRef.current = false
                mic()
              }}
            />
            <div className="grid grid-cols-2 gap-2.5">
              <button
                className="btn-mint-sm min-h-[44px]"
                onClick={() => {
                  inviteFriends()
                  setMoreOpen(false)
                }}
              >
                <UserPlus className="h-4 w-4" />
                Invite Friends
              </button>
              <button
                className="btn-gold-sm min-h-[44px]"
                onClick={() => {
                  shareToWorld()
                  setMoreOpen(false)
                }}
              >
                <Sparkles className="h-4 w-4" />
                World Chat
              </button>
            </div>
            <button
              className="btn"
              onClick={() => {
                setMoreOpen(false)
                setGamesOpen(true)
              }}
            >
              <Gamepad2 className="h-4 w-4" />
              Play Mini Games
            </button>
            <button
              className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-rose-400/40 bg-rose-500/20 text-sm font-bold text-rose-200"
              onClick={() => {
                setMoreOpen(false)
                leaveRoom()
              }}
            >
              <LogOut className="h-4 w-4" />
              Leave Room
            </button>
            {owner && (
              !confirmDeleteRoom ? (
                <button
                  className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-red-500/50 bg-red-600/20 text-sm font-bold text-red-200"
                  onClick={() => setConfirmDeleteRoom(true)}
                >
                  <Trash2 className="h-4 w-4" />
                  Delete My Room
                </button>
              ) : (
                <div className="space-y-2 rounded-2xl border border-red-500/40 bg-red-950/50 p-3">
                  <p className="text-center text-xs font-semibold text-red-100">
                    Delete this room permanently? You can create a new room after deleting it.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      disabled={deletingRoom}
                      className="min-h-[40px] cursor-pointer rounded-full border border-white/20 bg-white/10 text-xs font-bold text-white"
                      onClick={() => setConfirmDeleteRoom(false)}
                    >
                      Cancel
                    </button>
                    <button
                      disabled={deletingRoom}
                      className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-full bg-red-600 text-xs font-bold text-white disabled:opacity-50"
                      onClick={deleteCurrentRoom}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {deletingRoom ? 'Deleting…' : 'Confirm Delete'}
                    </button>
                  </div>
                </div>
              )
            )}
            {msg && (
              <p role="alert" className="rounded-xl bg-rose-500/20 px-3 py-2 text-center text-xs font-semibold text-rose-200">
                {msg}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Play Mini-Games Sheet inside Room (Voice stays connected!) */}
      {gamesOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-2 backdrop-blur-sm sm:items-center anim-fade-in">
          <div className="ms-glass-strong max-h-[90dvh] w-full max-w-lg overflow-y-auto p-4 anim-sheet-up">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-[#2b1f3d]">Games World</h3>
                <p className="text-[11px] font-semibold text-emerald-600">
                  Room voice stays live while you play
                </p>
              </div>
              <button
                aria-label="Close games"
                onClick={() => {
                  setGamesOpen(false)
                  onClearInvite?.()
                }}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#f4ecfc] text-[#6e6082]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <Games
              me={me}
              roomId={id}
              roomMembers={list}
              incomingInvite={incomingInvite}
              onClearInvite={onClearInvite}
              onBalanceChange={onBalanceChange}
            />
          </div>
        </div>
      )}

      {/* Inspect Profile Modal (pure black backdrop matching animated profile theme!) */}
      {view && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 backdrop-blur-[2px] sm:items-center anim-fade-in">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-[28px] bg-[#faf7ff] p-2 shadow-2xl anim-sheet-up">
            <Profile me={me} id={view} close={() => setView(undefined)} />
          </div>
        </div>
      )}

      {/* Floating Uploaded Rocket Video (bottom-right above dock, matching Party BD screenshot!) */}
      <FloatingRocket
        rocketEnds={room.rocket_ends}
        rocketLevel={room.rocket_level}
        rocketSpend={room.rocket_spend}
        onOpen={openRocketSheet}
      />

      {/* Interactive Rocket Launch & Preview Sheet */}
      {rocketOpen && (
        <RocketSheet
          room={room}
          onClose={() => setRocketOpen(false)}
          onSendGift={() => {
            setRocketOpen(false)
            openGiftFor()
          }}
        />
      )}

      <div ref={audio} />
      {queue[0] && (
        <Overlay
          key={queue[0].id}
          src={clip(queue[0])}
          label={
            queue[0].kind === 'entry'
              ? `${queue[0].data?.name || 'VIP'} entered the room`
              : queue[0].kind === 'gift'
                ? `${GIFTS[queue[0].data?.amount] || ''} Gift`
                : `Rocket Lv.${queue[0].data?.level || 1} Launched!`
          }
          muted={off}
          done={() => setQueue(q => q.slice(1))}
        />
      )}
    </section>
  )
}
