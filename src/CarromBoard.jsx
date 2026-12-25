import React, { useEffect, useRef, useState } from 'react'
import { Crown, Flag, Sparkles } from 'lucide-react'

// Logical square board dimensions (both players share exact deterministic coords!)
const SIZE = 600
const FRAME = 36
const PLAY_MIN = FRAME
const PLAY_MAX = SIZE - FRAME
const CENTER = SIZE / 2

const COIN_R = 12
const STRIKER_R = 16
const POCKET_R = 23

const POCKETS = [
  { x: PLAY_MIN + 8, y: PLAY_MIN + 8 },
  { x: PLAY_MAX - 8, y: PLAY_MIN + 8 },
  { x: PLAY_MIN + 8, y: PLAY_MAX - 8 },
  { x: PLAY_MAX - 8, y: PLAY_MAX - 8 },
]

// White (Host) baseline at bottom; Black (Opponent) baseline at top
const WHITE_BASE_Y = PLAY_MAX - 72
const BLACK_BASE_Y = PLAY_MIN + 72
const BASE_MIN_X = PLAY_MIN + 76
const BASE_MAX_X = PLAY_MAX - 76

const TOTAL_PER_SIDE = 11 // Exact: 11 White, 11 Black, 1 Red Queen, 1 Striker

// Build symmetric Carrom rack: 1 Red Queen in center + 11 White + 11 Black arranged cleanly
function createInitialCoins() {
  const coins = []
  let id = 1

  // Red Queen right at the exact center
  coins.push({ id: id++, color: 'red', x: CENTER, y: CENTER, vx: 0, vy: 0, pocketed: false })

  // Inner ring: 6 coins (alternating White / Black)
  const r1 = COIN_R * 2 + 1.5
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 2
    coins.push({
      id: id++,
      color: i % 2 === 0 ? 'white' : 'black',
      x: CENTER + Math.cos(a) * r1,
      y: CENTER + Math.sin(a) * r1,
      vx: 0,
      vy: 0,
      pocketed: false,
    })
  }

  // Middle ring: 10 coins (5 White / 5 Black)
  const r2 = COIN_R * 4 + 2.5
  for (let i = 0; i < 10; i++) {
    const a = ((Math.PI * 2) / 10) * i - Math.PI / 2
    coins.push({
      id: id++,
      color: i % 2 === 0 ? 'white' : 'black',
      x: CENTER + Math.cos(a) * r2,
      y: CENTER + Math.sin(a) * r2,
      vx: 0,
      vy: 0,
      pocketed: false,
    })
  }

  // Outer symmetry ring: 6 remaining coins (3 White / 3 Black) => exact 11W + 11B + 1R!
  const r3 = COIN_R * 6 + 3.5
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i
    coins.push({
      id: id++,
      color: i % 2 === 0 ? 'white' : 'black',
      x: CENTER + Math.cos(a) * r3,
      y: CENTER + Math.sin(a) * r3,
      vx: 0,
      vy: 0,
      pocketed: false,
    })
  }

  return coins
}

function makeStriker(turn) {
  return {
    x: CENTER,
    y: turn === 'white' ? WHITE_BASE_Y : BLACK_BASE_Y,
    vx: 0,
    vy: 0,
    pocketed: false,
  }
}

// Find a free spot near board center when returning Red Queen or penalty coin
function findOpenSpot(coins, prefX = CENTER, prefY = CENTER) {
  const isClear = (x, y) =>
    coins.every(c => c.pocketed || Math.hypot(c.x - x, c.y - y) >= COIN_R * 2 + 2)
  if (isClear(prefX, prefY)) return { x: prefX, y: prefY }
  for (let rad = COIN_R * 2.2; rad < 140; rad += 8) {
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * 2 * i) / 16
      const tx = prefX + Math.cos(a) * rad
      const ty = prefY + Math.sin(a) * rad
      if (
        tx > PLAY_MIN + COIN_R + 10 &&
        tx < PLAY_MAX - COIN_R - 10 &&
        ty > PLAY_MIN + COIN_R + 10 &&
        ty < PLAY_MAX - COIN_R - 10 &&
        isClear(tx, ty)
      ) {
        return { x: tx, y: ty }
      }
    }
  }
  return { x: CENTER, y: CENTER }
}

// Find a safe baseline X coordinate for the striker that doesn't overlap any coin
function clampStrikerX(x, turn, coins) {
  const baseY = turn === 'white' ? WHITE_BASE_Y : BLACK_BASE_Y
  const clamped = Math.max(BASE_MIN_X, Math.min(BASE_MAX_X, x))
  const overlaps = tx =>
    coins.some(c => !c.pocketed && Math.hypot(c.x - tx, c.y - baseY) < COIN_R + STRIKER_R + 1.5)
  if (!overlaps(clamped)) return clamped
  for (let delta = 4; delta < 220; delta += 4) {
    if (clamped + delta <= BASE_MAX_X && !overlaps(clamped + delta)) return clamped + delta
    if (clamped - delta >= BASE_MIN_X && !overlaps(clamped - delta)) return clamped - delta
  }
  return clamped
}

