import React, { useEffect, useRef, useState } from 'react'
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

// Converts black-background MP4 frame/effect videos into crisp real-time alpha transparency
// so frames show cleanly over BOTH light pastel skies AND dark voice rooms with zero black box.
export function ChromaVideo({
  src,
  className = '',
  maxSize = 220,
  threshold = 18,
  softness = 72,
  radialHole = false,
  darkBackdrop = false,
}) {
  const canvasRef = useRef(null)
  const videoRef = useRef(null)
  const [fallback, setFallback] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setFallback(false)
    setReady(false)
    if (!src) return

    let active = true
    let rafId = 0
    let tainted = false
    let markedReady = false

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
    videoRef.current = video

    const off = document.createElement('canvas')
    const offCtx = off.getContext('2d', { willReadFrequently: true })

    const draw = () => {
      if (!active || tainted) return
      const canvas = canvasRef.current
      if (!canvas || !offCtx || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
        rafId = requestAnimationFrame(draw)
        return
      }

      const vw = video.videoWidth
      const vh = video.videoHeight
      const scale = Math.min(1, maxSize / Math.max(vw, vh))
      const w = Math.max(1, Math.round(vw * scale))
      const h = Math.max(1, Math.round(vh * scale))

      if (off.width !== w || off.height !== h) {
        off.width = w
        off.height = h
      }
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }

      try {
        offCtx.drawImage(video, 0, 0, w, h)
        const frame = offCtx.getImageData(0, 0, w, h)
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
            if (alphaNorm < 0.99 && alphaNorm > 0.05) {
              const boost = Math.min(2.2, 1 / (alphaNorm + 0.12))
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

      rafId = requestAnimationFrame(draw)
    }

    const onError = () => {
      if (active) setFallback(true)
    }

    video.addEventListener('error', onError)
    video.play().catch(() => {})
    rafId = requestAnimationFrame(draw)

    return () => {
      active = false
      cancelAnimationFrame(rafId)
      video.removeEventListener('error', onError)
      video.pause()
      video.removeAttribute('src')
      video.load()
    }
  }, [src, maxSize, threshold, softness])

  if (!src) return null

  if (fallback) {
    const holeMask =
      radialHole && !darkBackdrop
        ? {
            WebkitMaskImage:
              'radial-gradient(circle, transparent 34%, black 46%, black 88%, transparent 100%)',
            maskImage:
              'radial-gradient(circle, transparent 34%, black 46%, black 88%, transparent 100%)',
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
}

export const Frame = ({ badge, scale = 'scale-[1.6]', className = '', dark = false }) => {
  const src = badge ? url(`frame_${badge}`) : ''
  if (!src) return null
  return (
    <ChromaVideo
      src={src}
      maxSize={220}
      threshold={20}
      softness={76}
      radialHole
      darkBackdrop={dark}
      className={`pointer-events-none absolute inset-0 z-10 h-full w-full ${scale} object-contain ${className}`}
    />
  )
}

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
