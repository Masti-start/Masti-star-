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

export const Frame = ({ badge, scale = 'scale-[1.85]', className = '' }) =>
  badge ? (
    <video
      src={url(`frame_${badge}`)}
      muted
      loop
      autoPlay
      playsInline
      preload="metadata"
      className={`pointer-events-none absolute inset-0 z-10 h-full w-full ${scale} object-contain mix-blend-screen drop-shadow-[0_0_12px_rgba(251,191,36,0.45)] ${className}`}
    />
  ) : null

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
    <div className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center anim-fade-in">
      <video
        ref={v}
        src={src}
        playsInline
        autoPlay
        muted={muted}
        preload="metadata"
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
