import React, { memo, useEffect, useRef, useState } from 'react'
import { Volume2, X } from 'lucide-react'
import { PATHS } from './assets'
import { db } from './supabase'

export const GIFTS = {
  5000: '5k',
  100000: '100k',
  1000000: '1M',
  10000000: '10M',
  15000000: '15M',
  50000000: '50M',
  100000000: '100M',
}

export const GIFT_META = {
  5000: { label: 'Moon Spark', short: '5k' },
  100000: { label: 'Ruby Heart', short: '100k' },
  1000000: { label: 'Gold Burst', short: '1M' },
  10000000: { label: 'Royal Jet', short: '10M' },
  15000000: { label: 'Mega Shower', short: '15M' },
  50000000: { label: 'Cyber Bike', short: '50M' },
  100000000: { label: 'Golden Angel', short: '100M' },
}

let assetsVersion = 0

export const url = key => {
  const path = PATHS[key]
  return path ? db.storage.from('app-assets').getPublicUrl(path).data.publicUrl : ''
}

export function useAssetsVersion() {
  const [v, setV] = useState(assetsVersion)
  useEffect(() => {
    const sync = () => setV(assetsVersion)
    window.addEventListener('ms-assets-updated', sync)
    return () => window.removeEventListener('ms-assets-updated', sync)
  }, [])
  return v
}

function matchKeyFromFile(folder, name) {
  const lower = `${folder}/${name}`.toLowerCase()
  if (!lower.endsWith('.mp4') && !lower.endsWith('.webm') && !lower.endsWith('.mov')) return null
  if (folder.toLowerCase().includes('rocket')) {
    const m = name.toLowerCase().match(/level\s*([1-5])/)
    return m ? `rocket_${m[1]}` : null
  }
  return null
}

// Automatically loads app_assets_config AND discovers exact compressed rocket filenames
// from Supabase Storage (`vip-cards/Rocket` or `vip-cards/rocket`) so Level 1..5 always play.
export async function loadAssets() {
  try {
    const { data } = await db.from('app_assets_config').select('*')
    const configuredKeys = new Set()
    data?.forEach(r => {
      if (r.key && r.path) {
        PATHS[r.key] = r.path
        configuredKeys.add(r.key)
      }
    })

    // Auto-discover Level 1-5 rocket videos from bucket if any are missing
    const needRockets = [1, 2, 3, 4, 5].some(n => !configuredKeys.has(`rocket_${n}`))
    if (needRockets) {
      for (const folder of ['vip-cards/Rocket', 'vip-cards/rocket']) {
        const { data: files, error } = await db.storage
          .from('app-assets')
          .list(folder, { limit: 50 })
        if (!error && files?.length) {
          const picked = {}
          // Sort so compressed files win ties consistently
          const sorted = [...files].sort((a, b) => {
            const ac = a.name.toLowerCase().includes('compressed') ? 0 : 1
            const bc = b.name.toLowerCase().includes('compressed') ? 0 : 1
            return ac - bc || a.name.localeCompare(b.name)
          })
          for (const f of sorted) {
            const k = matchKeyFromFile(folder, f.name)
            if (k && !picked[k] && !configuredKeys.has(k)) {
              picked[k] = `${folder}/${f.name}`
            }
          }
          Object.entries(picked).forEach(([k, p]) => {
            PATHS[k] = p
            configuredKeys.add(k)
          })
          if ([1, 2, 3, 4, 5].every(n => configuredKeys.has(`rocket_${n}`))) break
        }
      }
    }
  } finally {
    assetsVersion++
    window.dispatchEvent(new Event('ms-assets-updated'))
  }
}

export const clip = e =>
  url(
    e.kind === 'gift'
      ? `gift_${e.data?.amount}`
      : e.kind === 'entry'
        ? `entry_${e.data?.badge}`
        : `rocket_${e.data?.level}`
  )

