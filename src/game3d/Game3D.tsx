import React, { useEffect, useRef, useState } from 'react'
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Flag,
  Play,
  RotateCcw,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react'
import { RoyalRaceEngine } from './engine'
import {
  LOBBY_SECONDS,
  MAX_RACE_SECONDS,
  RACER_SPECS,
  loadLocalStats,
  saveLocalStats,
  type HudSnapshot,
  type LocalStats,
} from './types'

const INITIAL_HUD: HudSnapshot = {
  phase: 'lobby',
  lobbyLeft: LOBBY_SECONDS,
  raceLeft: MAX_RACE_SECONDS,
  elapsed: 0,
  rank: 1,
  progressPct: 0,
  speedKmh: 0,
  boostPct: 55,
  boosting: false,
  stars: 0,
  selectedRacer: 0,
  lastPoints: 0,
  standings: [],
  banner: '',
  finishReason: null,
}

export default function Game3D() {
  const mountRef = useRef<HTMLDivElement | null>(null)
  const engineRef = useRef<RoyalRaceEngine | null>(null)
  const touchStartX = useRef<number | null>(null)

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD)
  const [stats, setStats] = useState<LocalStats>(() => loadLocalStats())
  const [muted, setMuted] = useState(false)
  const [dockOpen, setDockOpen] = useState(true)

  useEffect(() => {
    const el = mountRef.current
    if (!el) return

    const engine = new RoyalRaceEngine(
      el,
      snapshot => setHud(snapshot),
      (points, won) => {
        setStats(prev => {
          const next: LocalStats = {
            totalPoints: prev.totalPoints + points,
            bestScore: Math.max(prev.bestScore, points),
            wins: prev.wins + (won ? 1 : 0),
            races: prev.races + 1,
          }
          saveLocalStats(next)
          return next
        })
      }
    )
    engineRef.current = engine

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault()
        engine.steer(-1)
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault()
        engine.steer(1)
      } else if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault()
        engine.setBoostHeld(true)
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        engine.setBoostHeld(false)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      engine.dispose()
      engineRef.current = null
    }
  }, [])

  const toggleMute = () => {
    setMuted(prev => {
      const next = !prev
      engineRef.current?.setMuted(next)
      return next
    })
  }

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current
    const dx = endX - touchStartX.current
    touchStartX.current = null
    if (Math.abs(dx) >= 28) {
      engineRef.current?.steer(dx < 0 ? -1 : 1)
    }
  }

  const lobbyPct = Math.max(0, Math.min(100, ((LOBBY_SECONDS - hud.lobbyLeft) / LOBBY_SECONDS) * 100))

  return (
    <div className="relative overflow-hidden rounded-3xl border border-amber-400/30 bg-[#0b0419] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.85)]">
      {/* Isolated WebGL canvas viewport (no backdrop-blur anywhere over canvas) */}
      <div
        className="relative h-[68vh] min-h-[460px] max-h-[680px] w-full select-none"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div ref={mountRef} className="absolute inset-0 h-full w-full" />

        {/* Top HUD bar (semi-opaque solid obsidian panels — zero backdrop-filter) */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 p-3">
          <div className="pointer-events-auto rounded-2xl border border-white/15 bg-[#0c051c]/90 px-3 py-2 shadow-lg">
            <div className="flex items-center gap-2">
              <Flag className="h-3.5 w-3.5 text-amber-300" />
              <span className="font-display text-xs font-bold tracking-wide text-white uppercase">
                {hud.phase === 'lobby'
                  ? 'Starts Within 20s'
                  : hud.phase === 'racing'
                    ? 'Race Live'
                    : 'Race Complete'}
              </span>
            </div>
            <p className="mt-0.5 font-mono text-lg font-extrabold leading-none text-amber-300 tabular-nums">
              {hud.phase === 'lobby'
                ? `${Math.ceil(hud.lobbyLeft)}s`
                : hud.phase === 'racing'
                  ? `${hud.raceLeft.toFixed(1)}s`
                  : `${Math.min(MAX_RACE_SECONDS, hud.elapsed).toFixed(1)}s`}
            </p>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            {hud.phase === 'racing' && (
              <div className="rounded-2xl border border-white/15 bg-[#0c051c]/90 px-3 py-1.5 text-right shadow-lg">
                <p className="font-display text-xs font-extrabold text-amber-300 tabular-nums">
                  #{hud.rank} / 4 · {Math.round(hud.progressPct)}%
                </p>
                <p className="font-mono text-[11px] font-semibold text-slate-300 tabular-nums">
                  {hud.speedKmh} km/h · ★ {hud.stars}
                </p>
              </div>
            )}

            <div className="rounded-2xl border border-amber-400/25 bg-[#0c051c]/90 px-3 py-1.5 text-right shadow-lg">
              <p className="text-[10px] font-semibold text-slate-400 uppercase">Points</p>
              <p className="font-mono text-sm font-extrabold text-amber-300 tabular-nums">
                {stats.totalPoints}
              </p>
            </div>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-2xl border border-white/15 bg-[#0c051c]/90 text-white transition active:scale-95"
            >
              {muted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-amber-300" />}
            </button>
          </div>
        </div>

        {/* Transient center event callout */}
        {hud.banner && (
          <div className="pointer-events-none absolute inset-x-0 top-20 z-10 flex justify-center px-4">
            <div className="rounded-xl border border-amber-300/40 bg-[#14082b]/92 px-4 py-1.5 font-display text-sm font-extrabold tracking-wide text-amber-200 shadow-lg">
              {hud.banner}
            </div>
          </div>
        )}

        {/* Race progress bar */}
        {hud.phase === 'racing' && (
          <div className="pointer-events-none absolute inset-x-3 top-[68px] z-10">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-400 via-amber-300 to-amber-500 transition-[width] duration-100"
                style={{ width: `${Math.min(100, Math.max(0, hud.progressPct))}%` }}
              />
            </div>
          </div>
        )}

        {/* Collapsible Bottom Control Dock (keeps 3D center viewport unobstructed) */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center p-2.5 sm:p-3">
          <button
            type="button"
            onClick={() => setDockOpen(o => !o)}
            className="pointer-events-auto mb-1.5 flex cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-[#0c051c]/92 px-3 py-1 text-[11px] font-semibold text-slate-200 shadow-md transition active:scale-95"
          >
            {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            {dockOpen ? 'Hide Controls' : 'Show Controls'}
          </button>

          {dockOpen && (
            <div className="pointer-events-auto w-full max-w-xl rounded-2xl border border-white/15 bg-[#0c051c]/92 p-3 shadow-2xl">
              {hud.phase === 'lobby' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-display font-bold text-white">Pick Your 3D Hover-Racer</span>
                    <span className="font-mono font-semibold text-amber-300 tabular-nums">
                      Auto-start in {Math.ceil(hud.lobbyLeft)}s · Max race 30s
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-300 to-amber-500 transition-[width] duration-100"
                      style={{ width: `${lobbyPct}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {RACER_SPECS.map(spec => {
                      const active = hud.selectedRacer === spec.id
                      return (
                        <button
                          key={spec.id}
                          type="button"
                          onClick={() => engineRef.current?.selectRacer(spec.id)}
                          className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border px-2 py-2 transition active:scale-95 ${
                            active
                              ? 'border-amber-300 bg-amber-400/15 text-amber-200'
                              : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          <span
                            className="h-4 w-4 rounded-full border border-white/40"
                            style={{ backgroundColor: spec.swatch }}
                          />
                          <span className="font-display text-[11px] font-bold">{spec.short}</span>
                        </button>
                      )
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.startNow()}
                    className="btn w-full py-2.5 text-sm font-extrabold"
                  >
                    <Play className="h-4 w-4" />
                    Start Now (or wait {Math.ceil(hud.lobbyLeft)}s)
                  </button>
                </div>
              )}

              {hud.phase === 'racing' && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-[11px] text-slate-300">
                    <Zap className="h-3.5 w-3.5 text-amber-300" />
                    <span>Boost Energy</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-400 via-violet-400 to-amber-300 transition-[width] duration-75"
                        style={{ width: `${hud.boostPct}%` }}
                      />
                    </div>
                    <span className="w-8 text-right font-mono font-bold text-amber-300 tabular-nums">
                      {hud.boostPct}%
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onPointerDown={() => engineRef.current?.steer(-1)}
                      className="flex min-h-[52px] cursor-pointer items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/10 font-display text-sm font-bold text-white transition active:scale-95 active:bg-white/20"
                    >
                      <ChevronLeft className="h-5 w-5" />
                      Left
                    </button>
                    <button
                      type="button"
                      onPointerDown={() => engineRef.current?.setBoostHeld(true)}
                      onPointerUp={() => engineRef.current?.setBoostHeld(false)}
                      onPointerLeave={() => engineRef.current?.setBoostHeld(false)}
                      onPointerCancel={() => engineRef.current?.setBoostHeld(false)}
                      className={`flex min-h-[52px] cursor-pointer items-center justify-center gap-1 rounded-xl border font-display text-sm font-extrabold transition active:scale-95 ${
                        hud.boosting
                          ? 'border-amber-200 bg-amber-400 text-[#1c0834]'
                          : 'border-amber-400/60 bg-amber-400/20 text-amber-200 hover:bg-amber-400/30'
                      }`}
                    >
                      <Zap className="h-4 w-4" />
                      Boost
                    </button>
                    <button
                      type="button"
                      onPointerDown={() => engineRef.current?.steer(1)}
                      className="flex min-h-[52px] cursor-pointer items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/10 font-display text-sm font-bold text-white transition active:scale-95 active:bg-white/20"
                    >
                      Right
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </div>
                  <p className="text-center text-[10px] text-slate-400">
                    Swipe, tap buttons, or use Arrow keys / A-D + Space
                  </p>
                </div>
              )}

              {hud.phase === 'finished' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2">
                    <div className="flex items-center gap-2">
                      <Trophy className="h-5 w-5 text-amber-300" />
                      <div>
                        <p className="font-display text-sm font-extrabold text-white">
                          Podium Results · {Math.min(MAX_RACE_SECONDS, hud.elapsed).toFixed(1)}s
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {hud.finishReason === 'timer'
                            ? 'Finished at 30s round limit'
                            : 'Crossed the finish line!'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-sm font-extrabold text-amber-300 tabular-nums">
                        +{hud.lastPoints} pts
                      </p>
                      <p className="text-[10px] text-slate-400">Best {stats.bestScore} pts</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {hud.standings.map(s => (
                      <div
                        key={s.id}
                        className={`rounded-xl border px-2.5 py-2 text-xs ${
                          s.isPlayer
                            ? 'border-amber-300/60 bg-amber-400/15'
                            : 'border-white/10 bg-white/5'
                        }`}
                      >
                        <div className="flex items-center justify-between font-mono font-bold">
                          <span className="text-amber-300">#{s.place}</span>
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: s.swatch }}
                          />
                        </div>
                        <p className="mt-1 truncate font-display text-[11px] font-bold text-white">
                          {s.isPlayer ? 'You' : s.name.split(' ')[0]}
                        </p>
                        <p className="flex items-center gap-1 font-mono text-[10px] text-slate-300 tabular-nums">
                          <Star className="h-2.5 w-2.5 text-amber-300" />
                          {s.stars} · {Math.round(s.progress)}%
                        </p>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.playAgain()}
                    className="btn w-full py-2.5 text-sm font-extrabold"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Play Next Round (20s Start)
                  </button>
                  <p className="text-center text-[10px] text-slate-400">
                    Points are for ranking only · Wins: {stats.wins} / {stats.races}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
