import React, { useEffect, useRef, useState } from 'react'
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

export const Frame = ({ badge }) =>
  badge ? (
    <video
      src={url(`frame_${badge}`)}
      muted
      loop
      autoPlay
      playsInline
      preload="metadata"
      className="pointer-events-none absolute inset-0 h-full w-full scale-[1.35] object-cover mix-blend-screen"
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
    <div className="pointer-events-none fixed inset-0 z-50">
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
          className="btn pointer-events-auto absolute bottom-24"
          onClick={() => {
            v.current?.play()
            setBlocked(false)
          }}
        >
          Tap to play with sound
        </button>
      )}
    </div>
  )
}
