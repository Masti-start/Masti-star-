import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Coins,
  Crown,
  Dice5,
  Flag,
  Globe,
  Megaphone,
  Play,
  Plus,
  Send,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react'
import { db } from './supabase'
import { emitCoinAnim, fmtCoins } from './CoinFX'

export const STAKES = [
  { label: 'Free', value: 0 },
  { label: '5K', value: 5000 },
  { label: '100K', value: 100000 },
  { label: '1M', value: 1000000 },
  { label: '10M', value: 10000000 },
  { label: '100M', value: 100000000 },
  { label: '1B', value: 1000000000 },
  { label: '10B', value: 10000000000 },
  { label: '100B', value: 100000000000 },
]

const GAME_NAMES = {
  star3d: '3D Car Coin Race',
  run: 'Temple Run Battle',
  ludo: 'Ludo Number Challenge',
  roulette: 'Live Roulette Arena',
  horse: 'Live Horse Racing',
}

const MATCH_SECONDS = 300 // 5 minutes for all other games
const LUDO_MATCH_SECONDS = 20 // 20 seconds for Ludo
const LUDO_MAX_ROLLS = 10 // Max 10 dice rolls per player in Ludo

const fmtTimer = s =>
  `${String(Math.floor(Math.max(0, s) / 60)).padStart(2, '0')}:${String(Math.max(0, s) % 60).padStart(2, '0')}`

