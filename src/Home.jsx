import React, { useEffect, useState } from 'react'
import {
  ArrowLeft,
  Bell as BellIcon,
  Camera,
  Check,
  ChevronRight,
  Home as HomeIcon,
  ImagePlus,
  MessageCircle,
  Mic,
  MoreHorizontal,
  Plus,
  Search,
  Send,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react'
import { db } from './supabase'
import { GAME_ASSETS } from './gameAssets'
import {
  Assistant3D,
  ChatHeart3D,
  DailyCal3D,
  Games3D,
  Greeting3D,
  Home3D,
  Message3D,
  PinkCoinStack3D,
  Profile3D,
  Support3D,
} from './GameIcons'
import Games from './Games'
import { enablePush } from './push'
import Rooms from './Rooms'
import Wallet from './Wallet'
import Profile, { upload } from './Profile'
import { Banner, WorldChat, Leaders } from './social'
import { CoinBurstOverlay, GoldBalancePill, emitCoinAnim } from './CoinFX'
import LivePopups from './LivePopups'
import RulesBoard from './RulesBoard'

const IST_DATE_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const toIstDay = input => IST_DATE_FMT.format(new Date(input))
const prevIstDay = dayStr => {
  const dt = new Date(`${dayStr}T12:00:00+05:30`)
  dt.setDate(dt.getDate() - 1)
  return IST_DATE_FMT.format(dt)
}

function computeDailyStreak(dates) {
  const today = toIstDay(Date.now())
  const yesterday = prevIstDay(today)
  const unique = [...new Set((dates || []).filter(Boolean).map(toIstDay))].sort().reverse()
  const claimedToday = unique[0] === today

  let streak = 0
  let cursor = claimedToday ? today : yesterday
  for (const d of unique) {
    if (d === cursor) {
      streak++
      cursor = prevIstDay(cursor)
    } else if (d < cursor) {
      break
    }
  }

  if (claimedToday) {
    const completed = ((Math.max(1, streak) - 1) % 7) + 1
    const nextDay = (completed % 7) + 1
    return { claimedToday: true, completed, activeDay: nextDay, rawStreak: Math.max(1, streak) }
  }
  const completed = streak > 0 ? streak % 7 : 0
  return { claimedToday: false, completed, activeDay: completed + 1, rawStreak: streak }
}

function DailyRewardModal({ me, onClose, done }) {
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [msg, setMsg] = useState('')
  const [state, setState] = useState({
    claimedToday: false,
    completed: 0,
    activeDay: 1,
    rawStreak: 0,
  })

  const refreshStreak = async () => {
    setLoading(true)
    const { data } = await db
      .from('transactions')
      .select('created_at')
      .eq('user_id', me.id)
      .eq('reason', 'daily')
      .order('created_at', { ascending: false })
      .limit(45)
    const dates = (data || []).map(r => r.created_at)
    const computed = computeDailyStreak(dates)
    setState(computed)
    setLoading(false)
  }

  useEffect(() => {
    refreshStreak()
  }, [me?.id])

  const claim = async () => {
    if (busy || state.claimedToday) return
    setBusy(true)
    setMsg('')
    const { error } = await db.rpc('claim', { p_what: 'daily' })
    setBusy(false)
    if (error) {
      if (String(error.message || '').toLowerCase().includes('already')) {
        await refreshStreak()
        setMsg('')
      } else {
        setMsg(error.message)
      }
      return
    }
    setMsg(`Day ${state.activeDay} claimed! +500,000 coins added`)
    emitCoinAnim({ delta: 500000, label: `Day ${state.activeDay} Reward` })
    await refreshStreak()
    done?.()
  }

  const days = [
    { day: 1, amt: '500K' },
    { day: 2, amt: '500K' },
    { day: 3, amt: '500K' },
    { day: 4, amt: '500K' },
    { day: 5, amt: '500K' },
    { day: 6, amt: '500K' },
  ]

  const isDayDone = d => d <= state.completed
  const isDayCurrent = d => d === state.activeDay

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[3px] anim-fade-in">
      <div className="relative w-full max-w-sm rounded-[32px] border-2 border-white bg-gradient-to-b from-[#fff5fa] via-white to-[#f4fffd] p-5 pt-12 shadow-[0_24px_60px_-14px_rgba(90,24,120,0.45)] anim-scale-in">
        <div className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 drop-shadow-[0_10px_18px_rgba(236,72,153,0.35)]">
          <DailyCal3D className="h-24 w-24 anim-float" />
        </div>
        <button
          aria-label="Close daily reward"
          onClick={onClose}
          className="absolute right-4 top-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#f4ecfc] text-[#6e6082] hover:bg-[#eadbf9]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="text-center">
          <h2 className="font-display text-2xl font-bold text-[#2b1f3d]">Daily Reward</h2>
          <p className="mt-1 text-xs font-medium text-[#6e6082]">
            {state.claimedToday
              ? `Streak: ${state.rawStreak} day${state.rawStreak === 1 ? '' : 's'} · Next up: Day ${state.activeDay}`
              : `Day ${state.activeDay} ready · Claim 500,000 bonus coins`}
          </p>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {days.map(({ day, amt }) => {
            const doneDay = isDayDone(day)
            const current = isDayCurrent(day)
            return (
              <div
                key={day}
                className={`relative flex flex-col items-center gap-1 rounded-2xl border-2 p-2.5 text-center transition-all ${
                  doneDay
                    ? 'border-emerald-400 bg-emerald-50'
                    : current && !state.claimedToday
                      ? 'border-[#f472b6] bg-[#fdf2f8] shadow-[0_0_16px_rgba(244,114,182,0.35)]'
                      : current && state.claimedToday
                        ? 'border-dashed border-amber-400 bg-amber-50'
                        : 'border-[#efe5fa] bg-white'
                }`}
              >
                <span
                  className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    doneDay
                      ? 'bg-emerald-500 text-white'
                      : current && !state.claimedToday
                        ? 'bg-[#ec4899] text-white'
                        : current && state.claimedToday
                          ? 'bg-amber-400 text-[#311600]'
                          : 'bg-[#fce7f3] text-[#be185d]'
                  }`}
                >
                  {doneDay ? (
                    <>
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                      Day {day}
                    </>
                  ) : current ? (
                    state.claimedToday ? `Next · D${day}` : `Today · D${day}`
                  ) : (
                    `Day ${day}`
                  )}
                </span>
                <PinkCoinStack3D className={`h-10 w-12 ${doneDay ? 'opacity-65' : ''}`} />
                <span className="font-mono text-[11px] font-bold text-[#2b1f3d] tabular-nums">
                  {doneDay ? 'Claimed' : amt}
                </span>
              </div>
            )
          })}
        </div>

        <div
          className={`mt-2.5 flex items-center justify-between rounded-2xl border-2 px-4 py-2.5 ${
            isDayDone(7)
              ? 'border-emerald-400 bg-emerald-50'
              : isDayCurrent(7) && !state.claimedToday
                ? 'border-[#f472b6] bg-gradient-to-r from-[#fce7f3] via-[#fdf2f8] to-[#ccfbf1] shadow-[0_0_16px_rgba(244,114,182,0.35)]'
                : isDayCurrent(7) && state.claimedToday
                  ? 'border-dashed border-amber-400 bg-amber-50'
                  : 'border-[#99f6e4] bg-gradient-to-r from-[#fce7f3] via-[#fdf2f8] to-[#ccfbf1]'
          }`}
        >
          <div>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                isDayDone(7)
                  ? 'bg-emerald-500 text-white'
                  : isDayCurrent(7)
                    ? state.claimedToday
                      ? 'bg-amber-400 text-[#311600]'
                      : 'bg-[#ec4899] text-white'
                    : 'bg-[#2dd4bf] text-[#05332d]'
              }`}
            >
              {isDayDone(7) && <Check className="h-2.5 w-2.5 stroke-[3]" />}
              {isDayDone(7)
                ? 'Day 7 · Claimed'
                : isDayCurrent(7)
                  ? state.claimedToday
                    ? 'Next · Day 7 Big Bonus'
                    : 'Today · Day 7 Big Bonus'
                  : 'Day 7 · Big Bonus'}
            </span>
            <p className="mt-1 font-display text-base font-bold text-[#2b1f3d]">
              {isDayDone(7) ? 'Cycle complete! Loop resets' : 'Keep your streak alive!'}
            </p>
          </div>
          <PinkCoinStack3D className="h-12 w-14 shrink-0" />
        </div>

        <button
          className="btn mt-4"
          disabled={loading || busy || state.claimedToday}
          onClick={claim}
        >
          {loading
            ? 'Checking streak...'
            : state.claimedToday
              ? `Come back tomorrow · Day ${state.activeDay}`
              : busy
                ? 'Claiming...'
                : `Claim Day ${state.activeDay} · 500K`}
        </button>

        {msg && (
          <p className={`mt-2.5 text-center ${state.claimedToday ? 'ms-status' : 'ms-alert'}`}>
            {msg}
          </p>
        )}
      </div>
    </div>
  )
}

export default function Home({ me, done }) {
  const [page, setPage] = useState('Home')
  const [tab, setTab] = useState('Popular')
  const [walletTab, setWalletTab] = useState('VIP')
  const [jump, setJump] = useState()
  const [peer, setPeer] = useState()
  const [plus, setPlus] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [dailyOpen, setDailyOpen] = useState(false)
  const [inRoom, setInRoom] = useState(false)
  const [notifCount, setNotifCount] = useState(0)
  const [incomingInvite, setIncomingInvite] = useState(null)
  const [themeFx, setThemeFx] = useState(() => localStorage.getItem('ms_theme_fx') === '1')

  useEffect(() => {
    db.from('notifications')
      .select('id', { count: 'exact', head: true })
      .then(({ count }) => setNotifCount(count || 0))
  }, [page])

  const toggleThemeFx = () => {
    setThemeFx(v => {
      const next = !v
      localStorage.setItem('ms_theme_fx', next ? '1' : '0')
      return next
    })
  }

  const join = id => {
    setPage('Home')
    setTab('Popular')
    setJump({ id })
  }
  const chat = p => {
    setPeer(p)
    setPage('Message')
  }
  const openWallet = t => {
    setWalletTab(t || 'VIP')
    setPage('Wallet')
  }

  const navItems = [
    { id: 'Home', label: 'Home', Comp: Home3D },
    { id: 'Game', label: 'Games', Comp: Games3D },
    { id: 'Message', label: 'Message', Comp: Message3D },
    { id: 'Profile', label: 'Profile', Comp: Profile3D },
  ]

  const isLeaderboard = page === 'Leaderboard'
  const isRules = page === 'Rules'
  const isImmersive = isLeaderboard || isRules
  const showCloudHeader = !inRoom && !isImmersive && (page === 'Home' || page === 'Message')

  return (
    <div className={`ms-stage ${isLeaderboard ? 'bg-[#2a080c]' : isRules ? 'bg-[#07050f]' : ''}`}>
      {/* Dreamy Pastel Cloud Sky Backdrop for Home & Messages */}
      {showCloudHeader && (
        <div className="pointer-events-none fixed inset-x-0 top-0 z-0 h-80 overflow-hidden">
          <img
            src={GAME_ASSETS.pastelCloudBg}
            alt=""
            className="h-full w-full object-cover object-top opacity-95"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#faf7ff]" />
        </div>
      )}

      {/* Real-time rocket & room invite floating banners */}
      <Banner me={me} join={join} />
      <CoinBurstOverlay />
      <LivePopups
        me={me}
        onAcceptGameInvite={inv => {
          setCreateOpen(false)
          setSearchOpen(false)
          setDailyOpen(false)
          setPlus(false)
          setIncomingInvite(inv)
          if (!inRoom) setPage('Game')
        }}
      />

      <div className="relative z-10 flex min-h-dvh flex-col">
        {/* Top Bar (Home uses Mine | Popular | Discover with Search & Create Room icons!) */}
        {!inRoom && !isImmersive && (
          <header
            className={`sticky top-0 z-30 ${
              page === 'Profile'
                ? 'bg-transparent'
                : 'bg-white/65 backdrop-blur-lg border-b border-white/60'
            }`}
          >
            <div className="mx-auto flex h-14 w-full max-w-2xl items-center justify-between gap-2 px-3.5">
              {page === 'Home' ? (
                <>
                  <button
                    aria-label="Search Room ID"
                    onClick={() => {
                      setTab('Popular')
                      setSearchOpen(v => !v)
                    }}
                    className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/80 text-[#ec4899] shadow-sm transition-transform hover:scale-105 active:scale-95"
                  >
                    <Search className="h-5 w-5 stroke-[2.4]" />
                  </button>

                  <nav className="flex items-center gap-5">
                    {['Mine', 'Popular', 'Discover'].map(t => {
                      const active = t === tab
                      return (
                        <button
                          key={t}
                          onClick={() => setTab(t)}
                          className={`relative cursor-pointer py-1.5 font-display text-[17px] font-bold transition-colors ${
                            active ? 'text-[#2b1f3d]' : 'text-[#87779e] hover:text-[#2b1f3d]'
                          }`}
                        >
                          {t}
                          {active && (
                            <span className="absolute inset-x-1 -bottom-0.5 h-[3.5px] rounded-full bg-gradient-to-r from-[#f472b6] to-[#ec4899]" />
                          )}
                        </button>
                      )
                    })}
                  </nav>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <GoldBalancePill coins={me.coins} onClick={() => openWallet('History')} />
                    <button
                      aria-label="Create Room"
                      onClick={() => {
                        setTab('Popular')
                        setCreateOpen(true)
                      }}
                      className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-[#ccfbf1] to-[#fce7f3] text-[#db2777] shadow-sm transition-transform hover:scale-105 active:scale-95"
                    >
                      <Plus className="h-5 w-5 stroke-[2.6]" />
                    </button>
                  </div>
                </>
              ) : page === 'Profile' ? (
                <div className="h-2 w-full" />
              ) : (
                <>
                  <button
                    aria-label="Back"
                    onClick={() => setPage('Home')}
                    className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/85 text-[#2b1f3d] shadow-sm active:scale-95"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <h1 className="truncate font-display text-lg font-bold text-[#2b1f3d]">
                    {page === 'Message'
                      ? 'Message'
                      : page === 'Bell'
                        ? 'Official Assistant'
                        : page === 'Game'
                          ? 'Games World'
                          : page === 'World'
                            ? 'World Chat'
                            : page}
                  </h1>
                  <button
                    aria-label="Create menu"
                    onClick={() => setPlus(true)}
                    className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/85 text-[#ec4899] shadow-sm active:scale-95"
                  >
                    <MoreHorizontal className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>
          </header>
        )}

        <main
          className={
            inRoom || isImmersive
              ? 'flex-1'
              : page === 'Profile'
                ? 'mx-auto w-full max-w-2xl flex-1 pb-28'
                : 'mx-auto w-full max-w-2xl flex-1 space-y-4 px-3.5 pt-3 pb-28'
          }
        >
          {/* HOME (Mine | Popular | Discover) */}
          <div hidden={page !== 'Home'} className="space-y-4">
            {!inRoom && tab === 'Mine' && (
              <div className="space-y-4">
                <Stories onAdd={() => setPage('Story')} />
                <WorldChat me={me} join={join} chat={chat} />
              </div>
            )}

            {!inRoom && tab === 'Discover' && (
              <div className="space-y-4">
                <Stories onAdd={() => setPage('Story')} />
                <Games
                  me={me}
                  incomingInvite={incomingInvite}
                  onClearInvite={() => setIncomingInvite(null)}
                  onBalanceChange={done}
                />
              </div>
            )}

            <div hidden={tab !== 'Popular'}>
              <Rooms
                me={me}
                jump={jump}
                chat={chat}
                incomingInvite={incomingInvite}
                onClearInvite={() => setIncomingInvite(null)}
                onBalanceChange={done}
                createOpen={createOpen}
                setCreateOpen={setCreateOpen}
                searchOpen={searchOpen}
                setSearchOpen={setSearchOpen}
                onRoomChange={setInRoom}
                onOpenLeaderboard={() => setPage('Leaderboard')}
                onOpenGames={() => setPage('Game')}
                onOpenVip={() => openWallet('VIP')}
                onOpenDaily={() => setDailyOpen(true)}
                onOpenRules={() => setPage('Rules')}
                themeFx={themeFx}
              />
            </div>
          </div>

          {/* ROYAL PALACE LEADERBOARD */}
          {!inRoom && isLeaderboard && (
            <Leaders me={me} onBack={() => setPage('Home')} />
          )}

          {/* GAME-STYLE A-TO-Z RULES BOARD */}
          {!inRoom && isRules && (
            <RulesBoard
              me={me}
              onBack={() => setPage('Home')}
              onOpenWallet={openWallet}
              onOpenGames={() => setPage('Game')}
            />
          )}

          {/* PROFILE HUB & SHOWCASE */}
          {!inRoom && page === 'Profile' && (
            <Profile
              me={me}
              id={me.id}
              done={done}
              isHub
              openWallet={openWallet}
              openGames={() => setPage('Game')}
              openLeaderboard={() => setPage('Leaderboard')}
              openRules={() => setPage('Rules')}
              openWorld={() => setPage('World')}
              openPost={() => setPage('Post')}
              openStory={() => setPage('Story')}
              openCreateRoom={() => {
                setPage('Home')
                setTab('Popular')
                setCreateOpen(true)
              }}
              openBell={() => {
                enablePush().catch(console.warn)
                setPage('Bell')
              }}
              themeFx={themeFx}
              toggleThemeFx={toggleThemeFx}
            />
          )}

          {/* MESSAGES HUB */}
          {!inRoom && page === 'Message' && (
            <div className="anim-fade-up">
              <Messages
                key={peer?.id}
                me={me}
                start={peer}
                notifCount={notifCount}
                openSupport={() => openWallet('Help')}
                openBell={() => {
                  enablePush().catch(console.warn)
                  setPage('Bell')
                }}
                openWorld={() => setPage('World')}
              />
            </div>
          )}

          {/* WORLD CHAT FULL PAGE */}
          {!inRoom && page === 'World' && (
            <div className="anim-fade-up">
              <WorldChat me={me} join={join} chat={chat} />
            </div>
          )}

          {/* NOTIFICATIONS */}
          {!inRoom && page === 'Bell' && (
            <div className="anim-fade-up">
              <Bell join={join} />
            </div>
          )}

          {/* WALLET / SVIP / STORE / PARTNER / ITEMS / HELP */}
          {!inRoom && page === 'Wallet' && (
            <div className="anim-fade-up">
              <Wallet me={me} done={done} initialTab={walletTab} onOpenDaily={() => setDailyOpen(true)} />
            </div>
          )}

          {/* GAMES WORLD */}
          {!inRoom && page === 'Game' && (
            <div className="anim-fade-up">
              <Games
                me={me}
                incomingInvite={incomingInvite}
                onClearInvite={() => setIncomingInvite(null)}
                onBalanceChange={done}
              />
            </div>
          )}

          {/* COMPOSE POST / STORY */}
          {!inRoom && (page === 'Post' || page === 'Story') && (
            <div className="anim-fade-up">
              <Compose key={page} story={page === 'Story'} close={() => setPage('Home')} />
            </div>
          )}
        </main>

        {/* Daily Reward Modal (wired to real db.rpc('claim', { p_what: 'daily' })!) */}
        {dailyOpen && (
          <DailyRewardModal me={me} onClose={() => setDailyOpen(false)} done={done} />
        )}

        {/* Quick Create Action Sheet */}
        {plus && !inRoom && (
          <>
            <button
              aria-label="Close create menu"
              onClick={() => setPlus(false)}
              className="fixed inset-0 z-40 cursor-pointer bg-black/45 backdrop-blur-[2px] anim-fade-in"
            />
            <div className="fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-lg anim-sheet-up">
              <div className="rounded-t-[30px] border-t border-white bg-white pb-6 pt-2 shadow-2xl">
                <div className="mx-auto mb-2 h-1.5 w-11 rounded-full bg-[#e6d8f7]" />
                <div className="flex items-center justify-between border-b border-[#f2e8fc] px-5 pb-3">
                  <h3 className="font-display text-lg font-bold text-[#2b1f3d]">Quick Actions</h3>
                  <button
                    aria-label="Close"
                    onClick={() => setPlus(false)}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#f4ecfc] text-[#6e6082]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="divide-y divide-[#f5eefc]">
                  {[
                    { label: 'Create Room', desc: 'Start a live voice party room', Icon: Mic },
                    { label: 'Story', desc: 'Share a 24-hour story moment', Icon: Sparkles },
                    { label: 'Post', desc: 'Add a photo to your profile', Icon: Camera },
                    { label: 'World Chat', desc: 'Post live to everyone online', Icon: MessageCircle },
                  ].map(({ label, desc, Icon }) => (
                    <button
                      key={label}
                      className="ms-row py-3.5"
                      onClick={() => {
                        setPlus(false)
                        if (label === 'Create Room') {
                          setPage('Home')
                          setTab('Popular')
                          setCreateOpen(true)
                        } else if (label === 'World Chat') {
                          setPage('World')
                        } else {
                          setPage(label)
                        }
                      }}
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#fce7f3] to-[#ccfbf1] text-[#db2777]">
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-[#2b1f3d]">{label}</p>
                        <p className="text-xs text-[#6e6082]">{desc}</p>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-[#9c8cb3]" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        {/* Floating Pastel 3D Bottom Navigation Bar (exact screenshot feel!) */}
        {!inRoom && !isImmersive && (
          <div className="pointer-events-none fixed inset-x-0 bottom-3 z-40 px-4 pb-safe">
            <nav className="pointer-events-auto ms-bottom-dock mx-auto grid h-[64px] max-w-md grid-cols-4 items-center px-2">
              {navItems.map(({ id, label, Comp }) => {
                const active = id === page
                return (
                  <button
                    key={id}
                    aria-label={label}
                    onClick={() => {
                      setPlus(false)
                      setPeer(undefined)
                      setPage(id)
                    }}
                    className="flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-0.5 transition-transform active:scale-90"
                  >
                    <Comp
                      active={active}
                      className={`h-7 w-7 transition-transform ${active ? 'scale-110' : 'opacity-75'}`}
                    />
                    <span
                      className={`text-[11px] font-bold leading-none ${
                        active ? 'text-[#2b1f3d]' : 'text-[#8c7ba3]'
                      }`}
                    >
                      {label}
                    </span>
                  </button>
                )
              })}
            </nav>
          </div>
        )}
      </div>
    </div>
  )
}

function Compose({ story, close }) {
  const [file, setFile] = useState()
  const [caption, setCaption] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const share = async () => {
    if (!file) return
    setBusy(true)
    try {
      const { error } = await db.from('posts').insert({ image: await upload(file), caption, story })
      if (error) throw error
      close()
    } catch (e) {
      setMsg(e.message)
      setBusy(false)
    }
  }

  const preview = file ? URL.createObjectURL(file) : ''

  return (
    <div className="ms-glass space-y-4 p-5">
      <div className="flex items-center justify-between border-b border-[#f0e6fb] pb-3">
        <h2 className="font-display text-lg font-bold text-[#2b1f3d]">
          {story ? 'New Story' : 'New Post'}
        </h2>
        <button className="btn-sm" onClick={close}>
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>
      </div>
      <label className="ms-upload-zone flex-col justify-center py-6 text-center">
        {preview ? (
          <img src={preview} alt="Preview" className="max-h-60 w-full rounded-2xl object-contain" />
        ) : (
          <div className="flex flex-col items-center gap-2">
            <span className="ms-empty-icon h-12 w-12">
              <ImagePlus className="h-5 w-5" />
            </span>
            <p className="text-sm font-bold text-[#2b1f3d]">Tap to select photo</p>
            <p className="text-xs text-[#6e6082]">JPG, PNG or WebP</p>
          </div>
        )}
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={e => setFile(e.target.files?.[0])}
        />
      </label>
      <input
        className="field"
        placeholder="Write a caption..."
        maxLength={300}
        value={caption}
        onChange={e => setCaption(e.target.value)}
      />
      <button className="btn" disabled={!file || busy} onClick={share}>
        {busy ? 'Sharing…' : story ? 'Share Story' : 'Share Post'}
      </button>
      <p role="alert" className="ms-alert">
        {msg}
      </p>
    </div>
  )
}

function Stories({ onAdd }) {
  const [rows, setRows] = useState([])
  const [open, setOpen] = useState()
  useEffect(() => {
    db.from('posts')
      .select('*, a:profiles(name,avatar_url)')
      .eq('story', true)
      .order('id', { ascending: false })
      .limit(30)
      .then(({ data }) => setRows(data || []))
  }, [])

  return (
    <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
      <button
        onClick={onAdd}
        className="flex shrink-0 cursor-pointer flex-col items-center gap-1 transition-transform active:scale-95"
      >
        <span className="flex h-[60px] w-[60px] items-center justify-center rounded-full border-2 border-dashed border-[#f472b6] bg-white text-[#ec4899] shadow-sm">
          <Plus className="h-6 w-6" />
        </span>
        <span className="text-[11px] font-bold text-[#2b1f3d]">Add Story</span>
      </button>
      {rows.map(s => (
        <button
          key={s.id}
          onClick={() => setOpen(s)}
          className="flex shrink-0 cursor-pointer flex-col items-center gap-1 transition-transform active:scale-95"
        >
          <span className="rounded-full bg-gradient-to-tr from-[#facc15] via-[#ec4899] to-[#2dd4bf] p-[2.5px] shadow-sm">
            <img
              src={s.a?.avatar_url || '/logo.png'}
              alt=""
              className="h-[55px] w-[55px] rounded-full border-2 border-white object-cover"
            />
          </span>
          <span className="max-w-16 truncate text-[11px] font-semibold text-[#2b1f3d]">
            {s.a?.name || 'User'}
          </span>
        </button>
      ))}
      {open && (
        <button
          className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center gap-3 bg-black/92 p-4 anim-fade-in"
          onClick={() => setOpen(undefined)}
        >
          <span className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white">
            <X className="h-5 w-5" />
          </span>
          <img
            src={open.image}
            alt="Story"
            className="max-h-[78vh] max-w-full rounded-3xl object-contain anim-scale-in"
          />
          {open.caption && (
            <p className="max-w-md rounded-2xl bg-black/60 px-4 py-2 text-center text-sm text-white backdrop-blur-md">
              {open.caption}
            </p>
          )}
          <span className="text-xs text-white/70">Tap anywhere to close</span>
        </button>
      )}
    </div>
  )
}

function Messages({ me, start, notifCount, openSupport, openBell, openWorld }) {
  const [rows, setRows] = useState([])
  const [follows, setFollows] = useState([])
  const [peer, setPeer] = useState(start)
  const [tab, setTab] = useState('All')
  const [query, setQuery] = useState('')
  const [text, setText] = useState('')
  const [msg, setMsg] = useState('')

  const get = async () =>
    setRows(
      (
        await db
          .from('dms')
          .select('*, s:profiles!dms_sender_fkey(id,name,avatar_url), r:profiles!dms_receiver_fkey(id,name,avatar_url)')
          .order('id', { ascending: false })
          .limit(300)
      ).data?.reverse() || []
    )

  useEffect(() => {
    get()
    db.from('follows')
      .select('followee')
      .eq('follower', me.id)
      .eq('accepted', true)
      .then(({ data }) => setFollows(data?.map(f => f.followee) || []))
    const ch = db
      .channel('dms')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'dms' }, get)
      .subscribe()
    return () => {
      db.removeChannel(ch)
    }
  }, [])

  const other = m => (m.sender === me.id ? m.r : m.s)
  const send = async () => {
    if (!peer?.id || !text.trim()) return
    const { error } = await db.from('dms').insert({ receiver: peer.id, text: text.trim() })
    setMsg(error?.message || '')
    if (!error) {
      setText('')
      get()
    }
  }

  if (peer) {
    return (
      <div className="ms-glass flex min-h-[68dvh] flex-col overflow-hidden">
        <div className="flex items-center gap-3 border-b border-[#f0e6fb] bg-gradient-to-r from-[#fff5fa] to-[#f0fdfa] px-4 py-3">
          <button className="btn-sm" onClick={() => setPeer(undefined)}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
          <img
            src={peer.avatar_url || '/logo.png'}
            alt=""
            className="h-9 w-9 rounded-full border-2 border-white object-cover shadow-sm"
          />
          <h2 className="truncate font-display text-base font-bold text-[#2b1f3d]">{peer.name}</h2>
        </div>
        <div className="flex-1 space-y-2.5 overflow-y-auto bg-[#fcfaff] p-4">
          {rows.filter(m => other(m)?.id === peer.id).length === 0 && (
            <p className="py-12 text-center text-xs font-medium text-[#8c7ba3]">
              Say hello to start chatting!
            </p>
          )}
          {rows
            .filter(m => other(m)?.id === peer.id)
            .map(m => {
              const mine = m.sender === me.id
              return (
                <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                  <p
                    className={`max-w-[78%] break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-sm ${
                      mine
                        ? 'rounded-br-sm bg-gradient-to-r from-[#f472b6] to-[#ec4899] text-white'
                        : 'rounded-bl-sm bg-white text-[#2b1f3d] border border-[#efe5fa]'
                    }`}
                  >
                    {m.text}
                  </p>
                </div>
              )
            })}
        </div>
        <div className="border-t border-[#f0e6fb] bg-white p-3">
          <div className="flex items-center gap-2">
            <input
              className="field rounded-full"
              maxLength={500}
              value={text}
              placeholder="Write a message..."
              onChange={e => setText(e.target.value)}
            />
            <button
              className="btn-gold-sm min-h-[44px] shrink-0 rounded-full px-4"
              disabled={!text.trim()}
              onClick={send}
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
          {msg && <p role="alert" className="ms-alert mt-2">{msg}</p>}
        </div>
      </div>
    )
  }

  const allChats = [...new Map(rows.filter(m => other(m)?.id).map(m => [other(m).id, m])).values()].reverse()
  const chats = allChats
    .filter(m => (tab === 'All' ? true : follows.includes(other(m).id) === (tab === 'Primary')))
    .filter(m => !query.trim() || (other(m).name || '').toLowerCase().includes(query.toLowerCase()))

  return (
    <div className="space-y-4">
      {/* 4-Column 3D Pastel Action Hub matching Screenshot! */}
      <div className="ms-glass grid grid-cols-4 gap-2 p-4 text-center">
        {[
          { label: 'Customer service', Comp: Support3D, count: 0, onClick: openSupport },
          { label: 'Official assistant', Comp: Assistant3D, count: notifCount, onClick: openBell },
          { label: 'Interactive messages', Comp: ChatHeart3D, count: allChats.length, onClick: () => setTab(t => (t === 'All' ? 'Primary' : 'All')) },
          { label: 'World Greetings', Comp: Greeting3D, count: 0, onClick: openWorld },
        ].map(({ label, Comp, count, onClick }) => (
          <button
            key={label}
            onClick={onClick}
            className="flex cursor-pointer flex-col items-center gap-1.5 transition-transform active:scale-95"
          >
            <div className="relative">
              <Comp className="h-12 w-12" />
              {count > 0 && (
                <span className="absolute -right-1 -top-1 flex min-w-[20px] items-center justify-center rounded-full bg-[#f472b6] px-1 text-[10px] font-bold text-white shadow ring-2 ring-white tabular-nums">
                  {count > 99 ? '99+' : count}
                </span>
              )}
            </div>
            <span className="text-[11px] font-semibold leading-tight text-[#43335a]">
              {label}
            </span>
          </button>
        ))}
      </div>

      {/* Filter Tabs + Search */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9c8cb3]" />
          <input
            className="field rounded-full bg-white pl-10 shadow-sm"
            placeholder="Search chats..."
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="ms-tabs">
        {['All', 'Primary', 'General'].map(t => (
          <button
            key={t}
            className={`ms-tab ${t === tab ? 'ms-tab-active' : ''}`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Rounded DM Conversation Cards matching Screenshot */}
      {chats.length === 0 ? (
        <div className="ms-empty">
          <div className="ms-empty-icon">
            <MessageCircle className="h-6 w-6" />
          </div>
          <div>
            <p className="font-display text-base font-bold text-[#2b1f3d]">No messages yet</p>
            <p className="mt-0.5 text-xs text-[#6e6082]">
              Say hi in World Chat or meet friends in live rooms!
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {chats.map(m => {
            const u = other(m)
            const time = m.created_at
              ? new Date(m.created_at).toLocaleDateString('en-IN', { weekday: 'short' })
              : ''
            return (
              <button
                key={m.id}
                onClick={() => setPeer(u)}
                className="flex w-full cursor-pointer items-center gap-3 rounded-[22px] border border-[#f0e6fb] bg-white p-3 text-left shadow-[0_6px_18px_-12px_rgba(124,77,178,0.22)] transition-all hover:border-[#f9a8d4] active:scale-[0.99]"
              >
                {u.avatar_url ? (
                  <img
                    src={u.avatar_url}
                    alt={u.name || ''}
                    className="h-12 w-12 shrink-0 rounded-full border-2 border-[#fce7f3] object-cover"
                  />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#fce7f3] to-[#ccfbf1] font-display text-lg font-bold text-[#db2777]">
                    {(u.name || 'U')[0]?.toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate font-display text-[15px] font-bold text-[#2b1f3d]">
                      {u.name}
                    </p>
                    <span className="shrink-0 text-[11px] font-medium text-[#9c8cb3]">
                      {time}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[#6e6082]">{m.text}</p>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function Bell({ join }) {
  const [rows, setRows] = useState([])
  const [msg, setMsg] = useState('')
  useEffect(() => {
    db.from('notifications')
      .select('*')
      .order('id', { ascending: false })
      .limit(50)
      .then(({ data }) => setRows(data || []))
  }, [])
  const run = async (q, ok) => {
    const { error } = await q
    setMsg(error ? 'Already done' : ok)
  }
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <p className="font-display text-base font-bold text-[#2b1f3d]">Recent Activity</p>
        <span className="text-xs font-semibold text-[#8c7ba3]">{rows.length} updates</span>
      </div>
      <p role="status" className="ms-status">
        {msg}
      </p>
      {rows.length === 0 ? (
        <div className="ms-empty">
          <div className="ms-empty-icon">
            <BellIcon className="h-6 w-6" />
          </div>
          <div>
            <p className="font-display text-base font-bold text-[#2b1f3d]">All caught up!</p>
            <p className="mt-0.5 text-xs text-[#6e6082]">
              Room invites, follows, and alerts appear here
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {rows.map(n => (
            <div key={n.id} className="ms-glass space-y-2.5 p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#fce7f3] to-[#ccfbf1] text-[#db2777]">
                  <BellIcon className="h-5 w-5" />
                </div>
                <p className="flex-1 pt-1 text-sm font-medium leading-relaxed text-[#2b1f3d]">
                  {n.text}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 pl-[52px]">
                {n.room_id && (
                  <button className="btn-gold-sm" onClick={() => join(n.room_id)}>
                    {n.text?.includes('invited') ? 'Accept invite' : 'Join room'}
                  </button>
                )}
                {n.kind === 'request' && (
                  <button
                    className="btn-mint-sm"
                    onClick={() => run(db.rpc('accept_follow', { p_from: n.actor }), 'Accepted')}
                  >
                    <Check className="h-3.5 w-3.5" />
                    Accept
                  </button>
                )}
                {(n.kind === 'request' || n.kind === 'follow') && (
                  <button
                    className="btn-sm"
                    onClick={() =>
                      run(db.from('follows').insert({ followee: n.actor }), 'Follow sent')
                    }
                  >
                    <UserPlus className="h-3.5 w-3.5 text-[#ec4899]" />
                    Follow Back
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
