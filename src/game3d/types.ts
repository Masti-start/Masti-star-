export type GamePhase = 'lobby' | 'racing' | 'finished'

export interface RacerSpec {
  id: number
  name: string
  short: string
  primary: number
  accent: number
  glow: number
  swatch: string
}

export const RACER_SPECS: RacerSpec[] = [
  {
    id: 0,
    name: 'Gold Sovereign',
    short: 'Gold',
    primary: 0xd99b1e,
    accent: 0xffe07a,
    glow: 0xffc52e,
    swatch: '#f5b82e',
  },
  {
    id: 1,
    name: 'Violet Comet',
    short: 'Violet',
    primary: 0x7c3aed,
    accent: 0xc4b5fd,
    glow: 0xa855f7,
    swatch: '#8b5cf6',
  },
  {
    id: 2,
    name: 'Rose Nova',
    short: 'Rose',
    primary: 0xe11d6b,
    accent: 0xfda4c5,
    glow: 0xf43f8e,
    swatch: '#ec4899',
  },
  {
    id: 3,
    name: 'Emerald Ace',
    short: 'Emerald',
    primary: 0x059669,
    accent: 0x6ee7b7,
    glow: 0x10b981,
    swatch: '#10b981',
  },
]

export const LOBBY_SECONDS = 20
export const MAX_RACE_SECONDS = 30
export const TRACK_WIDTH = 16
export const TRACK_LENGTH = 840
export const LANE_CENTERS = [-4.5, -1.5, 1.5, 4.5] as const

export interface StandingEntry {
  id: number
  name: string
  swatch: string
  isPlayer: boolean
  place: number
  progress: number
  finishTime: number | null
  stars: number
}

export interface HudSnapshot {
  phase: GamePhase
  lobbyLeft: number
  raceLeft: number
  elapsed: number
  rank: number
  progressPct: number
  speedKmh: number
  boostPct: number
  boosting: boolean
  stars: number
  selectedRacer: number
  lastPoints: number
  standings: StandingEntry[]
  banner: string
  finishReason: 'line' | 'timer' | null
}

export interface LocalStats {
  totalPoints: number
  bestScore: number
  wins: number
  races: number
}

const STATS_KEY = 'masti_star_3d_stats_v1'

export function loadLocalStats(): LocalStats {
  try {
    const raw = localStorage.getItem(STATS_KEY)
    if (!raw) return { totalPoints: 0, bestScore: 0, wins: 0, races: 0 }
    const parsed = JSON.parse(raw) as Partial<LocalStats>
    return {
      totalPoints: Number(parsed.totalPoints) || 0,
      bestScore: Number(parsed.bestScore) || 0,
      wins: Number(parsed.wins) || 0,
      races: Number(parsed.races) || 0,
    }
  } catch {
    return { totalPoints: 0, bestScore: 0, wins: 0, races: 0 }
  }
}

export function saveLocalStats(stats: LocalStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats))
  } catch {
    // Ignore storage quota or privacy errors
  }
}