// Detect whether a video frame uses green-screen, blue-screen, or black background
function detectBgMode(data, w, h) {
  const stepX = Math.max(1, Math.floor(w * 0.08))
  const stepY = Math.max(1, Math.floor(h * 0.08))
  let greenHits = 0
  let blueHits = 0
  let blackHits = 0
  let total = 0

  const samplePoint = (x, y) => {
    const idx = (y * w + x) * 4
    const r = data[idx]
    const g = data[idx + 1]
    const b = data[idx + 2]
    total++
    if (g > 75 && g > r * 1.25 && g > b * 1.25) greenHits++
    else if (b > 75 && b > r * 1.25 && b > g * 1.25) blueHits++
    else if (r < 52 && g < 52 && b < 52) blackHits++
  }

  for (let y = 1; y < h - 1; y += stepY) {
    samplePoint(1, y)
    samplePoint(Math.min(w - 2, 4), y)
    samplePoint(w - 2, y)
    samplePoint(Math.max(1, w - 5), y)
  }
  for (let x = 1; x < w - 1; x += stepX) {
    samplePoint(x, 1)
    samplePoint(x, h - 2)
  }

  if (total === 0) return 'black'
  if (greenHits / total >= 0.45) return 'green'
  if (blueHits / total >= 0.45) return 'blue'
  if (blackHits / total >= 0.35) return 'black'
  return 'black'
}

// Applies real-time smart chroma-keying (green screen, blue screen, OR black luma-to-alpha)
// in-place onto RGBA ImageData so EVERY animation renders genuinely transparent.
function applySmartChromaKey(d, mode, threshold, softness) {
  const invSoft = 1 / Math.max(1, softness)
  if (mode === 'green') {
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i]
      const g = d[i + 1]
      const b = d[i + 2]
      const maxRB = r > b ? r : b
      const excess = g - maxRB
      if (excess > 34 && g > 65) {
        d[i + 3] = 0
      } else if (excess > 8 && g > 45) {
        const t = (34 - excess) / 26
        d[i + 3] = Math.max(0, Math.min(255, Math.round(t * 255)))
        // Despill green edge halo cleanly
        d[i + 1] = Math.min(g, maxRB + 6)
      }
    }
    return
  }

  if (mode === 'blue') {
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i]
      const g = d[i + 1]
      const b = d[i + 2]
      const maxRG = r > g ? r : g
      const excess = b - maxRG
      if (excess > 34 && b > 65) {
        d[i + 3] = 0
      } else if (excess > 8 && b > 45) {
        const t = (34 - excess) / 26
        d[i + 3] = Math.max(0, Math.min(255, Math.round(t * 255)))
        d[i + 2] = Math.min(b, maxRG + 6)
      }
    }
    return
  }

  // Default: smooth black luma-to-alpha removal with gentle halo boost
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i]
    const g = d[i + 1]
    const b = d[i + 2]
    const lum = r > g ? (r > b ? r : b) : g > b ? g : b
    if (lum <= threshold) {
      d[i + 3] = 0
    } else {
      const alphaNorm = lum >= threshold + softness ? 1 : (lum - threshold) * invSoft
      d[i + 3] = Math.min(255, Math.round(alphaNorm * 255))
      if (alphaNorm < 0.99 && alphaNorm > 0.06) {
        const boost = Math.min(2.0, 1 / (alphaNorm + 0.14))
        d[i] = r * boost > 255 ? 255 : Math.round(r * boost)
        d[i + 1] = g * boost > 255 ? 255 : Math.round(g * boost)
        d[i + 2] = b * boost > 255 ? 255 : Math.round(b * boost)
      }
    }
  }
}