// Interactive 5-minute 3-lane Coin Collector Car / Runner Canvas/Grid Game
function CoinActionBoard({ kind, timeLeft, onScore }) {
  const [lane, setLane] = useState(1)
  const [items, setItems] = useState([]) // { id, lane, y (0..100), kind: 'coin'|'gem'|'wall' }
  const [score, setScore] = useState(0)
  const [flash, setFlash] = useState('')
  const laneRef = useRef(1)
  const nextId = useRef(1)
  const scoreRef = useRef(0)

  useEffect(() => {
    laneRef.current = lane
  }, [lane])

  const move = dir => {
    setLane(prev => Math.max(0, Math.min(2, prev + dir)))
  }

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'ArrowLeft' || e.key === 'a') {
        e.preventDefault()
        move(-1)
      } else if (e.key === 'ArrowRight' || e.key === 'd') {
        e.preventDefault()
        move(1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Game tick loop: spawns coins, gems & obstacles smoothly
  useEffect(() => {
    let tick = 0
    const iv = window.setInterval(() => {
      tick++
      setItems(prev => {
        const next = []
        for (const it of prev) {
          const ny = it.y + 11
          if (ny >= 74 && ny <= 92 && it.lane === laneRef.current) {
            if (it.kind === 'coin') {
              scoreRef.current += 10
              setScore(scoreRef.current)
              onScore?.(scoreRef.current)
              setFlash('+10')
              setTimeout(() => setFlash(''), 280)
            } else if (it.kind === 'gem') {
              scoreRef.current += 25
              setScore(scoreRef.current)
              onScore?.(scoreRef.current)
              setFlash('+25!')
              setTimeout(() => setFlash(''), 320)
            } else if (it.kind === 'wall') {
              scoreRef.current = Math.max(0, scoreRef.current - 5)
              setScore(scoreRef.current)
              onScore?.(scoreRef.current)
              setFlash('-5')
              setTimeout(() => setFlash(''), 280)
            }
            continue
          }
          if (ny < 106) next.push({ ...it, y: ny })
        }
        if (tick % 3 === 0) {
          const ln = Math.floor(Math.random() * 3)
          const r = Math.random()
          next.push({
            id: nextId.current++,
            lane: ln,
            y: -6,
            kind: r < 0.62 ? 'coin' : r < 0.8 ? 'gem' : 'wall',
          })
        }
        return next
      })
    }, 150)
    return () => clearInterval(iv)
  }, [kind])

  const avatar = kind === 'run' ? '🏃' : kind === 'horse' ? '🏇' : '🏎️'

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-2xl border border-amber-300/35 bg-black px-4 py-2 text-white">
        <div className="flex items-center gap-2">
          <Coins className="h-4 w-4 text-[#fde047]" />
          <span className="font-display text-lg font-bold text-[#fde68a] tabular-nums">
            {score}
          </span>
          {flash && (
            <span
              className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-bold ${
                flash.startsWith('-') ? 'bg-rose-500/30 text-rose-200' : 'bg-emerald-500/30 text-emerald-200'
              }`}
            >
              {flash}
            </span>
          )}
        </div>
        <span className="font-mono text-sm font-bold text-white tabular-nums">
          {fmtTimer(timeLeft)}
        </span>
      </div>

      {/* 3-Lane Neon Road */}
      <div className="relative h-64 w-full overflow-hidden rounded-[26px] border-2 border-amber-300/45 bg-gradient-to-b from-[#090416] via-[#130a2b] to-[#05030a] shadow-inner">
        <div className="absolute inset-0 grid grid-cols-3">
          {[0, 1, 2].map(c => (
            <div
              key={c}
              className={`relative border-x border-dashed border-white/15 ${
                lane === c ? 'bg-amber-400/8' : ''
              }`}
            />
          ))}
        </div>

        {/* Falling coins, gems & barriers */}
        {items.map(it => (
          <span
            key={it.id}
            style={{
              left: `${it.lane * 33.333 + 16.666}%`,
              top: `${it.y}%`,
            }}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-2xl transition-all duration-150"
          >
            {it.kind === 'coin' ? '🪙' : it.kind === 'gem' ? '💎' : '🚧'}
          </span>
        ))}

        {/* Player car / runner */}
        <span
          style={{ left: `${lane * 33.333 + 16.666}%`, top: '82%' }}
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-4xl drop-shadow-[0_0_16px_rgba(250,204,21,0.85)] transition-all duration-150"
        >
          {avatar}
        </span>
      </div>

      {/* Touch Lane Controls */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => move(-1)}
          className="flex min-h-[48px] cursor-pointer items-center justify-center rounded-2xl border border-amber-300/40 bg-black text-[#fde68a] active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => {
            scoreRef.current += 5
            setScore(scoreRef.current)
            onScore?.(scoreRef.current)
          }}
          className="flex min-h-[48px] cursor-pointer items-center justify-center rounded-2xl bg-gradient-to-r from-amber-300 to-amber-500 font-display text-xs font-bold text-[#2b1500] active:scale-95"
        >
          <Sparkles className="mr-1 h-4 w-4" />
          Boost
        </button>
        <button
          type="button"
          onClick={() => move(1)}
          className="flex min-h-[48px] cursor-pointer items-center justify-center rounded-2xl border border-amber-300/40 bg-black text-[#fde68a] active:scale-95"
        >
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  )
}

// Ludo 20-second dice coin scorer (max 10 rolls per player)
function LudoActionBoard({ timeLeft, onScore }) {
  const [roll, setRoll] = useState(null)
  const [score, setScore] = useState(0)
  const [rolls, setRolls] = useState(0)
  const [history, setHistory] = useState([])
  const [busy, setBusy] = useState(false)

  const finished = rolls >= LUDO_MAX_ROLLS

  const doRoll = () => {
    if (busy || finished || timeLeft <= 0) return
    setBusy(true)
    setTimeout(() => {
      const n = Math.floor(Math.random() * 6) + 1
      const pts = n * 10
      setRoll(n)
      setRolls(r => r + 1)
      setHistory(h => [...h, n])
      setScore(prev => {
        const next = prev + pts
        onScore?.(next)
        return next
      })
      setBusy(false)
    }, 220)
  }

  return (
    <div className="space-y-4 rounded-[26px] border border-amber-300/35 bg-black p-5 text-center text-white">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-display text-lg font-bold text-[#fde68a]">
          <Coins className="h-4 w-4" /> {score}
        </span>
        <span className="rounded-full border border-fuchsia-300/40 bg-fuchsia-500/20 px-3 py-0.5 font-mono text-xs font-bold text-fuchsia-200 tabular-nums">
          Rolls: {rolls} / {LUDO_MAX_ROLLS}
        </span>
        <span
          className={`font-mono text-sm font-bold tabular-nums ${
            timeLeft <= 5 ? 'text-rose-400 animate-pulse' : 'text-white/85'
          }`}
        >
          {fmtTimer(timeLeft)}
        </span>
      </div>

      <div
        className={`mx-auto flex h-28 w-28 items-center justify-center rounded-3xl border-2 border-amber-300/70 bg-gradient-to-br from-violet-700 to-fuchsia-600 font-display text-5xl font-bold shadow-[0_0_30px_rgba(250,204,21,0.35)] ${
          busy ? 'animate-spin' : ''
        }`}
      >
        {roll ?? '🎲'}
      </div>

      {/* Roll history chips (1..10) */}
      <div className="flex min-h-[28px] flex-wrap items-center justify-center gap-1.5">
        {Array.from({ length: LUDO_MAX_ROLLS }).map((_, idx) => {
          const val = history[idx]
          return (
            <span
              key={idx}
              className={`flex h-7 w-7 items-center justify-center rounded-lg border font-mono text-xs font-bold tabular-nums ${
                val != null
                  ? 'border-amber-300/70 bg-amber-400/20 text-[#fde68a]'
                  : 'border-white/15 bg-white/5 text-white/30'
              }`}
            >
              {val ?? idx + 1}
            </span>
          )
        })}
      </div>

      <button
        type="button"
        onClick={doRoll}
        disabled={busy || finished || timeLeft <= 0}
        className="btn disabled:opacity-50"
      >
        <Dice5 className="h-5 w-5" />
        {finished
          ? `Done! (${LUDO_MAX_ROLLS}/${LUDO_MAX_ROLLS} Rolls)`
          : timeLeft <= 0
            ? 'Time Up!'
            : busy
              ? 'Rolling…'
              : `Roll Dice (${LUDO_MAX_ROLLS - rolls} left)`}
      </button>
    </div>
  )
}

export default function GameArena({
  me,
  kind,
  roomId = null,
  roomMembers = [],
  incomingInvite = null,
  onExit,
  onBalanceChange,
  onSwitch3D,
}) {
  const gameLabel = GAME_NAMES[kind] || kind
  const isLudo = kind === 'ludo'
  const matchSeconds = isLudo ? LUDO_MATCH_SECONDS : MATCH_SECONDS
  const [lobbyId] = useState(
    () => incomingInvite?.lobbyId || `g-${kind}-${Date.now()}-${Math.floor(Math.random() * 999)}`
  )
  const [isHost] = useState(() => !incomingInvite || incomingInvite.hostId === me.id)
  const [stake, setStake] = useState(Number(incomingInvite?.stake || 0))
  const [phase, setPhase] = useState('lobby') // lobby | countdown | playing | end_count | results
  const [countVal, setCountVal] = useState(3)
  const [timeLeft, setTimeLeft] = useState(matchSeconds)
  const [players, setPlayers] = useState(() => [
    {
      id: me.id,
      name: me.name,
      avatar: me.avatar_url,
      paid: 0,
      score: 0,
      ready: !incomingInvite,
    },
  ])
  const [inviteTab, setInviteTab] = useState(roomMembers?.length ? 'room' : 'followers')
  const [followers, setFollowers] = useState([])
  const [nestedUser, setNestedUser] = useState(null)
  const [nestedFollowers, setNestedFollowers] = useState([])
  const [invitedIds, setInvitedIds] = useState([])
  const [callCountdown, setCallCountdown] = useState(0)
  const [msg, setMsg] = useState('')
  const [payoutDone, setPayoutDone] = useState(false)

  const chRef = useRef(null)
  const inviteChRef = useRef(null)
  const paidRef = useRef(false)
  const endStartedRef = useRef(false)

  // Load followers for Invite panel
  useEffect(() => {
    db.rpc('follow_list', { p_id: me.id, p_following: false })
      .then(async ({ data }) => {
        if (!data?.length) return
        const { data: profs } = await db
          .from('profiles')
          .select('id, uid, name, avatar_url, level')
          .in('id', data.map(x => x.id))
        const byId = new Map((profs || []).map(x => [x.id, x]))
        setFollowers(data.map(r => ({ ...r, ...(byId.get(r.id) || {}) })))
      })
      .catch(() => {})
  }, [me.id])

  const loadNestedFollowers = async user => {
    setNestedUser(user)
    setNestedFollowers([])
    const { data } = await db.rpc('follow_list', { p_id: user.id, p_following: false })
    if (data?.length) {
      const { data: profs } = await db
        .from('profiles')
        .select('id, uid, name, avatar_url, level')
        .in('id', data.map(x => x.id))
      const byId = new Map((profs || []).map(x => [x.id, x]))
      setNestedFollowers(data.map(r => ({ ...r, ...(byId.get(r.id) || {}) })))
    }
  }

  // Subscribe to realtime lobby broadcast channel (instant multiplayer sync!)
  useEffect(() => {
    const ch = db
      .channel(`lobby-${lobbyId}`)
      .on('broadcast', { event: 'join' }, ({ payload }) => {
        if (!payload?.id) return
        setPlayers(prev => {
          const exists = prev.find(x => x.id === payload.id)
          if (exists) return prev.map(x => (x.id === payload.id ? { ...x, ...payload } : x))
          return [...prev, payload]
        })
      })
      .on('broadcast', { event: 'stake' }, ({ payload }) => {
        if (typeof payload?.stake === 'number') setStake(payload.stake)
      })
      .on('broadcast', { event: 'start' }, () => startCountdown())
      .on('broadcast', { event: 'score' }, ({ payload }) => {
        if (!payload?.id) return
        setPlayers(prev => prev.map(x => (x.id === payload.id ? { ...x, score: payload.score } : x)))
      })
      .on('broadcast', { event: 'finish' }, () => triggerEndCountdown())
      .subscribe()

    const invCh = db.channel('ms-game-invites').subscribe()
    chRef.current = ch
    inviteChRef.current = invCh

    // If accepting an invite, immediately join & deduct stake into the pool!
    if (incomingInvite && !paidRef.current) {
      handlePayAndJoin(Number(incomingInvite.stake || 0))
    } else if (isHost) {
      db.rpc('game_create_lobby', {
        p_id: lobbyId,
        p_kind: kind,
        p_stake: stake,
        p_room: roomId,
      }).then(() => {}, () => {})
    }

    return () => {
      db.removeChannel(ch)
      db.removeChannel(invCh)
    }
  }, [lobbyId])

  const handlePayAndJoin = async amt => {
    if (paidRef.current) return
    if (amt > 0 && Number(me.coins || 0) < amt) {
      setMsg(`Need ${fmtCoins(amt)} coins to join this match`)
      return
    }
    paidRef.current = true
    if (amt > 0) {
      await db.rpc('game_stake_join', { p_lobby: lobbyId }).then(() => {}, () => {})
      emitCoinAnim({ delta: -amt, label: 'Added to Game Pool' })
      onBalanceChange?.()
    }
    const meEntry = {
      id: me.id,
      name: me.name,
      avatar: me.avatar_url,
      paid: amt,
      score: 0,
      ready: true,
    }
    setPlayers(prev => {
      const idx = prev.findIndex(x => x.id === me.id)
      if (idx >= 0) return prev.map((x, i) => (i === idx ? meEntry : x))
      return [...prev, meEntry]
    })
    chRef.current?.send({ type: 'broadcast', event: 'join', payload: meEntry })
  }

  const changeStake = amt => {
    if (!isHost) return
    setStake(amt)
    db.rpc('game_create_lobby', {
      p_id: lobbyId,
      p_kind: kind,
      p_stake: amt,
      p_room: roomId,
    }).then(() => {}, () => {})
    chRef.current?.send({ type: 'broadcast', event: 'stake', payload: { stake: amt } })
    // Re-send 5-second confirmation popup to everyone already invited!
    if (invitedIds.length > 0 || roomMembers.length > 0) {
      const targets = [...new Set([...invitedIds, ...roomMembers.map(m => m.user_id)])].filter(
        uid => uid !== me.id
      )
      if (targets.length > 0) {
        sendInvitePopup(targets, amt)
        setMsg(`Sent ${amt > 0 ? fmtCoins(amt) : 'Free'} confirmation popup (5s)`)
      }
    }
  }

  const sendInvitePopup = (targetIds, amt = stake) => {
    inviteChRef.current?.send({
      type: 'broadcast',
      event: 'invite',
      payload: {
        lobbyId,
        kind,
        gameLabel,
        hostId: me.id,
        hostName: me.name,
        stake: amt,
        roomId,
        targets: targetIds,
      },
    })
  }

  const inviteOne = userId => {
    if (!userId || userId === me.id) return
    setInvitedIds(prev => (prev.includes(userId) ? prev : [...prev, userId]))
    sendInvitePopup([userId], stake)
    setMsg('Game invite sent (5s popup)!')
    setTimeout(() => setMsg(''), 2200)
  }

  const inviteAllRoom = () => {
    const ids = roomMembers.map(m => m.user_id).filter(uid => uid !== me.id)
    if (!ids.length) return setMsg('No other members in room yet')
    setInvitedIds(prev => [...new Set([...prev, ...ids])])
    sendInvitePopup(ids, stake)
    setMsg(`Invited ${ids.length} room member(s)!`)
    setTimeout(() => setMsg(''), 2200)
  }

  const shareWorld = async () => {
    sendInvitePopup([], stake)
    const { error } = await db.rpc('world_post', {
      p_text: `Join my ${gameLabel} (${stake > 0 ? fmtCoins(stake) + ' coins' : 'Free'})!`,
      p_room: roomId || null,
    })
    setMsg(error?.message || 'Game invite posted to World Chat!')
  }

  // Ludo-only: Call ALL online players across the entire app (no limit, 5-second accept window!)
  const callAllPlayers = () => {
    sendInvitePopup([], stake)
    setCallCountdown(5)
    setMsg(`Calling all players across the app! Anyone who accepts in 5s joins (${stake > 0 ? fmtCoins(stake) : 'Free'})`)
    const iv = window.setInterval(() => {
      setCallCountdown(prev => {
        if (prev <= 1) {
          clearInterval(iv)
          return 0
        }
        return prev - 1
      })
    }, 1000)
  }

  const startCountdown = () => {
    setPhase('countdown')
    setCountVal(3)
    const steps = ['3', '2', '1', 'GO!']
    let i = 0
    const iv = window.setInterval(() => {
      i++
      if (i < steps.length) {
        setCountVal(steps[i])
      } else {
        clearInterval(iv)
        setPhase('playing')
        setTimeLeft(matchSeconds)
      }
    }, 850)
  }

  const hostStartGame = async () => {
    if (!paidRef.current) {
      await handlePayAndJoin(stake)
    }
    chRef.current?.send({ type: 'broadcast', event: 'start', payload: {} })
    startCountdown()
  }

  // 5-minute match countdown timer
  useEffect(() => {
    if (phase !== 'playing') return
    const iv = window.setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(iv)
          triggerEndCountdown()
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(iv)
  }, [phase])

  const triggerEndCountdown = () => {
    if (endStartedRef.current) return
    endStartedRef.current = true
    setPhase('end_count')
    setCountVal(3)
    let c = 3
    const iv = window.setInterval(() => {
      c--
      if (c > 0) {
        setCountVal(c)
      } else {
        clearInterval(iv)
        setPhase('results')
      }
    }, 850)
  }

  const handleMyScore = newScore => {
    setPlayers(prev => prev.map(x => (x.id === me.id ? { ...x, score: newScore } : x)))
    chRef.current?.send({ type: 'broadcast', event: 'score', payload: { id: me.id, score: newScore } })
  }

  const ranked = useMemo(
    () => [...players].sort((a, b) => (b.score || 0) - (a.score || 0)),
    [players]
  )
  const winner = ranked[0]
  const totalPool = useMemo(
    () => players.reduce((s, p) => s + Number(p.paid || 0), 0),
    [players]
  )
  const feeAmount = Math.floor(totalPool * 0.3)
  const winnerPrize = totalPool - feeAmount

  useEffect(() => {
    if (phase !== 'results' || payoutDone || !winner) return
    setPayoutDone(true)
    if (totalPool > 0) {
      if (isHost) {
        db.rpc('game_payout', { p_lobby: lobbyId, p_winner: winner.id }).then(() => {
          onBalanceChange?.()
        }, () => {})
      }
      if (winner.id === me.id && winnerPrize > 0) {
        emitCoinAnim({ delta: winnerPrize, label: 'Winner Prize (30% fee deducted)' })
        onBalanceChange?.()
      }
    }
  }, [phase, payoutDone, winner?.id])

  // Countdown Big Overlay (`3`, `2`, `1`, `GO!`)
  if (phase === 'countdown' || phase === 'end_count') {
    return (
      <div className="flex min-h-[340px] flex-col items-center justify-center rounded-[28px] border border-amber-300/40 bg-black p-8 text-center text-white anim-fade-in">
        <p className="font-display text-sm font-bold tracking-widest text-amber-300">
          {phase === 'countdown' ? 'MATCH STARTING' : 'CALCULATING WINNER'}
        </p>
        <p
          key={countVal}
          className="mt-4 font-display text-8xl font-extrabold text-[#fde047] drop-shadow-[0_0_32px_rgba(250,204,21,0.85)] anim-scale-in"
        >
          {countVal}
        </p>
        <p className="mt-4 text-xs font-semibold text-white/70">
          {totalPool > 0 ? `Prize Pool: ${fmtCoins(totalPool)} Coins` : 'Friendly Free Match'}
        </p>
      </div>
    )
  }

  // Final Winner Leaderboard (30% Fee Deducted!)
  if (phase === 'results') {
    return (
      <div className="space-y-4 rounded-[28px] border border-amber-300/50 bg-black p-5 text-white anim-scale-in">
        <div className="text-center">
          <Crown className="mx-auto h-10 w-10 fill-[#facc15] text-[#fef08a] drop-shadow-[0_0_20px_rgba(250,204,21,0.85)]" />
          <h3 className="mt-1 font-display text-2xl font-bold text-[#fde68a]">
            {winner?.name || 'Winner'} Wins!
          </h3>
          <p className="text-xs font-semibold text-white/70">{gameLabel}</p>
        </div>

        {totalPool > 0 && (
          <div className="grid grid-cols-3 gap-2 rounded-2xl border border-amber-300/30 bg-white/5 p-3 text-center">
            <div>
              <p className="text-[10px] text-white/60">Total Pool</p>
              <p className="font-mono text-sm font-bold text-white tabular-nums">{fmtCoins(totalPool)}</p>
            </div>
            <div>
              <p className="text-[10px] text-white/60">30% Fee</p>
              <p className="font-mono text-sm font-bold text-rose-300 tabular-nums">-{fmtCoins(feeAmount)}</p>
            </div>
            <div>
              <p className="text-[10px] text-white/60">Winner Gets</p>
              <p className="font-mono text-sm font-bold text-[#fde047] tabular-nums">+{fmtCoins(winnerPrize)}</p>
            </div>
          </div>
        )}

        <div className="space-y-2">
          {ranked.map((p, idx) => (
            <div
              key={p.id}
              className={`flex items-center gap-3 rounded-2xl border p-3 ${
                idx === 0
                  ? 'border-amber-300 bg-amber-400/15'
                  : 'border-white/15 bg-white/5'
              }`}
            >
              <span className="w-6 text-center font-display text-base font-bold text-[#fde68a]">
                #{idx + 1}
              </span>
              <img
                src={p.avatar || '/logo.png'}
                alt={p.name}
                className="h-10 w-10 rounded-full border border-amber-300/60 object-cover"
              />
              <span className="min-w-0 flex-1 truncate font-display text-sm font-bold text-white">
                {p.name}
              </span>
              <span className="font-mono text-sm font-bold text-[#fde047] tabular-nums">
                {p.score} pts
              </span>
            </div>
          ))}
        </div>

        <button className="btn" onClick={onExit}>
          Done & Back
        </button>
      </div>
    )
  }

  // Active 5-Minute Match Stage
  if (phase === 'playing') {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between rounded-2xl border border-amber-300/35 bg-black/90 px-3.5 py-2 text-white">
          <div className="flex items-center gap-2 min-w-0">
            <Trophy className="h-4 w-4 shrink-0 text-[#fde047]" />
            <span className="truncate font-display text-xs font-bold">
              Pool: <span className="text-[#fde047]">{fmtCoins(totalPool)}</span> · {players.length} Playing
            </span>
          </div>
          {isHost && (
            <button
              onClick={() => {
                chRef.current?.send({ type: 'broadcast', event: 'finish', payload: {} })
                triggerEndCountdown()
              }}
              className="shrink-0 cursor-pointer rounded-full bg-rose-500/25 px-3 py-1 text-[11px] font-bold text-rose-200 ring-1 ring-rose-400/40"
            >
              <Flag className="mr-1 inline h-3 w-3" />
              Finish
            </button>
          )}
        </div>

        {kind === 'ludo' ? (
          <LudoActionBoard timeLeft={timeLeft} onScore={handleMyScore} />
        ) : (
          <CoinActionBoard kind={kind} timeLeft={timeLeft} onScore={handleMyScore} />
        )}

        {/* Live Mini Leaderboard */}
        <div className="rounded-2xl border border-white/10 bg-black/90 p-3 text-white">
          <p className="mb-1.5 text-[10px] font-bold tracking-wider text-amber-300">LIVE SCORES</p>
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {ranked.map((p, i) => (
              <span
                key={p.id}
                className="shrink-0 rounded-full border border-white/15 bg-white/10 px-3 py-1 font-mono text-[11px] font-bold tabular-nums"
              >
                #{i + 1} {p.name}: <span className="text-[#fde047]">{p.score}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    )
  }

  // LOBBY STAGE: Stake Selector + Invite Tabs (Room Members | Followers -> Nested Followers | World Chat) + Prize Pool Vault
  return (
    <div className="space-y-4 rounded-[28px] border border-amber-300/35 bg-black p-4 text-white anim-fade-up">
      <div className="flex items-center justify-between border-b border-white/15 pb-3">
        <div>
          <h3 className="font-display text-lg font-bold text-[#fde68a]">{gameLabel}</h3>
          <p className="text-[11px] font-semibold text-white/65">
            {isLudo
              ? '20s Match · Max 10 Rolls · Unlimited Players'
              : roomId
                ? 'Voice stays connected while playing'
                : 'Multiplayer Coin Battle · 5 min'}
          </p>
        </div>
        {kind === 'star3d' && onSwitch3D && (
          <button
            onClick={onSwitch3D}
            className="cursor-pointer rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1 text-[11px] font-bold text-[#fde68a]"
          >
            3D Solo
          </button>
        )}
      </div>

      {/* Ludo-ONLY: Call Players Global Broadcast (unlimited players, 5s accept window!) */}
      {isLudo && isHost && (
        <button
          type="button"
          onClick={callAllPlayers}
          disabled={callCountdown > 0}
          className="relative flex w-full cursor-pointer items-center justify-between gap-3 overflow-hidden rounded-2xl border-2 border-amber-300/80 bg-gradient-to-r from-[#5b1475] via-[#a21caf] to-[#d97706] px-4 py-3 text-left text-white shadow-[0_0_24px_rgba(245,158,11,0.4)] transition-transform active:scale-[0.98] disabled:opacity-85"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20">
              <Megaphone className="h-5 w-5 text-[#fef08a]" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-white">
                {callCountdown > 0 ? `Calling Players… ${callCountdown}s` : 'Call Players'}
              </p>
              <p className="truncate text-[11px] font-medium text-amber-100">
                Invite all online users · 5s to accept · No player limit
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-[#fef08a] px-3 py-1 font-mono text-[11px] font-extrabold text-[#2b1500]">
            {callCountdown > 0 ? `${callCountdown}s` : 'ALL'}
          </span>
        </button>
      )}

      {/* Prize Pool Vault */}
      <div className="flex items-center justify-between rounded-2xl border border-amber-300/45 bg-gradient-to-r from-[#2e1600] via-[#1c0c30] to-[#0a231b] px-4 py-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-200">Prize Pool</p>
          <p className="font-display text-2xl font-bold text-[#fde047] tabular-nums">
            {totalPool > 0 ? fmtCoins(totalPool) : 'Free Match'}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-bold text-white">{players.length} Joined</p>
          {totalPool > 0 && (
            <p className="text-[10px] text-emerald-300">Winner: {fmtCoins(winnerPrize)} (-30%)</p>
          )}
        </div>
      </div>

      {/* Stake Picker (Host controls!) */}
      <div className="space-y-1.5">
        <p className="text-xs font-bold text-white/80">
          {isHost ? 'Select Coin Stake (auto-notifies invited players)' : 'Selected Coin Stake'}
        </p>
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
          {STAKES.map(s => {
            const active = stake === s.value
            return (
              <button
                key={s.label}
                disabled={!isHost}
                onClick={() => changeStake(s.value)}
                className={`min-h-[36px] cursor-pointer rounded-full border font-mono text-[11px] font-bold transition-all active:scale-95 disabled:cursor-default ${
                  active
                    ? 'border-amber-200 bg-gradient-to-b from-[#fef08a] to-[#f59e0b] text-[#2b1500] shadow'
                    : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10'
                }`}
              >
                {s.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Invite Panel Tabs: Room Members | Followers (+ nested followers) | World Chat */}
      <div className="space-y-2.5 rounded-2xl border border-white/15 bg-white/5 p-3">
        <div className="grid grid-cols-3 gap-1 rounded-full bg-black/70 p-1">
          {[
            ['room', 'Members', Users],
            ['followers', 'Followers', Plus],
            ['world', 'World Chat', Globe],
          ].map(([t, label, Icon]) => (
            <button
              key={t}
              onClick={() => {
                setInviteTab(t)
                setNestedUser(null)
              }}
              className={`flex cursor-pointer items-center justify-center gap-1 rounded-full py-1.5 text-[11px] font-bold ${
                inviteTab === t
                  ? 'bg-gradient-to-r from-[#f472b6] to-[#ec4899] text-white'
                  : 'text-white/70'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {inviteTab === 'room' && (
          <div className="space-y-2">
            {roomMembers.length > 1 && (
              <button
                onClick={inviteAllRoom}
                className="btn-gold-sm w-full justify-center"
              >
                <Plus className="h-3.5 w-3.5" />
                Invite All Room Members ({roomMembers.filter(m => m.user_id !== me.id).length})
              </button>
            )}
            <div className="max-h-36 space-y-1.5 overflow-y-auto no-scrollbar">
              {roomMembers.filter(m => m.user_id !== me.id).length === 0 ? (
                <p className="py-4 text-center text-xs text-white/60">
                  No other members in this room right now — invite from Followers or World Chat!
                </p>
              ) : (
                roomMembers
                  .filter(m => m.user_id !== me.id)
                  .map(m => (
                    <div
                      key={m.user_id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-black/60 px-2.5 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <img
                          src={m.p?.avatar_url || '/logo.png'}
                          alt=""
                          className="h-8 w-8 rounded-full object-cover"
                        />
                        <span className="truncate text-xs font-bold text-white">{m.p?.name || 'Member'}</span>
                      </div>
                      <button
                        onClick={() => inviteOne(m.user_id)}
                        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-emerald-500 text-[#052e22] active:scale-90"
                      >
                        <Plus className="h-4 w-4 stroke-[3]" />
                      </button>
                    </div>
                  ))
              )}
            </div>
          </div>
        )}

        {inviteTab === 'followers' && (
          <div className="space-y-2">
            {nestedUser ? (
              <>
                <button
                  onClick={() => setNestedUser(null)}
                  className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold text-amber-300"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back from {nestedUser.name}'s followers
                </button>
                <div className="max-h-36 space-y-1.5 overflow-y-auto no-scrollbar">
                  {nestedFollowers.length === 0 ? (
                    <p className="py-3 text-center text-xs text-white/60">No visible followers</p>
                  ) : (
                    nestedFollowers.map(u => (
                      <div
                        key={u.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-black/60 px-2.5 py-2"
                      >
                        <span className="truncate text-xs font-bold text-white">{u.name}</span>
                        <button
                          onClick={() => inviteOne(u.id)}
                          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-emerald-500 text-[#052e22]"
                        >
                          <Plus className="h-4 w-4 stroke-[3]" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </>
            ) : (
              <div className="max-h-36 space-y-1.5 overflow-y-auto no-scrollbar">
                {followers.length === 0 ? (
                  <p className="py-4 text-center text-xs text-white/60">No followers yet</p>
                ) : (
                  followers.map(u => (
                    <div
                      key={u.id}
                      className="flex items-center gap-2 rounded-xl bg-black/60 px-2.5 py-2"
                    >
                      <button
                        onClick={() => loadNestedFollowers(u)}
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                      >
                        <img
                          src={u.avatar_url || '/logo.png'}
                          alt=""
                          className="h-8 w-8 rounded-full object-cover"
                        />
                        <span className="truncate text-xs font-bold text-white">{u.name}</span>
                        <ChevronRight className="ml-auto h-3.5 w-3.5 shrink-0 text-white/45" />
                      </button>
                      <button
                        onClick={() => inviteOne(u.id)}
                        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-emerald-500 text-[#052e22] active:scale-90"
                      >
                        <Plus className="h-4 w-4 stroke-[3]" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {inviteTab === 'world' && (
          <div className="space-y-2 py-2 text-center">
            <p className="text-xs text-white/75">
              Send a live invite popup & World Chat card for everyone online!
            </p>
            <button onClick={shareWorld} className="btn-gold-sm mx-auto">
              <Send className="h-3.5 w-3.5" />
              Broadcast to World Chat
            </button>
          </div>
        )}
      </div>

      {/* Host Start / Exit Controls */}
      {isHost ? (
        <button className="btn" onClick={hostStartGame}>
          <Play className="h-4 w-4 fill-current" />
          Start Game ({stake > 0 ? `${fmtCoins(stake)} Stake` : 'Free'})
        </button>
      ) : (
        <p className="rounded-xl bg-white/10 px-3 py-2 text-center text-xs font-semibold text-amber-200">
          Waiting for host to press Start…
        </p>
      )}

      {msg && (
        <p className="rounded-xl bg-emerald-500/20 px-3 py-1.5 text-center text-xs font-semibold text-emerald-200">
          {msg}
        </p>
      )}

      <button
        onClick={onExit}
        className="flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-1 rounded-full border border-white/20 text-xs font-bold text-white/80"
      >
        <X className="h-3.5 w-3.5" />
        Leave Game Lobby
      </button>
    </div>
  )
}
