import React, { useEffect, useState } from 'react'
import { ArrowLeft, Dice5, Footprints, Target } from 'lucide-react'
import GameArena from './GameArena'

const VALID_GAMES = new Set(['ludo', 'run', 'carrom'])

export default function Games({
  me,
  roomId = null,
  roomMembers = [],
  incomingInvite = null,
  onClearInvite,
  onBalanceChange,
}) {
  const [game, setGame] = useState(
    incomingInvite?.kind && VALID_GAMES.has(incomingInvite.kind) ? incomingInvite.kind : null
  )

  // Always jump straight into the invited game lobby when an invite is accepted,
  // even if the player was already on the Games list or inside another game.
  useEffect(() => {
    if (incomingInvite?.kind && VALID_GAMES.has(incomingInvite.kind)) {
      setGame(incomingInvite.kind)
    }
  }, [incomingInvite?.lobbyId, incomingInvite?.kind])

  if (game) {
    return (
      <div className="space-y-3 anim-fade-up">
        <button
          className="btn-sm"
          onClick={() => {
            setGame(null)
            onClearInvite?.()
          }}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Games
        </button>

        <GameArena
          key={incomingInvite?.kind === game && incomingInvite?.lobbyId ? incomingInvite.lobbyId : game}
          me={me}
          kind={game}
          roomId={roomId}
          roomMembers={roomMembers}
          incomingInvite={incomingInvite?.kind === game ? incomingInvite : null}
          onBalanceChange={onBalanceChange}
          onExit={() => {
            setGame(null)
            onClearInvite?.()
          }}
        />
      </div>
    )
  }

  const list = [
    ['carrom', '1v1 Live Carrom', '1v1 · 11W/11B/Red · No time limit', Target, 'from-amber-500 via-orange-600 to-rose-700'],
    ['run', 'Temple Run Battle', '5 min · Dodge & grab gold coins', Footprints, 'from-emerald-400 to-teal-500'],
    ['ludo', 'Ludo Number Challenge', '20s · Max 10 rolls · Call Players', Dice5, 'from-violet-500 to-fuchsia-500'],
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