// Converts black/green/blue-background MP4 frame/rocket/gift/entry videos into crisp,
// real-time alpha transparency. When autoCrop is enabled, empty padding around artwork
// is trimmed symmetrically around the video center so frames fit avatars proportionally.
export const ChromaVideo = memo(function ChromaVideo({
  src,
  className = '',
  maxSize = 240,
  threshold = 14,
  softness = 64,
  autoCrop = false,
  radialHole = false,
  darkBackdrop = false,
  onError: onMediaError,
}) {
  const canvasRef = useRef(null)
  const [fallback, setFallback] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setFallback(false)
    setReady(false)
    if (!src) return

    let active = true
    let rafId = 0
    let rvfcId = 0
    let tainted = false
    let markedReady = false
    let useRvfc = false
    let cropSampleCount = 0
    let cropHalfPx = 0
    let bgMode = null

    const video = document.createElement('video')
    video.crossOrigin = 'anonymous'
    video.src = src
    video.muted = true
    video.loop = true
    video.playsInline = true
    video.autoplay = true
    video.preload = 'auto'
    video.setAttribute('playsinline', '')
    video.setAttribute('webkit-playsinline', '')
    video.setAttribute('muted', '')

    const off = document.createElement('canvas')
    const offCtx = off.getContext('2d', { willReadFrequently: true })
    const outWork = document.createElement('canvas')
    const outWorkCtx = outWork.getContext('2d', { willReadFrequently: true })

    const scheduleNext = () => {
      if (!active || tainted) return
      if (useRvfc && typeof video.requestVideoFrameCallback === 'function') {
        rvfcId = video.requestVideoFrameCallback(() => renderFrame())
      } else {
        rafId = requestAnimationFrame(() => renderFrame())
      }
    }

    const renderFrame = () => {
      if (!active || tainted) return
      const canvas = canvasRef.current
      if (!canvas || !offCtx || !outWorkCtx || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
        rafId = requestAnimationFrame(() => renderFrame())
        return
      }

      const vw = video.videoWidth
      const vh = video.videoHeight
      let sx = 0
      let sy = 0
      let sw = vw
      let sh = vh

      // Detect background color mode (green / blue / black) on first ready frame
      if (!bgMode || (autoCrop && cropSampleCount < 6)) {
        const probeSize = 96
        const pScale = probeSize / Math.max(vw, vh)
        const pw = Math.max(1, Math.round(vw * pScale))
        const ph = Math.max(1, Math.round(vh * pScale))
        if (off.width !== pw || off.height !== ph) {
          off.width = pw
          off.height = ph
        }
        try {
          offCtx.drawImage(video, 0, 0, pw, ph)
          const pd = offCtx.getImageData(0, 0, pw, ph).data
          if (!bgMode) {
            bgMode = detectBgMode(pd, pw, ph)
          }
          if (autoCrop && cropSampleCount < 6) {
            const cx = pw * 0.5
            const cy = ph * 0.5
            let maxDist = 0
            let foundAny = false
            for (let y = 0; y < ph; y++) {
              const dy = Math.abs(y - cy)
              for (let x = 0; x < pw; x++) {
                const idx = (y * pw + x) * 4
                const r = pd[idx]
                const g = pd[idx + 1]
                const b = pd[idx + 2]
                let isFg = false
                if (bgMode === 'green') {
                  const maxRB = r > b ? r : b
                  isFg = !(g > 65 && g - maxRB > 30)
                } else if (bgMode === 'blue') {
                  const maxRG = r > g ? r : g
                  isFg = !(b > 65 && b - maxRG > 30)
                } else {
                  const lum = r > g ? (r > b ? r : b) : g > b ? g : b
                  isFg = lum > threshold + 18
                }
                if (isFg) {
                  foundAny = true
                  const dx = Math.abs(x - cx)
                  const dist = dx > dy ? dx : dy
                  if (dist > maxDist) maxDist = dist
                }
              }
            }
            if (foundAny && maxDist > probeSize * 0.14) {
              const fullHalf = (maxDist / pScale) * 1.12
              const minAllowed = Math.min(vw, vh) * 0.28
              const clamped = Math.max(minAllowed, Math.min(Math.max(vw, vh) * 0.5, fullHalf))
              if (clamped > cropHalfPx) cropHalfPx = clamped
              cropSampleCount++
            }
          }
        } catch {
          tainted = true
          if (active) setFallback(true)
          return
        }
      }

      if (autoCrop && cropHalfPx > 0) {
        const cxV = vw * 0.5
        const cyV = vh * 0.5
        const side = Math.min(cropHalfPx * 2, Math.min(vw, vh))
        const halfSide = side * 0.5
        sx = Math.max(0, cxV - halfSide)
        sy = Math.max(0, cyV - halfSide)
        sw = Math.min(vw - sx, side)
        sh = Math.min(vh - sy, side)
      }

      const scale = Math.min(1, maxSize / Math.max(sw, sh))
      const w = Math.max(1, Math.round(sw * scale))
      const h = Math.max(1, Math.round(sh * scale))

      if (outWork.width !== w || outWork.height !== h) {
        outWork.width = w
        outWork.height = h
      }
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }

      try {
        outWorkCtx.clearRect(0, 0, w, h)
        outWorkCtx.drawImage(video, sx, sy, sw, sh, 0, 0, w, h)
        const frame = outWorkCtx.getImageData(0, 0, w, h)
        applySmartChromaKey(frame.data, bgMode || 'black', threshold, softness)
        const outCtx = canvas.getContext('2d')
        if (outCtx) {
          outCtx.clearRect(0, 0, w, h)
          outCtx.putImageData(frame, 0, 0)
          if (!markedReady) {
            markedReady = true
            setReady(true)
          }
        }
      } catch {
        tainted = true
        if (active) setFallback(true)
        return
      }

      scheduleNext()
    }

    const onError = () => {
      onMediaError?.()
      if (active) setFallback(true)
    }

    video.addEventListener('error', onError)
    video.play().catch(() => {})

    if (typeof video.requestVideoFrameCallback === 'function') {
      useRvfc = true
      rvfcId = video.requestVideoFrameCallback(() => renderFrame())
    } else {
      rafId = requestAnimationFrame(() => renderFrame())
    }

    return () => {
      active = false
      cancelAnimationFrame(rafId)
      if (useRvfc && typeof video.cancelVideoFrameCallback === 'function') {
        try {
          video.cancelVideoFrameCallback(rvfcId)
        } catch {}
      }
      video.removeEventListener('error', onError)
      video.pause()
      video.removeAttribute('src')
      video.load()
    }
  }, [src, maxSize, threshold, softness, autoCrop])

  if (!src) return null

  if (fallback) {
    const holeMask =
      radialHole && !darkBackdrop
        ? {
            WebkitMaskImage:
              'radial-gradient(circle, transparent 30%, black 42%, black 96%, transparent 100%)',
            maskImage:
              'radial-gradient(circle, transparent 30%, black 42%, black 96%, transparent 100%)',
          }
        : undefined
    return (
      <video
        src={src}
        muted
        loop
        autoPlay
        playsInline
        preload="auto"
        style={holeMask}
        className={`${className} ${darkBackdrop ? 'mix-blend-screen' : ''}`}
      />
    )
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`${className} transition-opacity duration-200 ${ready ? 'opacity-100' : 'opacity-0'}`}
    />
  )
})