// Resolve circle-circle elastic collision with slight damping
function resolveCollision(a, ra, ma, b, rb, mb, restitution = 0.9) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const dist = Math.hypot(dx, dy)
  const minDist = ra + rb
  if (dist === 0 || dist >= minDist) return

  const nx = dx / dist
  const ny = dy / dist
  const overlap = minDist - dist
  const invA = 1 / ma
  const invB = 1 / mb
  const invSum = invA + invB

  // Positional separation (prevents sticking)
  a.x -= nx * overlap * (invA / invSum)
  a.y -= ny * overlap * (invA / invSum)
  b.x += nx * overlap * (invB / invSum)
  b.y += ny * overlap * (invB / invSum)

  const rvx = b.vx - a.vx
  const rvy = b.vy - a.vy
  const velAlongNormal = rvx * nx + rvy * ny
  if (velAlongNormal > 0) return

  const j = (-(1 + restitution) * velAlongNormal) / invSum
  a.vx -= j * invA * nx
  a.vy -= j * invA * ny
  b.vx += j * invB * nx
  b.vy += j * invB * ny
}

export default function CarromBoard({
  myColor, // 'white' (host) | 'black' (challenger)
  whitePlayer,
  blackPlayer,
  channelRef,
  onWin,
  onForfeit,
}) {
  const canvasRef = useRef(null)
  const [sliderX, setSliderX] = useState(CENTER)
  const [hud, setHud] = useState({
    turn: 'white',
    whitePocketed: 0,
    blackPocketed: 0,
    queenOwner: null, // null | 'white' | 'black'
    queenPending: null, // null | 'white' | 'black'
    moving: false,
    banner: myColor === 'white' ? 'Your Turn · White' : 'Opponent Turn · White',
    winner: null,
  })

  // Mutable simulation state kept in ref for silky 60fps canvas rendering
  const simRef = useRef({
    coins: createInitialCoins(),
    striker: makeStriker('white'),
    turn: 'white',
    queenOwner: null,
    queenPending: null,
    moving: false,
    shotPocketed: [],
    strikerFouled: false,
    activeShooter: null,
    pocketAnims: [], // { x, y, px, py, color, t, r }
    particles: [], // { x, y, vx, vy, color, life }
    aim: { active: false, sx: CENTER, sy: WHITE_BASE_Y, dx: 0, dy: 0 },
    winner: null,
  })

  const bannerTimerRef = useRef(0)
  const flashBanner = (text, duration = 2300) => {
    setHud(prev => ({ ...prev, banner: text }))
    clearTimeout(bannerTimerRef.current)
    if (duration > 0) {
      bannerTimerRef.current = window.setTimeout(() => {
        setHud(prev => {
          if (prev.winner) return prev
          const turnLabel =
            prev.turn === myColor
              ? prev.queenPending === myColor
                ? 'Confirm Queen! Pocket your coin'
                : 'Your Turn'
              : `${prev.turn === 'white' ? whitePlayer?.name || 'White' : blackPlayer?.name || 'Black'}'s Turn`
          return { ...prev, banner: turnLabel }
        })
      }, duration)
    }
  }

  const syncHudFromSim = (extra = {}) => {
    const s = simRef.current
    const whitePocketed = s.coins.filter(c => c.color === 'white' && c.pocketed).length
    const blackPocketed = s.coins.filter(c => c.color === 'black' && c.pocketed).length
    setHud(prev => ({
      ...prev,
      turn: s.turn,
      whitePocketed,
      blackPocketed,
      queenOwner: s.queenOwner,
      queenPending: s.queenPending,
      moving: s.moving,
      winner: s.winner,
      ...extra,
    }))
  }

  // Flip coordinate system 180° for Black so BOTH players always shoot from their own bottom!
  const flip = myColor === 'black'
  const toScreen = (x, y) => (flip ? { x: SIZE - x, y: SIZE - y } : { x, y })
  const toLogical = (sx, sy) => (flip ? { x: SIZE - sx, y: SIZE - sy } : { x: sx, y: sy })

  const pointerToLogical = e => {
    const canvas = canvasRef.current
    if (!canvas) return { x: CENTER, y: CENTER }
    const rect = canvas.getBoundingClientRect()
    const clientX = e.touches ? e.touches[0].clientX : e.clientX
    const clientY = e.touches ? e.touches[0].clientY : e.clientY
    const sx = ((clientX - rect.left) / rect.width) * SIZE
    const sy = ((clientY - rect.top) / rect.height) * SIZE
    return toLogical(sx, sy)
  }

  // Execute a shot in logical coordinates (used both locally and when receiving opponent broadcast!)
  const launchShot = (strikerX, vx, vy, shooterColor) => {
    const s = simRef.current
    if (s.moving || s.winner) return
    s.striker = {
      x: clampStrikerX(strikerX, shooterColor, s.coins),
      y: shooterColor === 'white' ? WHITE_BASE_Y : BLACK_BASE_Y,
      vx,
      vy,
      pocketed: false,
    }
    s.moving = true
    s.shotPocketed = []
    s.strikerFouled = false
    s.activeShooter = shooterColor
    s.aim.active = false
    syncHudFromSim()
  }

  const spawnPocketEffect = (coin, pocket) => {
    const s = simRef.current
    s.pocketAnims.push({
      x: coin.x,
      y: coin.y,
      px: pocket.x,
      py: pocket.y,
      color: coin.color,
      r: coin.isStriker ? STRIKER_R : COIN_R,
      t: 0,
    })
    const burstColor =
      coin.color === 'red' ? '#fb7185' : coin.color === 'white' ? '#fef08a' : '#a78bfa'
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * 2 * i) / 16 + Math.random() * 0.25
      const spd = 1.6 + Math.random() * 3.2
      s.particles.push({
        x: pocket.x,
        y: pocket.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color: i % 3 === 0 ? '#fde047' : burstColor,
        life: 1,
      })
    }
  }

  // Resolve Carrom rules after every shot settles (Red Queen cover, Foul penalty, Bonus turn, Win!)
  const settleTurn = () => {
    const s = simRef.current
    const shooter = s.activeShooter || s.turn
    const opponent = shooter === 'white' ? 'black' : 'white'
    s.moving = false

    const ownPocketedNow = s.shotPocketed.filter(c => c === shooter).length
    const redPocketedNow = s.shotPocketed.includes('red')
    const redCoin = s.coins.find(c => c.color === 'red')
    let keepTurn = false
    let note = ''

    // Helper: return a pocketed coin of given color back to board center
    const returnOneCoin = color => {
      const pc = s.coins.find(c => c.color === color && c.pocketed)
      if (!pc) return false
      const spot = findOpenSpot(s.coins)
      pc.pocketed = false
      pc.x = spot.x
      pc.y = spot.y
      pc.vx = 0
      pc.vy = 0
      return true
    }

    // 1) Handle Foul (Striker pocketed!)
    if (s.strikerFouled) {
      const penaltyReturned = returnOneCoin(shooter)
      if (s.queenPending === shooter && redCoin) {
        const spot = findOpenSpot(s.coins)
        redCoin.pocketed = false
        redCoin.x = spot.x
        redCoin.y = spot.y
        s.queenPending = null
        note = 'Foul! Striker pocketed · Queen returned!'
      } else if (redPocketedNow && redCoin) {
        const spot = findOpenSpot(s.coins)
        redCoin.pocketed = false
        redCoin.x = spot.x
        redCoin.y = spot.y
        s.queenPending = null
        note = 'Foul! Striker pocketed · Queen returned!'
      } else {
        note = penaltyReturned
          ? 'Foul! Striker pocketed · 1 coin returned'
          : 'Foul! Striker pocketed'
      }
      keepTurn = false
    } else if (s.queenPending === shooter) {
      // 2) Queen Cover CONFIRM shot!
      if (ownPocketedNow > 0) {
        s.queenOwner = shooter
        s.queenPending = null
        keepTurn = true
        note = 'Queen Confirmed! Bonus turn!'
      } else if (redCoin) {
        const spot = findOpenSpot(s.coins)
        redCoin.pocketed = false
        redCoin.x = spot.x
        redCoin.y = spot.y
        s.queenPending = null
        keepTurn = false
        note = 'Queen not covered · Returned to center!'
      }
    } else if (redPocketedNow) {
      // 3) Just pocketed the Red Queen!
      if (ownPocketedNow > 0) {
        // Covered in the exact same shot!
        s.queenOwner = shooter
        s.queenPending = null
        keepTurn = true
        note = 'Queen Pocketed & Confirmed! Bonus turn!'
      } else {
        s.queenPending = shooter
        keepTurn = true
        note = 'Queen Pocketed! Confirm with your coin next!'
      }
    } else if (ownPocketedNow > 0) {
      keepTurn = true
      note = 'Nice Shot! Bonus turn!'
    }

    // Check Win Condition (NO time limit — ends when ALL 11 coins of a player are cleared AND Queen resolved!)
    const whiteLeft = s.coins.filter(c => c.color === 'white' && !c.pocketed).length
    const blackLeft = s.coins.filter(c => c.color === 'black' && !c.pocketed).length
    const queenOnBoard = redCoin && !redCoin.pocketed

    // Prevent clearing last coin while Queen is still sitting unpocketed on the board
    if (whiteLeft === 0 && (queenOnBoard || s.queenPending === 'white')) {
      returnOneCoin('white')
      keepTurn = false
      note = 'Must pocket & confirm Red Queen first!'
    } else if (blackLeft === 0 && (queenOnBoard || s.queenPending === 'black')) {
      returnOneCoin('black')
      keepTurn = false
      note = 'Must pocket & confirm Red Queen first!'
    }

    const finalWhiteLeft = s.coins.filter(c => c.color === 'white' && !c.pocketed).length
    const finalBlackLeft = s.coins.filter(c => c.color === 'black' && !c.pocketed).length

    if (finalWhiteLeft === 0) {
      s.winner = 'white'
      syncHudFromSim({ banner: 'White Clears the Board! Winner!' })
      if (shooter === myColor) broadcastState()
      onWin?.('white')
      return
    }
    if (finalBlackLeft === 0) {
      s.winner = 'black'
      syncHudFromSim({ banner: 'Black Clears the Board! Winner!' })
      if (shooter === myColor) broadcastState()
      onWin?.('black')
      return
    }

    s.turn = keepTurn ? shooter : opponent
    const safeX = clampStrikerX(CENTER, s.turn, s.coins)
    s.striker = {
      x: safeX,
      y: s.turn === 'white' ? WHITE_BASE_Y : BLACK_BASE_Y,
      vx: 0,
      vy: 0,
      pocketed: false,
    }
    if (s.turn === myColor) setSliderX(safeX)
    syncHudFromSim()
    if (note) flashBanner(note, 2600)
    else flashBanner(s.turn === myColor ? 'Your Turn' : 'Opponent Turn', 1800)

    // Authoritative snapshot from the shooter keeps both devices 100% locked in sync!
    if (shooter === myColor) {
      broadcastState()
    }
  }

  const broadcastState = () => {
    const s = simRef.current
    channelRef?.current?.send({
      type: 'broadcast',
      event: 'carrom_state',
      payload: {
        coins: s.coins.map(c => ({
          id: c.id,
          color: c.color,
          x: Math.round(c.x * 10) / 10,
          y: Math.round(c.y * 10) / 10,
          pocketed: c.pocketed,
        })),
        turn: s.turn,
        queenOwner: s.queenOwner,
        queenPending: s.queenPending,
        winner: s.winner,
      },
    })
  }

  // Listen to opponent shots & authoritative state snapshots
  useEffect(() => {
    const ch = channelRef?.current
    if (!ch) return
    const onShot = ({ payload }) => {
      if (!payload || payload.shooter === myColor) return
      launchShot(payload.strikerX, payload.vx, payload.vy, payload.shooter)
    }
    const onState = ({ payload }) => {
      if (!payload) return
      const s = simRef.current
      if (Array.isArray(payload.coins)) {
        s.coins = payload.coins.map(c => ({ ...c, vx: 0, vy: 0 }))
      }
      s.moving = false
      s.turn = payload.turn || s.turn
      s.queenOwner = payload.queenOwner ?? null
      s.queenPending = payload.queenPending ?? null
      s.winner = payload.winner ?? null
      const safeX = clampStrikerX(CENTER, s.turn, s.coins)
      s.striker = {
        x: safeX,
        y: s.turn === 'white' ? WHITE_BASE_Y : BLACK_BASE_Y,
        vx: 0,
        vy: 0,
        pocketed: false,
      }
      if (s.turn === myColor) setSliderX(safeX)
      syncHudFromSim()
      if (payload.winner) onWin?.(payload.winner)
    }

    ch.on('broadcast', { event: 'carrom_shot' }, onShot)
    ch.on('broadcast', { event: 'carrom_state' }, onState)
  }, [channelRef?.current, myColor])

  // Main 60 FPS Physics + Canvas Render Loop
  useEffect(() => {
    let raf = 0
    const SUBSTEPS = 3
    const FRICTION = Math.pow(0.9845, 1 / SUBSTEPS)

    const stepPhysics = () => {
      const s = simRef.current

      // Animate pocketed coins spiraling into dark pockets
      s.pocketAnims = s.pocketAnims.filter(pa => {
        pa.t += 0.08
        return pa.t < 1
      })
      s.particles = s.particles.filter(pt => {
        pt.x += pt.vx
        pt.y += pt.vy
        pt.vx *= 0.94
        pt.vy *= 0.94
        pt.life -= 0.04
        return pt.life > 0
      })

      if (!s.moving) return

      for (let sub = 0; sub < SUBSTEPS; sub++) {
        // Integrate coins
        for (const c of s.coins) {
          if (c.pocketed) continue
          c.x += c.vx / SUBSTEPS
          c.y += c.vy / SUBSTEPS
          c.vx *= FRICTION
          c.vy *= FRICTION
          if (c.x < PLAY_MIN + COIN_R) {
            c.x = PLAY_MIN + COIN_R
            c.vx = Math.abs(c.vx) * 0.85
          } else if (c.x > PLAY_MAX - COIN_R) {
            c.x = PLAY_MAX - COIN_R
            c.vx = -Math.abs(c.vx) * 0.85
          }
          if (c.y < PLAY_MIN + COIN_R) {
            c.y = PLAY_MIN + COIN_R
            c.vy = Math.abs(c.vy) * 0.85
          } else if (c.y > PLAY_MAX - COIN_R) {
            c.y = PLAY_MAX - COIN_R
            c.vy = -Math.abs(c.vy) * 0.85
          }
        }

        // Integrate striker
        if (!s.striker.pocketed) {
          s.striker.x += s.striker.vx / SUBSTEPS
          s.striker.y += s.striker.vy / SUBSTEPS
          s.striker.vx *= FRICTION
          s.striker.vy *= FRICTION
          if (s.striker.x < PLAY_MIN + STRIKER_R) {
            s.striker.x = PLAY_MIN + STRIKER_R
            s.striker.vx = Math.abs(s.striker.vx) * 0.85
          } else if (s.striker.x > PLAY_MAX - STRIKER_R) {
            s.striker.x = PLAY_MAX - STRIKER_R
            s.striker.vx = -Math.abs(s.striker.vx) * 0.85
          }
          if (s.striker.y < PLAY_MIN + STRIKER_R) {
            s.striker.y = PLAY_MIN + STRIKER_R
            s.striker.vy = Math.abs(s.striker.vy) * 0.85
          } else if (s.striker.y > PLAY_MAX - STRIKER_R) {
            s.striker.y = PLAY_MAX - STRIKER_R
            s.striker.vy = -Math.abs(s.striker.vy) * 0.85
          }
        }

        // Coin-Coin collisions
        for (let i = 0; i < s.coins.length; i++) {
          const a = s.coins[i]
          if (a.pocketed) continue
          for (let j = i + 1; j < s.coins.length; j++) {
            const b = s.coins[j]
            if (b.pocketed) continue
            resolveCollision(a, COIN_R, 1, b, COIN_R, 1, 0.92)
          }
          // Striker-Coin collision (striker mass = 1.65x coin!)
          if (!s.striker.pocketed) {
            resolveCollision(s.striker, STRIKER_R, 1.65, a, COIN_R, 1, 0.92)
          }
        }

        // Pocket checks
        for (const p of POCKETS) {
          for (const c of s.coins) {
            if (!c.pocketed && Math.hypot(c.x - p.x, c.y - p.y) < POCKET_R - 1) {
              c.pocketed = true
              c.vx = 0
              c.vy = 0
              s.shotPocketed.push(c.color)
              spawnPocketEffect(c, p)
            }
          }
          if (!s.striker.pocketed && Math.hypot(s.striker.x - p.x, s.striker.y - p.y) < POCKET_R - 2) {
            s.striker.pocketed = true
            s.striker.vx = 0
            s.striker.vy = 0
            s.strikerFouled = true
            spawnPocketEffect({ ...s.striker, color: 'striker', isStriker: true }, p)
          }
        }
      }

      // Stop check
      let anyMoving = false
      if (!s.striker.pocketed) {
        if (Math.hypot(s.striker.vx, s.striker.vy) > 0.14) anyMoving = true
        else {
          s.striker.vx = 0
          s.striker.vy = 0
        }
      }
      for (const c of s.coins) {
        if (c.pocketed) continue
        if (Math.hypot(c.vx, c.vy) > 0.14) anyMoving = true
        else {
          c.vx = 0
          c.vy = 0
        }
      }

      if (!anyMoving) {
        settleTurn()
      }
    }

    const drawCoin = (ctx, x, y, r, color, alpha = 1) => {
      ctx.save()
      ctx.globalAlpha = alpha
      // Subtle grounded drop shadow
      ctx.beginPath()
      ctx.arc(x + 2, y + 3, r, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(20,8,0,0.38)'
      ctx.fill()

      const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.15, x, y, r)
      if (color === 'white') {
        grad.addColorStop(0, '#ffffff')
        grad.addColorStop(0.65, '#f5e6c8')
        grad.addColorStop(1, '#c5a574')
      } else if (color === 'black') {
        grad.addColorStop(0, '#5a5366')
        grad.addColorStop(0.6, '#231d29')
        grad.addColorStop(1, '#0c0810')
      } else if (color === 'red') {
        grad.addColorStop(0, '#ff8da1')
        grad.addColorStop(0.55, '#e11d48')
        grad.addColorStop(1, '#7f1232')
      } else {
        // Striker (pearlescent gold-ivory!)
        grad.addColorStop(0, '#ffffff')
        grad.addColorStop(0.5, '#fef08a')
        grad.addColorStop(1, '#b45309')
      }

      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fillStyle = grad
      ctx.fill()

      // Carved inner concentric rings for authentic wooden Carrom look
      ctx.beginPath()
      ctx.arc(x, y, r * 0.72, 0, Math.PI * 2)
      ctx.strokeStyle =
        color === 'white'
          ? 'rgba(130,90,40,0.4)'
          : color === 'black'
            ? 'rgba(255,255,255,0.2)'
            : color === 'red'
              ? 'rgba(254,240,138,0.65)'
              : 'rgba(120,53,15,0.55)'
      ctx.lineWidth = 1.6
      ctx.stroke()

      if (color === 'red') {
        ctx.fillStyle = '#fef08a'
        ctx.beginPath()
        ctx.arc(x, y, r * 0.25, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    const render = () => {
      stepPhysics()
      const canvas = canvasRef.current
      if (!canvas) {
        raf = requestAnimationFrame(render)
        return
      }
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      ctx.clearRect(0, 0, SIZE, SIZE)

      // 1) Outer Mahogany Frame
      const frameGrad = ctx.createLinearGradient(0, 0, SIZE, SIZE)
      frameGrad.addColorStop(0, '#4c2410')
      frameGrad.addColorStop(0.5, '#2b1207')
      frameGrad.addColorStop(1, '#1d0b04')
      ctx.fillStyle = frameGrad
      ctx.beginPath()
      ctx.roundRect(0, 0, SIZE, SIZE, 28)
      ctx.fill()
      ctx.strokeStyle = 'rgba(250,204,21,0.55)'
      ctx.lineWidth = 3
      ctx.stroke()

      // 2) Polished Warm Maple Playfield
      const woodGrad = ctx.createRadialGradient(CENTER, CENTER, 40, CENTER, CENTER, 360)
      woodGrad.addColorStop(0, '#f8e6be')
      woodGrad.addColorStop(0.65, '#ebd09a')
      woodGrad.addColorStop(1, '#cfa462')
      ctx.fillStyle = woodGrad
      ctx.beginPath()
      ctx.roundRect(PLAY_MIN, PLAY_MIN, PLAY_MAX - PLAY_MIN, PLAY_MAX - PLAY_MIN, 16)
      ctx.fill()

      // Inner crisp border
      ctx.strokeStyle = '#5c2d12'
      ctx.lineWidth = 2.5
      ctx.strokeRect(PLAY_MIN + 2, PLAY_MIN + 2, PLAY_MAX - PLAY_MIN - 4, PLAY_MAX - PLAY_MIN - 4)

      // 3) Traditional Carrom Markings (rosette, diagonal arrows, baselines)
      ctx.save()
      ctx.strokeStyle = 'rgba(92,45,18,0.45)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(CENTER, CENTER, 62, 0, Math.PI * 2)
      ctx.stroke()
      ctx.strokeStyle = '#b91c1c'
      ctx.beginPath()
      ctx.arc(CENTER, CENTER, 19, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = 'rgba(185,28,28,0.16)'
      ctx.fill()

      // Compass star decoration
      ctx.strokeStyle = 'rgba(92,45,18,0.32)'
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 4) * i
        ctx.beginPath()
        ctx.moveTo(CENTER + Math.cos(a) * 20, CENTER + Math.sin(a) * 20)
        ctx.lineTo(CENTER + Math.cos(a) * 61, CENTER + Math.sin(a) * 61)
        ctx.stroke()
      }

      // Diagonal foul arrows
      const arrowOffsets = [
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
      ]
      ctx.strokeStyle = 'rgba(92,45,18,0.4)'
      ctx.lineWidth = 2
      for (const [ox, oy] of arrowOffsets) {
        ctx.beginPath()
        ctx.moveTo(CENTER + ox * 92, CENTER + oy * 92)
        ctx.lineTo(CENTER + ox * 195, CENTER + oy * 195)
        ctx.stroke()
      }

      // Baselines (top & bottom horizontal + red end-circles)
      for (const by of [WHITE_BASE_Y, BLACK_BASE_Y]) {
        ctx.strokeStyle = '#5c2d12'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(BASE_MIN_X, by - 12)
        ctx.lineTo(BASE_MAX_X, by - 12)
        ctx.moveTo(BASE_MIN_X, by + 12)
        ctx.lineTo(BASE_MAX_X, by + 12)
        ctx.stroke()
        for (const bx of [BASE_MIN_X, BASE_MAX_X]) {
          ctx.beginPath()
          ctx.arc(bx, by, 12, 0, Math.PI * 2)
          ctx.fillStyle = '#dc2626'
          ctx.fill()
          ctx.strokeStyle = '#450a0a'
          ctx.lineWidth = 1.6
          ctx.stroke()
        }
      }
      ctx.restore()

      // 4) 4 Deep Corner Pockets
      for (const p of POCKETS) {
        const sp = toScreen(p.x, p.y)
        const pg = ctx.createRadialGradient(sp.x, sp.y, 2, sp.x, sp.y, POCKET_R + 4)
        pg.addColorStop(0, '#000000')
        pg.addColorStop(0.75, '#0b0604')
        pg.addColorStop(1, '#3b1e0e')
        ctx.beginPath()
        ctx.arc(sp.x, sp.y, POCKET_R, 0, Math.PI * 2)
        ctx.fillStyle = pg
        ctx.fill()
        ctx.strokeStyle = 'rgba(250,204,21,0.3)'
        ctx.lineWidth = 1.5
        ctx.stroke()
      }

      const s = simRef.current

      // 5) Pocket Spiral Animations
      for (const pa of s.pocketAnims) {
        const cx = pa.x + (pa.px - pa.x) * pa.t
        const cy = pa.y + (pa.py - pa.y) * pa.t
        const sp = toScreen(cx, cy)
        drawCoin(ctx, sp.x, sp.y, pa.r * (1 - pa.t * 0.72), pa.color, 1 - pa.t)
      }

      // 6) Active Coins on Board
      for (const c of s.coins) {
        if (c.pocketed) continue
        const sp = toScreen(c.x, c.y)
        drawCoin(ctx, sp.x, sp.y, COIN_R, c.color)
      }

      // 7) Slingshot Aim Guideline & Power Ring
      if (s.aim.active && !s.moving && s.turn === myColor) {
        const st = toScreen(s.striker.x, s.striker.y)
        const vxL = -s.aim.dx
        const vyL = -s.aim.dy
        const mag = Math.hypot(vxL, vyL)
        if (mag > 6) {
          const aimVec = toScreen(s.striker.x + vxL * 2.4, s.striker.y + vyL * 2.4)
          const pullEnd = toScreen(s.striker.x + s.aim.dx, s.striker.y + s.aim.dy)
          const powerPct = Math.min(1, mag / 115)

          ctx.save()
          // Glowing tension ring
          ctx.beginPath()
          ctx.arc(st.x, st.y, STRIKER_R + 10 + powerPct * 22, 0, Math.PI * 2)
          ctx.strokeStyle =
            powerPct > 0.7 ? 'rgba(244,63,94,0.75)' : 'rgba(250,204,21,0.8)'
          ctx.lineWidth = 3
          ctx.stroke()

          // Pull handle line
          ctx.beginPath()
          ctx.moveTo(st.x, st.y)
          ctx.lineTo(pullEnd.x, pullEnd.y)
          ctx.strokeStyle = 'rgba(255,255,255,0.65)'
          ctx.lineWidth = 2.5
          ctx.stroke()

          // Forward dotted trajectory line
          ctx.setLineDash([7, 7])
          ctx.beginPath()
          ctx.moveTo(st.x, st.y)
          ctx.lineTo(aimVec.x, aimVec.y)
          ctx.strokeStyle = 'rgba(15,23,42,0.85)'
          ctx.lineWidth = 3
          ctx.stroke()
          ctx.restore()
        }
      }

      // 8) Striker
      if (!s.striker.pocketed) {
        const st = toScreen(s.striker.x, s.striker.y)
        drawCoin(ctx, st.x, st.y, STRIKER_R, 'striker')
        if (!s.moving && s.turn === myColor && !s.winner) {
          ctx.save()
          ctx.beginPath()
          ctx.arc(st.x, st.y, STRIKER_R + 5, 0, Math.PI * 2)
          ctx.strokeStyle = 'rgba(250,204,21,0.9)'
          ctx.lineWidth = 2.5
          ctx.stroke()
          ctx.restore()
        }
      }

      // 9) Golden Pocket Sparkle Particles
      for (const pt of s.particles) {
        const sp = toScreen(pt.x, pt.y)
        ctx.save()
        ctx.globalAlpha = Math.max(0, pt.life)
        ctx.fillStyle = pt.color
        ctx.beginPath()
        ctx.arc(sp.x, sp.y, 4 * pt.life, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }

      raf = requestAnimationFrame(render)
    }

    raf = requestAnimationFrame(render)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(bannerTimerRef.current)
    }
  }, [myColor])

  // Pointer aim & release (only active when it's your turn and board is still!)
  const onPointerDown = e => {
    const s = simRef.current
    if (s.moving || s.winner || s.turn !== myColor) return
    const pt = pointerToLogical(e)
    const dist = Math.hypot(pt.x - s.striker.x, pt.y - s.striker.y)
    if (dist <= STRIKER_R + 36) {
      e.preventDefault()
      s.aim = { active: true, sx: s.striker.x, sy: s.striker.y, dx: 0, dy: 0 }
    }
  }

  const onPointerMove = e => {
    const s = simRef.current
    if (!s.aim.active) return
    e.preventDefault()
    const pt = pointerToLogical(e)
    let dx = pt.x - s.striker.x
    let dy = pt.y - s.striker.y
    const mag = Math.hypot(dx, dy)
    const maxPull = 115
    if (mag > maxPull) {
      dx = (dx / mag) * maxPull
      dy = (dy / mag) * maxPull
    }
    s.aim.dx = dx
    s.aim.dy = dy
  }

  const onPointerUp = () => {
    const s = simRef.current
    if (!s.aim.active) return
    const { dx, dy } = s.aim
    s.aim.active = false
    const mag = Math.hypot(dx, dy)
    if (mag < 10) return // canceled tiny tap
    const speedScale = 0.21
    const vx = -dx * speedScale
    const vy = -dy * speedScale
    const strikerX = s.striker.x
    launchShot(strikerX, vx, vy, myColor)
    channelRef?.current?.send({
      type: 'broadcast',
      event: 'carrom_shot',
      payload: { strikerX, vx, vy, shooter: myColor },
    })
  }

  const handleSlider = val => {
    const s = simRef.current
    if (s.moving || s.winner || s.turn !== myColor) return
    const num = Number(val)
    const clamped = clampStrikerX(num, myColor, s.coins)
    s.striker.x = clamped
    setSliderX(clamped)
  }

  const myTurn = hud.turn === myColor && !hud.moving && !hud.winner

  return (
    <div className="space-y-2.5 select-none">
      {/* Live 1v1 Scoreboard Header (White vs Black + Queen Status!) */}
      <div className="grid grid-cols-3 items-center gap-2 rounded-2xl border border-amber-300/40 bg-black px-3 py-2 text-white">
        <div
          className={`flex items-center gap-2 rounded-xl px-2 py-1 ${
            hud.turn === 'white' ? 'bg-amber-400/20 ring-1 ring-amber-300' : ''
          }`}
        >
          <span className="h-5 w-5 shrink-0 rounded-full border-2 border-amber-200 bg-gradient-to-br from-white to-[#d6bc8e]" />
          <div className="min-w-0">
            <p className="truncate text-[10px] font-bold text-white/75">
              {whitePlayer?.name || 'White'} {myColor === 'white' ? '(You)' : ''}
            </p>
            <p className="font-mono text-xs font-extrabold text-[#fde047] tabular-nums">
              {hud.whitePocketed}/{TOTAL_PER_SIDE}
            </p>
          </div>
        </div>

        <div className="text-center">
          <p className="inline-flex items-center gap-1 rounded-full border border-rose-400/50 bg-rose-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-200">
            <Crown className="h-3 w-3 text-[#fde047]" />
            {hud.queenOwner
              ? `${hud.queenOwner === 'white' ? 'W' : 'B'}`
              : hud.queenPending
                ? 'Cover!'
                : 'Red'}
          </p>
          <p className="mt-0.5 text-[9px] font-bold text-white/55">∞ No Limit</p>
        </div>

        <div
          className={`flex items-center justify-end gap-2 rounded-xl px-2 py-1 text-right ${
            hud.turn === 'black' ? 'bg-violet-500/25 ring-1 ring-violet-300' : ''
          }`}
        >
          <div className="min-w-0">
            <p className="truncate text-[10px] font-bold text-white/75">
              {blackPlayer?.name || 'Black'} {myColor === 'black' ? '(You)' : ''}
            </p>
            <p className="font-mono text-xs font-extrabold text-violet-200 tabular-nums">
              {hud.blackPocketed}/{TOTAL_PER_SIDE}
            </p>
          </div>
          <span className="h-5 w-5 shrink-0 rounded-full border-2 border-white/40 bg-gradient-to-br from-[#645c70] to-[#120e17]" />
        </div>
      </div>

      {/* Live Turn / Red Queen Cover Status Strip */}
      <div
        className={`flex items-center justify-center gap-1.5 rounded-full border px-3 py-1.5 text-center text-xs font-bold ${
          hud.queenPending === myColor
            ? 'border-rose-300 bg-rose-500/25 text-rose-100 animate-pulse'
            : myTurn
              ? 'border-amber-300/70 bg-amber-400/20 text-[#fde68a]'
              : 'border-white/15 bg-black/80 text-white/70'
        }`}
      >
        <Sparkles className="h-3.5 w-3.5" />
        <span>{hud.banner}</span>
      </div>

      {/* Silky 60 FPS HTML5 Canvas Carrom Board */}
      <div className="mx-auto w-full max-w-[420px] touch-none">
        <canvas
          ref={canvasRef}
          width={SIZE}
          height={SIZE}
          onMouseDown={onPointerDown}
          onMouseMove={onPointerMove}
          onMouseUp={onPointerUp}
          onMouseLeave={onPointerUp}
          onTouchStart={onPointerDown}
          onTouchMove={onPointerMove}
          onTouchEnd={onPointerUp}
          className="aspect-square w-full cursor-crosshair rounded-[24px] shadow-[0_18px_42px_rgba(0,0,0,0.85)]"
        />
      </div>

      {/* Baseline Striker Position Slider (Active on Your Turn!) */}
      <div className="space-y-1.5 rounded-2xl border border-amber-300/30 bg-black p-3 text-white">
        <div className="flex items-center justify-between text-[10px] font-bold text-white/75">
          <span>{myTurn ? 'Slide striker → then pull back on striker to shoot!' : 'Waiting for opponent shot…'}</span>
          <span className="font-mono uppercase text-[#fde047]">{myColor}</span>
        </div>
        <input
          type="range"
          min={BASE_MIN_X}
          max={BASE_MAX_X}
          value={flip ? SIZE - sliderX : sliderX}
          disabled={!myTurn}
          onChange={e => {
            const v = Number(e.target.value)
            handleSlider(flip ? SIZE - v : v)
          }}
          className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-[#facc15] disabled:opacity-40"
        />
        {onForfeit && (
          <button
            type="button"
            onClick={() => onForfeit(myColor === 'white' ? 'black' : 'white')}
            className="mt-1 inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-full border border-rose-400/35 bg-rose-500/10 py-1.5 text-[11px] font-bold text-rose-200 hover:bg-rose-500/20"
          >
            <Flag className="h-3 w-3" />
            Forfeit Match
          </button>
        )}
      </div>
    </div>
  )
}
