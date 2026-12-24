import React, { useState } from 'react'
import {
  ArrowLeft,
  Dice5,
  Disc3,
  Footprints,
  Rocket,
  Trophy,
} from 'lucide-react'
import Game3D from './game3d/Game3D'
import GameArena from './GameArena'

export default function Games({
  me,
  roomId = null,
  roomMembers = [],
  incomingInvite = null,
  onClearInvite,
  onBalanceChange,
}) {
  const [game, setGame] = useState(incomingInvite?.kind || null)
  const [solo3d, setSolo3d] = useState(false)

  if (game) {
    return (
      <div className="space-y-3 anim-fade-up">
        <button
          className="btn-sm"
          onClick={() => {
            setSolo3d(false)
            setGame(null)
            onClearInvite?.()
          }}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Games
        </button>

        {solo3d ? (
          <Game3D />
        ) : (
          <GameArena
            me={me}
            kind={game}
            roomId={roomId}
            roomMembers={roomMembers}
            incomingInvite={incomingInvite}
            onBalanceChange={onBalanceChange}
            onSwitch3D={game === 'star3d' ? () => setSolo3d(true) : undefined}
            onExit={() => {
              setSolo3d(false)
              setGame(null)
              onClearInvite?.()
            }}
          />
        )}
      </div>
    )
  }

  const list = [
    ['star3d', '3D Car Coin Race', '5 min · Collect coins & win pool', Rocket, 'from-amber-400 via-orange-500 to-rose-500'],
    ['run', 'Temple Run Battle', '5 min · Dodge & grab gold coins', Footprints, 'from-emerald-400 to-teal-500'],
    ['ludo', 'Ludo Number Challenge', 'Roll dice · Highest score wins pool', Dice5, 'from-violet-500 to-fuchsia-500'],
    ['roulette', 'Live Roulette Arena', 'Stake pool · Winner takes 70%', Disc3, 'from-rose-400 to-pink-600'],
    ['horse', 'Live Horse Racing', 'Lane coin rush · Winner takes 70%', Trophy, 'from-sky-400 to-indigo-600'],
  ]

  return (
    <div className="space-y-3 anim-fade-up">
      <div className="space-y-2.5">
        {list.map(([k, l, d, Icon, grad]) => (
          <button
            key={k}
            onClick={() => setGame(k)}
            className="ms-card-interactive flex w-full cursor-pointer items-center gap-3.5 p-3.5 text-left"
          >
            <span
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${grad} text-white shadow-md`}
            >
              <Icon className="h-7 w-7" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-base font-bold text-[#2b1f3d]">{l}</p>
              <p className="truncate text-xs font-medium text-[#6e6082]">{d}</p>
            </div>
            <span className="btn-gold-sm shrink-0">Play</span>
          </button>
        ))}
      </div>
      <p className="text-center text-xs font-medium text-[#8c7ba3]">
        Stakes: Free · 5K · 100K · 1M · 10M · 100M · 1B · 10B · 100B · Winner gets 70% of pool
      </p>
    </div>
  )
}