// Proportionally sized frame container: defaults to 144% centered on the avatar
// so the ring hugs the profile circle cleanly and wings/crowns peek out nicely.
export const Frame = memo(function Frame({
  badge,
  sizeClass = 'h-[144%] w-[144%]',
  className = '',
  dark = false,
}) {
  useAssetsVersion()
  const src = badge ? url(`frame_${badge}`) : ''
  if (!src) return null
  return (
    <ChromaVideo
      src={src}
      maxSize={256}
      threshold={22}
      softness={52}
      autoCrop
      radialHole
      darkBackdrop={dark}
      className={`pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 ${sizeClass} object-contain ${className}`}
    />
  )
})

// Full-screen transparent chroma-keyed video overlay for Gifts, Entries & Rocket launches!
// Plays on a pure black backdrop with smart auto-detection (green/blue/black screen removal)
// AND keeps real video audio synced cleanly.
export function Overlay({ src, label, muted, done }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const [blocked, setBlocked] = useState(false)
  const [fallback, setFallback] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!src) {
      done?.()
      return
    }
    setFallback(false)
    setReady(false)
    setBlocked(false)

    let active = true
    let rafId = 0
    let rvfcId = 0
    let useRvfc = false
    let tainted = false
    let bgMode = null
    let markedReady = false

    const video = videoRef.current
    if (!video) return

    const safetyTimer = window.setTimeout(() => {
      if (active) done?.()
    }, 15000)

    const work = document.createElement('canvas')
    const workCtx = work.getContext('2d', { willReadFrequently: true })
    const probe = document.createElement('canvas')
    const probeCtx = probe.getContext('2d', { willReadFrequently: true })

    const scheduleNext = () => {
      if (!active || tainted) return
      if (useRvfc && typeof video.requestVideoFrameCallback === 'function') {
        rvfcId = video.requestVideoFrameCallback(() => draw())
      } else {
        rafId = requestAnimationFrame(() => draw())
      }
    }

    const draw = () => {
      if (!active || tainted) return
      const canvas = canvasRef.current
      if (!canvas || !workCtx || !probeCtx || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
        rafId = requestAnimationFrame(() => draw())
        return
      }

      const vw = video.videoWidth
      const vh = video.videoHeight

      if (!bgMode) {
        const pScale = 96 / Math.max(vw, vh)
        const pw = Math.max(1, Math.round(vw * pScale))
        const ph = Math.max(1, Math.round(vh * pScale))
        probe.width = pw
        probe.height = ph
        try {
          probeCtx.drawImage(video, 0, 0, pw, ph)
          bgMode = detectBgMode(probeCtx.getImageData(0, 0, pw, ph).data, pw, ph)
        } catch {
          tainted = true
          if (active) setFallback(true)
          return
        }
      }

      const scale = Math.min(1, 560 / Math.max(vw, vh))
      const w = Math.max(1, Math.round(vw * scale))
      const h = Math.max(1, Math.round(vh * scale))
      if (work.width !== w || work.height !== h) {
        work.width = w
        work.height = h
      }
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }

      try {
        workCtx.clearRect(0, 0, w, h)
        workCtx.drawImage(video, 0, 0, w, h)
        const frame = workCtx.getImageData(0, 0, w, h)
        applySmartChromaKey(frame.data, bgMode, 22, 52)
        const outCtx = canvas.getContext('2d')
        if (outCtx) {
          outCtx.clearRect(0, 0, w, h)
          outCtx.putImageData(frame, 0, 0)
          if (!markedReady) {
            markedReady = true
            setReady(true)
          }
        }
      } catch {
        tainted = true
        if (active) setFallback(true)
        return
      }

      scheduleNext()
    }

    // Attempt autoplay; if unmuted autoplay is blocked, retry muted cleanly + show sound button
    video.play().catch(() => {
      video.muted = true
      video.play().then(() => {
        if (active && !muted) setBlocked(true)
      }).catch(() => {
        if (active) setBlocked(true)
      })
    })

    if (typeof video.requestVideoFrameCallback === 'function') {
      useRvfc = true
      rvfcId = video.requestVideoFrameCallback(() => draw())
    } else {
      rafId = requestAnimationFrame(() => draw())
    }

    return () => {
      active = false
      clearTimeout(safetyTimer)
      cancelAnimationFrame(rafId)
      if (useRvfc && typeof video.cancelVideoFrameCallback === 'function') {
        try {
          video.cancelVideoFrameCallback(rvfcId)
        } catch {}
      }
    }
  }, [src])

  if (!src) return null

  return (
    <div className="pointer-events-none fixed inset-0 z-[60] flex flex-col items-center justify-center bg-transparent anim-fade-in">
      {/* Hidden source video keeps playback, events & sound alive; shown only if canvas CORS fallback triggers */}
      <video
        ref={videoRef}
        src={src}
        crossOrigin={fallback ? undefined : 'anonymous'}
        playsInline
        autoPlay
        muted={muted}
        preload="auto"
        onEnded={done}
        onError={done}
        className={
          fallback
            ? 'h-full w-full object-contain mix-blend-screen'
            : 'pointer-events-none fixed -left-[9999px] h-px w-px opacity-0'
        }
      />

      {!fallback && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className={`h-full w-full object-contain transition-opacity duration-200 ${ready ? 'opacity-100' : 'opacity-0'}`}
        />
      )}

      {label && (
        <div className="pointer-events-none fixed top-12 left-1/2 -translate-x-1/2 rounded-full border border-amber-300/60 bg-black/75 px-5 py-1.5 text-center shadow-[0_0_24px_rgba(250,204,21,0.4)] backdrop-blur-sm">
          <p className="whitespace-nowrap font-display text-sm font-bold text-[#fde68a]">
            {label}
          </p>
        </div>
      )}

      <button
        aria-label="Skip animation"
        onClick={done}
        className="pointer-events-auto fixed right-4 top-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/30 bg-black/65 text-white/90 backdrop-blur-sm hover:text-white"
      >
        <X className="h-4 w-4" />
      </button>

      {blocked && (
        <button
          className="btn pointer-events-auto fixed bottom-28 left-1/2 w-auto -translate-x-1/2 whitespace-nowrap px-6 anim-scale-in"
          onClick={() => {
            if (videoRef.current) {
              videoRef.current.muted = !!muted
              videoRef.current.play().catch(() => {})
            }
            setBlocked(false)
          }}
        >
          <Volume2 className="h-4 w-4" />
          Tap to play with sound
        </button>
      )}
    </div>
  )
}
