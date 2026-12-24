import React, { useEffect, useRef, useState } from 'react'
import { Coins, Sparkles } from 'lucide-react'

export function fmtCoins(value) {
  const n = Number(value || 0)
  const abs = Math.abs(n)
  const sign = n < 0 ? '-' : ''
  if (abs >= 1e12) return `${sign}${(abs / 1e12).toFixed(2).replace(/\.00$/, '')}T`
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(2).replace(/\.00$/, '')}B`
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(2).replace(/\.00$/, '')}M`
  if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(1).replace(/\.0$/, '')}K`
  return `${sign}${abs.toLocaleString('en-IN')}`
}

// Fire a crisp <3s golden coin shine animation (gain -> flies UP to balance pill;
// spend -> drains OUT from balance pill into gift/game pool).
export function emitCoinAnim({ delta = 0, label = '' }) {
  window.dispatchEvent(
    new CustomEvent('ms-coin-fx', {
      detail: { id: Date.now() + Math.random(), delta: Number(delta || 0), label },
    })
  )
}

export function GoldBalancePill({ coins, onClick, dark = false }) {
  const target = Number(coins || 0)
  const [display, setDisplay] = useState(target)
  const [flash, setFlash] = useState(null) // 'gain' | 'loss' | null
  const prevRef = useRef(target)

  useEffect(() => {
    const start = prevRef.current
    if (start === target) return
    prevRef.current = target
    const diff = target - start
    setFlash(diff > 0 ? 'gain' : 'loss')

    const dur = 1600 // smoothly animates well within 3 seconds
    const t0 = performance.now()
    let raf = 0
    const step = now => {
      const k = Math.min(1, (now - t0) / dur)
      const eased = 1 - Math.pow(1 - k, 3)
      setDisplay(Math.round(start + diff * eased))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    const clear = setTimeout(() => setFlash(null), 2200)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(clear)
    }
  }, [target])

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Gold balance"
      className={`relative flex shrink-0 cursor-pointer items-center gap-1.5 overflow-hidden rounded-full border px-2.5 py-1 transition-all active:scale-95 ${
        flash === 'gain'
          ? 'scale-105 border-amber-300 bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 text-[#331a00] shadow-[0_0_24px_rgba(250,204,21,0.9)]'
          : flash === 'loss'
            ? 'scale-95 border-rose-400 bg-rose-500/90 text-white shadow-[0_0_18px_rgba(244,63,94,0.65)]'
            : dark
              ? 'border-amber-300/50 bg-black/75 text-[#fde68a] shadow-[0_0_12px_rgba(250,204,21,0.2)]'
              : 'border-amber-300/80 bg-gradient-to-r from-[#fff8dc] via-[#fef3c7] to-[#fde68a]/85 text-[#3b1d00] shadow-sm'
      }`}
    >
      <Coins
        className={`h-3.5 w-3.5 shrink-0 ${
          flash === 'loss' ? 'text-white' : dark && !flash ? 'text-[#facc15]' : 'text-amber-600'
        }`}
      />
      <span className="font-mono text-[11px] font-extrabold tabular-nums">
        {fmtCoins(display)}
      </span>
      {flash === 'gain' && (
        <Sparkles className="h-3 w-3 shrink-0 animate-ping text-amber-700" />
      )}
    </button>
  )
}

export function CoinBurstOverlay() {
  const [bursts, setBursts] = useState([])

  useEffect(() => {
    const onFx = e => {
      const fx = e.detail
      if (!fx) return
      setBursts(prev => [...prev.slice(-3), fx])
      window.setTimeout(() => {
        setBursts(prev => prev.filter(x => x.id !== fx.id))
      }, 2400)
    }
    window.addEventListener('ms-coin-fx', onFx)
    return () => window.removeEventListener('ms-coin-fx', onFx)
  }, [])

  if (!bursts.length) return null

  return (
    <div className="pointer-events-none fixed inset-0 z-[90] overflow-hidden">
      {bursts.map(b => {
        const gain = b.delta >= 0
        return (
          <div key={b.id} className="absolute inset-0">
            {/* Flying coin shine streak (< 2.4s) */}
            {Array.from({ length: 7 }).map((_, i) => (
              <span
                key={i}
                style={{
                  left: `${24 + i * 8}%`,
                  animationDelay: `${i * 90}ms`,
                }}
                className={`fixed flex h-7 w-7 items-center justify-center rounded-full border-2 shadow-lg ${
                  gain
                    ? 'bottom-1/3 border-yellow-100 bg-gradient-to-br from-yellow-200 via-amber-400 to-orange-500 text-[#3b1d00] ms-coin-fly-up'
                    : 'top-20 border-rose-100 bg-gradient-to-br from-amber-300 via-rose-400 to-rose-600 text-white ms-coin-fly-down'
                }`}
              >
                <Coins className="h-4 w-4" />
              </span>
            ))}

            {/* Floating amount pill */}
            <div className="fixed left-1/2 top-24 -translate-x-1/2 anim-scale-in">
              <div
                className={`flex items-center gap-1.5 rounded-full border px-4 py-1.5 font-mono text-sm font-extrabold shadow-2xl ${
                  gain
                    ? 'border-amber-200 bg-black/90 text-[#fde047] shadow-[0_0_24px_rgba(250,204,21,0.65)]'
                    : 'border-rose-300 bg-black/90 text-rose-300 shadow-[0_0_24px_rgba(244,63,94,0.55)]'
                }`}
              >
                <Sparkles className="h-4 w-4" />
                <span>
                  {gain ? '+' : ''}
                  {fmtCoins(b.delta)}
                </span>
                {b.label && <span className="font-sans text-xs font-semibold text-white/85">· {b.label}</span>}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
