import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronRight,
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
          All Games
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
    ['star3d', '3D Royal Star Race', 'Starts in 20s · Finishes in 30s', Rocket, 'from-amber-400 to-orange-500'],
    ['ludo', 'Ludo Number Challenge', 'Play with friends & roll the cup', Dice5, 'from-violet-500 to-fuchsia-600'],
    ['run', 'Temple Run Battle', 'Dodge obstacles & outlast friends', Footprints, 'from-emerald-500 to-teal-600'],
    ['roulette', 'Live Roulette', 'Spin every 45 seconds', Disc3, 'from-rose-500 to-pink-600'],
    ['horse', 'Live Horse Racing', '7 lanes, live race multipliers', Trophy, 'from-[#0095f6] to-indigo-600'],
  ]

  return (
    <div className="space-y-3 anim-fade-up">
      <div className="ms-glass divide-y divide-[#efefef] overflow-hidden dark:divide-[#262626]">
        {list.map(([k, l, d, Icon, grad]) => (
          <button key={k} className="ms-row py-3.5" onClick={() => setGame(k)}>
            <span
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${grad} text-white`}
            >
              <Icon className="h-6 w-6" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-black dark:text-white">{l}</p>
              <p className="truncate text-xs text-[#737373] dark:text-[#a8a8a8]">{d}</p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#737373] dark:text-[#a8a8a8]" />
          </button>
        ))}
      </div>
      <p className="text-center text-xs text-[#737373] dark:text-[#a8a8a8]">
        Free to play · Points are for ranking only and have no cash value.
      </p>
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
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#efefef] pb-3 dark:border-[#262626]">
        <div>
          <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">Your Score</p>
          <p className="text-2xl font-bold text-black tabular-nums dark:text-white">
            {s.points} pts
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">
            {open ? 'Picking open' : horse ? 'Race live' : 'Wheel spinning'}
          </p>
          <p className="font-mono text-lg font-bold text-[#0095f6] tabular-nums">
            {open ? `${30 - s.t}s` : `${Math.max(0, s.len - s.t)}s`}
          </p>
        </div>
      </div>

      {horse ? (
        <div className="space-y-2">
          {[3, 5, 9, 4, 7, 12, 20].map((m, i) => (
            <div
              key={i}
              className="relative flex h-9 items-center overflow-hidden rounded-xl border border-[#dbdbdb] bg-[#fafafa] px-3 dark:border-[#262626] dark:bg-[#1a1a1a]"
            >
              <span
                className="absolute -scale-x-100 text-lg transition-all duration-1000"
                style={{
                  left: `${open ? 2 : Math.min(86, (s.t - 30) * 1.5 * (s.result === i + 1 ? 1 : 0.6 + i * 0.04))}%`,
                }}
              >
                🏇
              </span>
              <span className="ml-auto font-mono text-xs font-semibold text-black tabular-nums dark:text-white">
                #{i + 1} · {m}x
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div
          className={`mx-auto flex h-36 w-36 items-center justify-center rounded-full border-8 border-dashed border-[#0095f6] bg-[#fafafa] text-4xl font-bold text-black dark:bg-[#1a1a1a] dark:text-white ${
            !open && !done ? 'animate-spin' : ''
          }`}
        >
          {done ? s.result : '?'}
        </div>
      )}

      {done && (
        <div className="rounded-xl bg-[#0095f6]/12 p-3 text-center text-lg font-bold text-[#0095f6]">
          Result: {s.result}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {choices.map(c => (
          <button
            key={c}
            disabled={!open}
            onClick={() => call(c)}
            className={`min-h-[40px] min-w-[44px] cursor-pointer rounded-xl border px-3 py-2 text-xs font-semibold capitalize transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${
              pick === c
                ? 'border-[#0095f6] bg-[#0095f6] text-white'
                : 'border-[#dbdbdb] bg-[#efefef] text-black hover:bg-[#e4e4e4] dark:border-[#262626] dark:bg-[#262626] dark:text-white dark:hover:bg-[#333333]'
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
        <h3 className="text-base font-semibold text-black dark:text-white">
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
      <div className="space-y-1 border-b border-[#efefef] pb-3 dark:border-[#262626]">
        <h3 className="text-base font-semibold text-black dark:text-white">Game #{m.id}</h3>
        <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">
          {(m.match_players || [])
            .map(p => `${p.p?.name || 'Player'}${m.done ? ` (${p.value ?? 'none'})` : ''}`)
            .join(' · ')}
        </p>
      </div>

      {age < 59 && (
        <div className="space-y-3">
          <p className="font-mono text-lg font-bold text-[#0095f6] tabular-nums">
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
          <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">
            Room members: share game number {m.id} in room chat.
          </p>
        </div>
      )}

      {kind === 'ludo' &&
        age >= 59 &&
        !m.done &&
        (age < 89 ? (
          <div className="space-y-3">
            <p className="font-mono text-sm font-semibold text-[#0095f6] tabular-nums">
              Pick a number · {Math.ceil(89 - age)}s left
            </p>
            <div className="grid grid-cols-6 gap-2">
              {[1, 2, 3, 4, 5, 6].map(n => (
                <button
                  key={n}
                  className={`min-h-[48px] cursor-pointer rounded-xl border text-lg font-bold transition-all active:scale-95 ${
                    mine?.value === n
                      ? 'border-[#0095f6] bg-[#0095f6] text-white'
                      : 'border-[#dbdbdb] bg-[#efefef] text-black dark:border-[#262626] dark:bg-[#262626] dark:text-white'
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
          <p className="text-center text-sm text-[#737373] dark:text-[#a8a8a8]">
            Waiting for the host to roll
          </p>
        ))}

      {kind === 'ludo' && m.done && (
        <p className="animate-bounce py-4 text-center text-5xl font-bold text-[#0095f6] [animation-iteration-count:3]">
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
      <p className="rounded-xl bg-[#0095f6]/12 py-2 text-sm font-semibold text-[#0095f6]">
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
            className="flex h-14 items-center justify-center rounded-xl border border-[#dbdbdb] bg-[#fafafa] text-2xl dark:border-[#262626] dark:bg-[#1a1a1a]"
          >
            {o.type !== 'block' ? (o.type === 'low' ? '🪵' : '🌿') : o.lane === i ? '🧱' : ''}
          </div>
        ))}
        {[0, 1, 2].map(i => (
          <div
            key={i}
            className={`flex h-14 items-center justify-center rounded-xl border text-2xl transition-colors ${
              view.lane === i
                ? 'border-[#0095f6] bg-[#0095f6]/12'
                : 'border-[#dbdbdb] bg-[#fafafa] dark:border-[#262626] dark:bg-[#1a1a1a]'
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
            <Icon className="h-4 w-4 text-[#0095f6]" />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
