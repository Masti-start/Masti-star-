import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Dice5,
  Disc3,
  Footprints,
  Rocket,
  Trophy,
} from 'lucide-react'
import { db } from './supabase'
import Game3D from './game3d/Game3D'

export default function Games() {
  const [game, setGame] = useState()
  if (game) {
    return (
      <div className="space-y-4 anim-fade-up">
        <button className="btn-sm" onClick={() => setGame(undefined)}>
          <ArrowLeft className="h-3.5 w-3.5" />
          All games
        </button>
        {game === 'star3d' ? (
          <Game3D />
        ) : game === 'ludo' || game === 'run' ? (
          <Lobby kind={game} />
        ) : (
          <Arcade game={game} />
        )}
      </div>
    )
  }

  const list = [
    ['ludo', 'Ludo Number Challenge', 'Pick a number & roll the cup', Dice5, 'from-violet-600 to-fuchsia-600'],
    ['run', 'Temple Run Battle', 'Dodge obstacles & outlast friends', Footprints, 'from-emerald-500 to-teal-600'],
    ['roulette', 'Live Roulette', 'Spin every 45 seconds', Disc3, 'from-rose-500 to-amber-500'],
    ['horse', 'Live Horse Racing', '7 lanes, live race multipliers', Trophy, 'from-[#ffd452] to-[#d97706]'],
  ]

  return (
    <div className="space-y-4 anim-fade-up">
      <div className="ms-glass p-4 text-center">
        <h2 className="ms-gold-text font-display text-2xl font-extrabold">Arcade Lounge</h2>
        <p className="mt-1 text-xs text-slate-300">
          Free to play. Points are for ranking only and have no value.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          className="ms-gold-card ms-card-interactive flex cursor-pointer items-center gap-4 p-4 text-left sm:col-span-2 anim-fade-up"
          onClick={() => setGame('star3d')}
        >
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ffd452] via-[#f59e0b] to-[#7c3aed] text-[#1a0730] shadow-lg">
            <Rocket className="h-7 w-7" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="ms-gold-text font-display text-lg font-extrabold">3D Royal Star Race</p>
              <span className="rounded-md border border-amber-300/40 bg-amber-400/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-200 uppercase">
                New 3D
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-200">
              Starts within 20 seconds · Finishes within 30 seconds · Swipe or tap to race!
            </p>
          </div>
        </button>
        {list.map(([k, l, d, Icon, grad], i) => (
          <button
            key={k}
            style={{ animationDelay: `${(i + 1) * 60}ms` }}
            className="ms-card-interactive flex cursor-pointer items-center gap-4 p-4 text-left anim-fade-up"
            onClick={() => setGame(k)}
          >
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${grad} text-white shadow-lg`}
            >
              <Icon className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-base font-bold text-white">{l}</p>
              <p className="text-xs text-slate-400">{d}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}

function Arcade({ game }) {
  const [s, setS] = useState()
  const [pick, setPick] = useState()
  const [msg, setMsg] = useState('')
  const t = useRef(0)

  const call = async (p_choice = null) => {
    const { data, error } = await db.rpc('arcade', { p_game: game, p_choice })
    setMsg(error?.message || '')
    if (data) {
      t.current = data.t
      setS(data)
      if (p_choice) setPick(p_choice)
    }
  }

  useEffect(() => {
    call()
    const i = setInterval(() => {
      t.current++
      setS(v => (v ? { ...v, t: t.current } : v))
      if (t.current === 30 || t.current % 45 === 0 || t.current % 10 === 0) call()
    }, 1000)
    return () => clearInterval(i)
  }, [game])

  useEffect(() => {
    if (s && s.t >= s.len) {
      setPick(undefined)
      call()
    }
  }, [s?.t])

  if (!s) {
    return (
      <div className="ms-glass space-y-3 p-5">
        <div className="ms-skeleton h-8 w-1/2" />
        <div className="ms-skeleton h-36 w-full" />
      </div>
    )
  }

  const open = s.t < 30
  const horse = game === 'horse'
  const done = s.t >= (horse ? 89 : 40)
  const choices = horse
    ? ['1', '2', '3', '4', '5', '6', '7']
    : ['red', 'black', 'odd', 'even', 'low', 'high', ...Array.from({ length: 37 }, (_, i) => String(i))]

  return (
    <div className="ms-glass space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
        <div>
          <p className="text-xs text-slate-400">Your Score</p>
          <p className="ms-gold-text font-display text-2xl font-extrabold tabular-nums">
            {s.points} pts
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-400">{open ? 'Picking open' : horse ? 'Race live' : 'Wheel spinning'}</p>
          <p className="font-mono text-lg font-bold text-white tabular-nums">
            {open ? `${30 - s.t}s` : `${Math.max(0, s.len - s.t)}s`}
          </p>
        </div>
      </div>

      {horse ? (
        <div className="space-y-2">
          {[3, 5, 9, 4, 7, 12, 20].map((m, i) => (
            <div
              key={i}
              className="relative flex h-9 items-center overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.05] px-3"
            >
              <span
                className="absolute -scale-x-100 text-lg transition-all duration-1000"
                style={{
                  left: `${open ? 2 : Math.min(86, (s.t - 30) * 1.5 * (s.result === i + 1 ? 1 : 0.6 + i * 0.04))}%`,
                }}
              >
                🏇
              </span>
              <span className="ml-auto font-mono text-xs font-semibold text-amber-200/90 tabular-nums">
                #{i + 1} · {m}x
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div
          className={`mx-auto flex h-36 w-36 items-center justify-center rounded-full border-8 border-dashed border-[#ffc52e] bg-gradient-to-br from-[#2a0c4e] to-[#0c041b] font-display text-4xl font-extrabold text-white shadow-[0_0_32px_rgba(255,197,46,0.3)] ${
            !open && !done ? 'animate-spin' : ''
          }`}
        >
          {done ? s.result : '?'}
        </div>
      )}

      {done && (
        <div className="ms-gold-card p-3 text-center font-display text-lg font-bold text-[#ffd452]">
          Result: {s.result}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {choices.map(c => (
          <button
            key={c}
            disabled={!open}
            onClick={() => call(c)}
            className={`min-h-[40px] min-w-[44px] cursor-pointer rounded-xl border px-3 py-2 font-display text-xs font-bold capitalize transition-all duration-150 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${
              pick === c
                ? 'border-[#ffc52e] bg-gradient-to-r from-[#ffd452] to-[#f59e0b] text-[#1f0738] shadow-[0_6px_16px_-6px_rgba(255,197,46,0.7)]'
                : 'border-white/[0.1] bg-white/[0.08] text-white hover:bg-white/[0.15]'
            }`}
          >
            {c}
          </button>
        ))}
      </div>
      <p className="ms-alert">{msg}</p>
    </div>
  )
}

function Lobby({ kind }) {
  const [rows, setRows] = useState([])
  const [id, setId] = useState()
  const [now, setNow] = useState(Date.now())
  const [msg, setMsg] = useState('')
  const [me, setMe] = useState()

  const get = async () =>
    setRows(
      (
        await db
          .from('matches')
          .select('*, match_players(user_id,value,p:profiles(name))')
          .eq('kind', kind)
          .order('id', { ascending: false })
          .limit(10)
      ).data || []
    )

  const act = async (p_action, p_id, p_value) => {
    const { data, error } = await db.rpc('match_action', {
      p_action,
      p_id,
      p_value,
      p_kind: kind,
    })
    setMsg(error?.message || '')
    if (data && p_action !== 'invite') setId(data)
    get()
  }

  useEffect(() => {
    db.auth.getUser().then(({ data }) => setMe(data?.user?.id))
    get()
    const a = setInterval(get, 3000)
    const b = setInterval(() => setNow(Date.now()), 500)
    return () => {
      clearInterval(a)
      clearInterval(b)
    }
  }, [kind])

  const m = rows.find(r => r.id === id)
  const age = m ? (now - new Date(m.created_at).getTime()) / 1000 : 0

  if (!m) {
    return (
      <div className="ms-glass space-y-3 p-5">
        <h3 className="font-display text-lg font-bold text-white">
          {kind === 'ludo' ? 'Ludo Number Challenge' : 'Temple Run Battle'}
        </h3>
        <button className="btn" onClick={() => act('create')}>
          Start a game
        </button>
        {rows
          .filter(r => now - new Date(r.created_at).getTime() < 59000)
          .map(r => (
            <button key={r.id} className="btn-ghost w-full" onClick={() => act('join', r.id)}>
              Join game {r.id}
            </button>
          ))}
        <p className="ms-alert">{msg}</p>
      </div>
    )
  }

  const mine = m.match_players?.find(p => p.user_id === me)

  return (
    <div className="ms-glass space-y-4 p-5">
      <div className="space-y-1 border-b border-white/[0.08] pb-3">
        <h3 className="font-display text-lg font-bold text-white">Game #{m.id}</h3>
        <p className="text-xs text-slate-300">
          {(m.match_players || [])
            .map(p => `${p.p?.name || 'Player'}${m.done ? ` (${p.value ?? 'none'})` : ''}`)
            .join(' · ')}
        </p>
      </div>

      {age < 59 && (
        <div className="space-y-3">
          <p className="font-mono text-lg font-bold text-[#ffd452] tabular-nums">
            Starts in {Math.ceil(59 - age)}s
          </p>
          {m.host === me && (
            <div className="flex flex-wrap gap-2">
              <button className="btn-sm" onClick={() => act('invite', m.id)}>
                Invite friends
              </button>
              <button
                className="btn-gold-sm"
                onClick={async () => {
                  const { error } = await db.rpc('world_post', {
                    p_text: `Join my ${kind} game ${m.id} in the Game tab`,
                  })
                  setMsg(error?.message || 'Posted')
                }}
              >
                Invite World Chat
              </button>
            </div>
          )}
          <p className="text-xs text-slate-400">
            Room members: share game number {m.id} in room chat.
          </p>
        </div>
      )}

      {kind === 'ludo' &&
        age >= 59 &&
        !m.done &&
        (age < 89 ? (
          <div className="space-y-3">
            <p className="font-mono text-sm font-semibold text-amber-200 tabular-nums">
              Pick a number · {Math.ceil(89 - age)}s left
            </p>
            <div className="grid grid-cols-6 gap-2">
              {[1, 2, 3, 4, 5, 6].map(n => (
                <button
                  key={n}
                  className={`min-h-[48px] cursor-pointer rounded-xl border font-display text-lg font-bold transition-all duration-150 active:scale-95 ${
                    mine?.value === n
                      ? 'border-[#ffc52e] bg-gradient-to-b from-[#ffd452] to-[#f59e0b] text-[#1f0738]'
                      : 'border-white/[0.12] bg-white/[0.08] text-white hover:bg-white/[0.15]'
                  }`}
                  onClick={() => act('value', m.id, n)}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        ) : m.host === me ? (
          <button className="btn" onClick={() => act('roll', m.id)}>
            Roll the cup
          </button>
        ) : (
          <p className="text-center text-sm text-slate-300">Waiting for the host to roll</p>
        ))}

      {kind === 'ludo' && m.done && (
        <p className="animate-bounce py-4 text-center font-display text-5xl font-extrabold text-[#ffd452] [animation-iteration-count:3]">
          🎲 {m.roll}
        </p>
      )}

      {kind === 'run' && age >= 59 && mine && mine.value == null && age < 180 && (
        <Runner seed={m.id} over={secs => act('value', m.id, secs)} />
      )}

      {kind === 'run' && !m.done && age > 185 && (
        <button className="btn" onClick={() => act('finish', m.id)}>
          Show winner
        </button>
      )}

      <button className="btn-ghost w-full" onClick={() => setId(undefined)}>
        Leave
      </button>
      <p className="ms-alert">{msg}</p>
    </div>
  )
}

function Runner({ seed, over }) {
  const [view, setView] = useState({ lane: 1, step: 0 })
  const g = useRef({ lane: 1, move: '', step: 0 })
  const started = useRef(false)

  const press = k => {
    const s = g.current
    if (k === 'left') s.lane = Math.max(0, s.lane - 1)
    else if (k === 'right') s.lane = Math.min(2, s.lane + 1)
    else s.move = k
    setView(v => ({ ...v, lane: s.lane }))
  }

  const obstacle = n => {
    const h = (seed * 7919 + n * 104729) % 97
    return { type: ['block', 'low', 'high'][h % 3], lane: (h >> 2) % 3 }
  }

  useEffect(() => {
    let timer
    const start = Date.now()
    const key = e => {
      if (e.key.startsWith('Arrow')) {
        e.preventDefault()
        press(e.key.slice(5).toLowerCase())
      }
    }
    const tick = () => {
      const s = g.current
      const o = obstacle(s.step)
      const secs = Math.floor((Date.now() - start) / 1000)
      const hit =
        o.type === 'block'
          ? s.lane === o.lane
          : o.type === 'low'
            ? s.move !== 'up'
            : s.move !== 'down'
      if (hit || secs >= 110) {
        if (!started.current) {
          started.current = true
          over(secs)
        }
        return
      }
      s.step++
      s.move = ''
      setView({ lane: s.lane, step: s.step })
      timer = setTimeout(tick, Math.max(550, 1400 - s.step * 20))
    }
    addEventListener('keydown', key)
    timer = setTimeout(tick, 2000)
    return () => {
      clearTimeout(timer)
      removeEventListener('keydown', key)
    }
  }, [])

  const o = obstacle(view.step)
  return (
    <div className="space-y-3 text-center">
      <p className="rounded-xl border border-[#ffc52e]/25 bg-[#ffc52e]/10 py-2 text-sm font-semibold text-amber-100">
        {o.type === 'block'
          ? 'Wall ahead: change lane'
          : o.type === 'low'
            ? 'Log ahead: jump (up)'
            : 'Branch ahead: slide (down)'}
      </p>
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map(i => (
          <div
            key={i}
            className="flex h-14 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.05] text-2xl"
          >
            {o.type !== 'block' ? (o.type === 'low' ? '🪵' : '🌿') : o.lane === i ? '🧱' : ''}
          </div>
        ))}
        {[0, 1, 2].map(i => (
          <div
            key={i}
            className={`flex h-14 items-center justify-center rounded-xl border text-2xl transition-colors ${
              view.lane === i
                ? 'border-[#ffc52e]/50 bg-[#ffc52e]/15'
                : 'border-white/[0.08] bg-white/[0.04]'
            }`}
          >
            {view.lane === i ? '🏃' : ''}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-2">
        {[
          ['left', 'Left', ArrowLeft],
          ['up', 'Up', ArrowUp],
          ['down', 'Down', ArrowDown],
          ['right', 'Right', ArrowRight],
        ].map(([k, label, Icon]) => (
          <button
            key={k}
            className="btn-ghost min-h-[48px] flex-col gap-0.5 py-1.5 text-xs"
            onClick={() => press(k)}
          >
            <Icon className="h-4 w-4 text-amber-300" />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
