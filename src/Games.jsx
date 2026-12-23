import React, { useEffect, useRef, useState } from 'react'
import { db } from './supabase'

export default function Games() {
  const [game, setGame] = useState()
  if (game) {
    return (
      <div className="space-y-3">
        <button onClick={() => setGame(undefined)}>Back</button>
        {game === 'ludo' || game === 'run' ? <Lobby kind={game} /> : <Arcade game={game} />}
      </div>
    )
  }
  return (
    <div className="space-y-2">
      <p>Free to play. Points are for ranking only and have no value.</p>
      {[
        ['ludo', 'Ludo Number Challenge'],
        ['run', 'Temple Run Battle'],
        ['roulette', 'Live Roulette'],
        ['horse', 'Live Horse Racing'],
      ].map(([k, l]) => (
        <button key={k} className="btn" onClick={() => setGame(k)}>
          {l}
        </button>
      ))}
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

  if (!s) return <p>Loading…</p>
  const open = s.t < 30
  const horse = game === 'horse'
  const done = s.t >= (horse ? 89 : 40)
  const choices = horse
    ? ['1', '2', '3', '4', '5', '6', '7']
    : ['red', 'black', 'odd', 'even', 'low', 'high', ...Array.from({ length: 37 }, (_, i) => String(i))]

  return (
    <div className="space-y-2">
      <p>
        {s.points} points.{' '}
        {open ? `Pick now, ${30 - s.t}s` : `${horse ? 'Race' : 'Spin'} running, ${Math.max(0, s.len - s.t)}s`}
      </p>
      {horse ? (
        [3, 5, 9, 4, 7, 12, 20].map((m, i) => (
          <div key={i} className="relative h-6 bg-white/10">
            <span
              className="absolute -scale-x-100 transition-all duration-1000"
              style={{
                left: `${open ? 0 : Math.min(90, (s.t - 30) * 1.5 * (s.result === i + 1 ? 1 : 0.6 + i * 0.04))}%`,
              }}
            >
              🏇
            </span>
            <span className="float-right text-xs">
              Horse {i + 1}, {m}x
            </span>
          </div>
        ))
      ) : (
        <div
          className={`mx-auto flex h-32 w-32 items-center justify-center rounded-full border-8 border-dashed border-[#ffc52e] text-3xl ${
            !open && !done ? 'animate-spin' : ''
          }`}
        >
          {done ? s.result : '?'}
        </div>
      )}
      {done && <p>Result: {s.result}</p>}
      <div className="flex flex-wrap gap-1">
        {choices.map(c => (
          <button
            key={c}
            disabled={!open}
            onClick={() => call(c)}
            className={`rounded px-3 py-2 ${pick === c ? 'bg-[#ffc52e] text-black' : 'bg-white/15'}`}
          >
            {c}
          </button>
        ))}
      </div>
      <p>{msg}</p>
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
      <div className="space-y-2">
        <button className="btn" onClick={() => act('create')}>
          Start a game
        </button>
        {rows
          .filter(r => now - new Date(r.created_at).getTime() < 59000)
          .map(r => (
            <button key={r.id} className="btn" onClick={() => act('join', r.id)}>
              Join game {r.id}
            </button>
          ))}
        <p>{msg}</p>
      </div>
    )
  }

  const mine = m.match_players?.find(p => p.user_id === me)

  return (
    <div className="space-y-2">
      <p>
        Game {m.id}:{' '}
        {(m.match_players || [])
          .map(p => `${p.p?.name || 'Player'}${m.done ? ` (${p.value ?? 'none'})` : ''}`)
          .join(', ')}
      </p>
      {age < 59 && (
        <>
          <p>Starts in {Math.ceil(59 - age)}s</p>
          {m.host === me && (
            <>
              <button className="mr-3 underline" onClick={() => act('invite', m.id)}>
                Invite friends
              </button>
              <button
                className="underline"
                onClick={async () => {
                  const { error } = await db.rpc('world_post', {
                    p_text: `Join my ${kind} game ${m.id} in the Game tab`,
                  })
                  setMsg(error?.message || 'Posted')
                }}
              >
                Invite World Chat
              </button>
            </>
          )}
          <p>Room members: share game number {m.id} in room chat.</p>
        </>
      )}
      {kind === 'ludo' &&
        age >= 59 &&
        !m.done &&
        (age < 89 ? (
          <>
            <p>Pick a number, {Math.ceil(89 - age)}s</p>
            {[1, 2, 3, 4, 5, 6].map(n => (
              <button
                key={n}
                className={`m-1 rounded px-4 py-2 ${
                  mine?.value === n ? 'bg-[#ffc52e] text-black' : 'bg-white/15'
                }`}
                onClick={() => act('value', m.id, n)}
              >
                {n}
              </button>
            ))}
          </>
        ) : m.host === me ? (
          <button className="btn" onClick={() => act('roll', m.id)}>
            Roll the cup
          </button>
        ) : (
          <p>Waiting for the host to roll</p>
        ))}
      {kind === 'ludo' && m.done && (
        <p className="animate-bounce text-center text-4xl [animation-iteration-count:3]">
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
      <button className="underline" onClick={() => setId(undefined)}>
        Leave
      </button>
      <p>{msg}</p>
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
    <div className="space-y-2 text-center">
      <p>
        {o.type === 'block'
          ? 'Wall ahead: change lane'
          : o.type === 'low'
            ? 'Log ahead: jump (up)'
            : 'Branch ahead: slide (down)'}
      </p>
      <div className="grid grid-cols-3 gap-1">
        {[0, 1, 2].map(i => (
          <div key={i} className="h-10 bg-white/10">
            {o.type !== 'block' ? (o.type === 'low' ? '🪵' : '🌿') : o.lane === i ? '🧱' : ''}
          </div>
        ))}
        {[0, 1, 2].map(i => (
          <div key={i} className="h-10 bg-white/10">
            {view.lane === i ? '🏃' : ''}
          </div>
        ))}
      </div>
      {['left', 'up', 'down', 'right'].map(k => (
        <button key={k} className="m-1 rounded bg-white/20 px-4 py-3" onClick={() => press(k)}>
          {k}
        </button>
      ))}
    </div>
  )
}
