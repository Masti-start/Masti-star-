import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, Gamepad2, UserPlus, X } from 'lucide-react'
import { db } from './supabase'
import { fmtCoins } from './CoinFX'
import { subscribeGameInvites } from './gameInviteBus'

// Global Real-Time Popups portaled to document.body at z-[120]
// (always visible across Home, Profile, Wallet, Messages, Games, and inside Voice Rooms!)
// 1) Follow Request popup (4 seconds auto-dismiss, Accept / Reject)
// 2) Game Invite popup (10s for direct invite, 5s for Call Players broadcast, Accept / Reject)
export default function LivePopups({ me, onAcceptGameInvite }) {
  const [followPop, setFollowPop] = useState(null)
  const [gamePop, setGamePop] = useState(null)
  const gameTimerRef = useRef(null)

  useEffect(() => {
    if (!me?.id) return

    // Follow requests via notifications realtime
    const notifCh = db
      .channel(`live-follow-${me.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${me.id}` },
        payload => {
          const n = payload.new
          if (!n || (n.kind !== 'follow' && n.kind !== 'request')) return
          const id = `${n.id}-${Date.now()}`
          setFollowPop({
            id,
            actorId: n.actor,
            text: n.text || 'Someone followed you',
            isRequest: n.kind === 'request',
          })
          window.setTimeout(() => {
            setFollowPop(prev => (prev?.id === id ? null : prev))
          }, 4000)
        }
      )
      .subscribe()

    // Singleton Game Invite listener (never killed when GameArena unmounts!)
    const unsubscribeInvites = subscribeGameInvites(payload => {
      if (!payload || payload.hostId === me.id) return
      const targets = Array.isArray(payload.targets) ? payload.targets : []
      if (targets.length > 0 && !targets.includes(me.id)) return
      const isGlobalCall = targets.length === 0
      const durationMs = isGlobalCall ? 5000 : 10000
      const popId = `${payload.lobbyId}-${Date.now()}`

      if (gameTimerRef.current) window.clearTimeout(gameTimerRef.current)
      setGamePop({ ...payload, popId, durationMs, isGlobalCall })
      try {
        navigator.vibrate?.([120, 60, 120])
      } catch {}

      gameTimerRef.current = window.setTimeout(() => {
        setGamePop(prev => (prev?.popId === popId ? null : prev))
      }, durationMs)
    })

    return () => {
      db.removeChannel(notifCh)
      unsubscribeInvites()
      if (gameTimerRef.current) window.clearTimeout(gameTimerRef.current)
    }
  }, [me?.id])

  const handleFollowAccept = async () => {
    const cur = followPop
    setFollowPop(null)
    if (!cur?.actorId) return
    await db.rpc('accept_follow', { p_from: cur.actorId }).then(() => {}, () => {})
    await db.from('follows').insert({ followee: cur.actorId }).then(() => {}, () => {})
  }

  const handleFollowReject = async () => {
    const cur = followPop
    setFollowPop(null)
    if (!cur?.actorId) return
    const res = await db.rpc('reject_follow', { p_from: cur.actorId })
    if (res.error) {
      await db.from('follows').delete().match({ follower: cur.actorId, followee: me.id }).then(() => {}, () => {})
    }
  }

  const handleGameAccept = () => {
    const cur = gamePop
    if (gameTimerRef.current) window.clearTimeout(gameTimerRef.current)
    setGamePop(null)
    if (cur) onAcceptGameInvite?.(cur)
  }

  const handleGameReject = () => {
    if (gameTimerRef.current) window.clearTimeout(gameTimerRef.current)
    setGamePop(null)
  }

  if (!followPop && !gamePop) return null

  return createPortal(
    <>
      {/* 4-Second Follow Request Popup */}
      {followPop && (
        <div className="fixed inset-x-3 top-4 z-[120] mx-auto max-w-md anim-sheet-up">
          <div className="relative overflow-hidden rounded-[22px] border border-pink-300/60 bg-black/95 p-3.5 text-white shadow-[0_14px_34px_rgba(0,0,0,0.75)] backdrop-blur-xl">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow">
                <UserPlus className="h-5 w-5" />
              </span>
              <p className="min-w-0 flex-1 text-xs font-bold leading-snug text-white">
                {followPop.text}
              </p>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  onClick={handleFollowAccept}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full bg-emerald-500 px-3 text-[11px] font-bold text-[#042f22] active:scale-95"
                >
                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                  Accept
                </button>
                <button
                  onClick={handleFollowReject}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full bg-rose-500/25 px-3 text-[11px] font-bold text-rose-200 ring-1 ring-rose-400/40 active:scale-95"
                >
                  <X className="h-3.5 w-3.5 stroke-[3]" />
                  Reject
                </button>
              </div>
            </div>
            <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/15">
              <div className="h-full bg-gradient-to-r from-pink-400 to-amber-300 ms-shrink-4s" />
            </div>
          </div>
        </div>
      )}

      {/* Game Invite & Stake Confirmation Popup (Accept / Reject) */}
      {gamePop && (
        <div
          key={gamePop.popId}
          className="fixed inset-x-3 top-16 z-[125] mx-auto max-w-md anim-scale-in"
        >
          <div className="relative overflow-hidden rounded-[24px] border-2 border-amber-300 bg-black/95 p-4 text-white shadow-[0_18px_50px_rgba(0,0,0,0.9)] backdrop-blur-xl">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 text-[#2c1200] shadow">
                <Gamepad2 className="h-6 w-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-sm font-bold text-[#fde68a]">
                  {gamePop.gameLabel || gamePop.kind} Invite
                </p>
                <p className="mt-0.5 text-xs font-semibold leading-snug text-white">
                  {gamePop.stake > 0
                    ? `${gamePop.hostName} invited you (${fmtCoins(gamePop.stake)} coins stake).`
                    : `${gamePop.hostName} invited you to play free!`}
                </p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                aria-label="Accept game invite"
                onClick={handleGameAccept}
                className="flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-full bg-emerald-500 px-3 text-xs font-bold text-[#052e22] shadow-lg active:scale-95"
              >
                <Check className="h-4 w-4 stroke-[3]" />
                Accept &amp; Join
              </button>
              <button
                aria-label="Reject game invite"
                onClick={handleGameReject}
                className="flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-full bg-rose-500/25 px-3 text-xs font-bold text-rose-200 ring-1 ring-rose-400/50 active:scale-95"
              >
                <X className="h-4 w-4 stroke-[3]" />
                Reject
              </button>
            </div>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className={`h-full bg-gradient-to-r from-amber-300 via-pink-400 to-emerald-400 ${
                  gamePop.isGlobalCall ? 'ms-shrink-5s' : 'ms-shrink-10s'
                }`}
              />
            </div>
          </div>
        </div>
      )}
    </>,
    document.body
  )
}
