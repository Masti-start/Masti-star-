import React, { memo, useEffect, useRef, useState } from 'react'
import { Volume2 } from 'lucide-react'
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
  5000: { label: 'Spark', short: '5k' },
  100000: { label: 'Crown', short: '100k' },
  1000000: { label: 'Star Jet', short: '1M' },
  10000000: { label: 'Royal Car', short: '10M' },
  15000000: { label: 'Castle', short: '15M' },
  50000000: { label: 'Dragon', short: '50M' },
  100000000: { label: 'Galaxy', short: '100M' },
}

export const url = key => {
  const path = PATHS[key]
  return path ? db.storage.from('app-assets').getPublicUrl(path).data.publicUrl : ''
}

export async function loadAssets() {
  const { data } = await db.from('app_assets_config').select('*')
  data?.forEach(r => {
    if (r.key && r.path) PATHS[r.key] = r.path
  })
}

export const clip = e =>
  url(
    e.kind === 'gift'
      ? `gift_${e.data?.amount}`
      : e.kind === 'entry'
        ? `entry_${e.data?.badge}`
        : `rocket_${e.data?.level}`
  )

// Converts black-background MP4 frame/rocket/effect videos into crisp, silky-smooth
// real-time alpha transparency. When autoCrop is enabled, empty black padding around
// the artwork is trimmed symmetrically around the video center so frames burst boldly
// outward around avatars instead of shrinking inside the circle.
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
    // Symmetric bounding radius (in fraction of video half-dimension) from center
    let cropHalfPx = 0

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
    const outWorkCtx = outWork.getContext('2d')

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

      // Sample symmetric content radius on the first few decoded frames to trim black padding
      let sx = 0
      let sy = 0
      let sw = vw
      let sh = vh

      if (autoCrop) {
        const probeSize = 96
        if (cropSampleCount < 6) {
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
            const cx = pw * 0.5
            const cy = ph * 0.5
            let maxDist = 0
            let foundAny = false
            for (let y = 0; y < ph; y++) {
              const dy = Math.abs(y - cy)
              for (let x = 0; x < pw; x++) {
                const idx = (y * pw + x) * 4
                const lum = pd[idx] > pd[idx + 1]
                  ? (pd[idx] > pd[idx + 2] ? pd[idx] : pd[idx + 2])
                  : (pd[idx + 1] > pd[idx + 2] ? pd[idx + 1] : pd[idx + 2])
                if (lum > threshold + 18) {
                  foundAny = true
                  const dx = Math.abs(x - cx)
                  const dist = dx > dy ? dx : dy
                  if (dist > maxDist) maxDist = dist
                }
              }
            }
            if (foundAny && maxDist > probeSize * 0.14) {
              const fullHalf = (maxDist / pScale) * 1.06
              const minAllowed = Math.min(vw, vh) * 0.28
              const clamped = Math.max(minAllowed, Math.min(Math.max(vw, vh) * 0.5, fullHalf))
              if (clamped > cropHalfPx) cropHalfPx = clamped
              cropSampleCount++
            }
          } catch {
            tainted = true
            if (active) setFallback(true)
            return
          }
        }

        if (cropHalfPx > 0) {
          const cxV = vw * 0.5
          const cyV = vh * 0.5
          const side = Math.min(cropHalfPx * 2, Math.min(vw, vh))
          // If the artwork fits wider than min(vw, vh), keep square centered around video
          const halfSide = side * 0.5
          sx = Math.max(0, cxV - halfSide)
          sy = Math.max(0, cyV - halfSide)
          sw = Math.min(vw - sx, side)
          sh = Math.min(vh - sy, side)
        }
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
        const d = frame.data
        const invSoft = 1 / Math.max(1, softness)

        for (let i = 0; i < d.length; i += 4) {
          const r = d[i]
          const g = d[i + 1]
          const b = d[i + 2]
          const lum = r > g ? (r > b ? r : b) : g > b ? g : b

          if (lum <= threshold) {
            d[i + 3] = 0
          } else {
            const alphaNorm = lum >= threshold + softness ? 1 : (lum - threshold) * invSoft
            const a = Math.min(255, Math.round(alphaNorm * 255))
            d[i + 3] = a
            // Gently un-premultiply darker edge pixels so glowing halos stay vibrant over white skies
            if (alphaNorm < 0.99 && alphaNorm > 0.06) {
              const boost = Math.min(2.1, 1 / (alphaNorm + 0.14))
              d[i] = r * boost > 255 ? 255 : Math.round(r * boost)
              d[i + 1] = g * boost > 255 ? 255 : Math.round(g * boost)
              d[i + 2] = b * boost > 255 ? 255 : Math.round(b * boost)
            }
          }
        }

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

// Giant outward-bursting frame container: defaults to 195% size centered on the avatar
// so wings, crowns, halos, and particles spread proudly outside the circle!
export const Frame = memo(function Frame({
  badge,
  sizeClass = 'h-[195%] w-[195%]',
  className = '',
  dark = false,
}) {
  const src = badge ? url(`frame_${badge}`) : ''
  if (!src) return null
  return (
    <ChromaVideo
      src={src}
      maxSize={256}
      threshold={14}
      softness={64}
      autoCrop
      radialHole
      darkBackdrop={dark}
      className={`pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 ${sizeClass} object-contain ${className}`}
    />
  )
})

export function Overlay({ src, muted, done }) {
  const v = useRef(null)
  const [blocked, setBlocked] = useState(false)
  useEffect(() => {
    if (!src) {
      done?.()
      return
    }
    v.current?.play().catch(() => setBlocked(true))
  }, [src])
  if (!src) return null
  return (
    <div className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center bg-black/45 anim-fade-in">
      <video
        ref={v}
        src={src}
        playsInline
        autoPlay
        muted={muted}
        preload="auto"
        onEnded={done}
        onError={done}
        className="h-full w-full object-contain mix-blend-screen"
      />
      {blocked && (
        <button
          className="btn pointer-events-auto fixed bottom-28 left-1/2 w-auto -translate-x-1/2 whitespace-nowrap px-6 anim-scale-in"
          onClick={() => {
            v.current?.play()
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
