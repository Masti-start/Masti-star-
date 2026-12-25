import React, { useMemo, useState } from 'react'
import {
  ArrowLeft,
  Award,
  Bell,
  BookOpen,
  Coins,
  Crown,
  Flame,
  Gamepad2,
  Gift,
  Handshake,
  Heart,
  History,
  Lock,
  MessageCircle,
  Mic,
  Rocket,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
  Wallet,
  Zap,
} from 'lucide-react'
import { BADGES } from './assets'
import { fmtCoins } from './CoinFX'

// Exact PostgreSQL formula from supabase/part2_rooms.sql:
// level = least(100, floor((1 + sqrt(1 + 8 * spent / 1e7)) / 2))
// => spent needed for level L = 5,000,000 * L * (L - 1)
const spentForLevel = lvl => (lvl <= 1 ? 0 : 5000000 * lvl * (lvl - 1))

const RANK_STYLE = {
  Bronze: 'from-[#8c5227] via-[#c77d42] to-[#5a3214] border-amber-400/50 text-amber-100',
  Gold: 'from-[#b8860b] via-[#facc15] to-[#785100] border-yellow-200/80 text-[#2c1500]',
  Platinum: 'from-[#334155] via-[#cbd5e1] to-[#1e293b] border-slate-200/75 text-[#0f172a]',
  Diamond: 'from-[#0e7490] via-[#67e8f9] to-[#155e75] border-cyan-200/80 text-[#052c38]',
  'Master Diamond': 'from-[#1d4ed8] via-[#60a5fa] to-[#1e3a8a] border-blue-200/80 text-white',
  'Elite Diamond': 'from-[#6d28d9] via-[#a78bfa] to-[#4c1d95] border-violet-200/80 text-white',
  'Supreme Diamond': 'from-[#a21caf] via-[#f472b6] to-[#701a75] border-pink-200/80 text-white',
  Heroic: 'from-[#b91c1c] via-[#fb7185] to-[#7f1d1d] border-rose-200/80 text-white',
  'Supreme Heroic': 'from-[#c2410c] via-[#fbbf24] to-[#7c2d12] border-amber-200/80 text-white',
  Master: 'from-[#be123c] via-[#f43f5e] to-[#4c0519] border-rose-200/80 text-white',
  Grandmaster: 'from-[#451a03] via-[#facc15] to-[#991b1b] border-yellow-200 text-yellow-50',
}

const TABS = [
  { id: 'levels', label: 'Levels', Icon: Trophy },
  { id: 'rocket', label: 'Rocket', Icon: Rocket },
  { id: 'seats', label: 'Seats', Icon: Users },
  { id: 'coins', label: 'Coins', Icon: Coins },
  { id: 'vip', label: 'VIP & Partner', Icon: Crown },
  { id: 'games', label: 'Games', Icon: Gamepad2 },
  { id: 'atoz', label: 'A to Z', Icon: Sparkles },
]

const ROCKET_TIERS = [
  { lv: 1, need: '1M', reward: '100K', color: 'from-sky-500/25 to-cyan-500/10 border-cyan-400/40' },
  { lv: 2, need: '3M', reward: '200K', color: 'from-emerald-500/25 to-teal-500/10 border-emerald-400/40' },
  { lv: 3, need: '4M', reward: '300K', color: 'from-violet-500/25 to-purple-500/10 border-violet-400/40' },
  { lv: 4, need: '5M', reward: '500K', color: 'from-pink-500/25 to-rose-500/10 border-pink-400/40' },
  { lv: 5, need: '6M', reward: '5M', color: 'from-amber-400/35 to-orange-500/20 border-yellow-300/80' },
]

const SEAT_TIERS = [
  { lv: 'Room Lv. 1 – 3', seats: '10 Seats', note: 'Seat 1 Host + Seats 2–10', bar: 'w-2/3' },
  { lv: 'Room Lv. 4', seats: '13 Seats', note: 'Seat 1 Host + Seats 2–13', bar: 'w-5/6' },
  { lv: 'Room Lv. 5+', seats: '15 Seats', note: 'Max Seats Unlocked!', bar: 'w-full' },
]

const FOLLOWER_MILESTONES = [
  { count: '100', reward: '50M' },
  { count: '200', reward: '1B' },
  { count: '300', reward: '1B' },
  { count: '400', reward: '1B' },
  { count: '500', reward: '1B' },
  { count: '600', reward: '1B' },
  { count: '700', reward: '1B' },
  { count: '800', reward: '1B' },
  { count: '900', reward: '1B' },
  { count: '1,000', reward: '2B' },
]

const VIP_PLANS = [
  {
    name: 'Weekly VIP',
    price: '₹99',
    days: '7 Days',
    daily: '~285.7K / day',
    total: '~2M Total',
    tone: 'from-pink-500/25 to-fuchsia-500/10 border-pink-300/50',
  },
  {
    name: 'Monthly VIP',
    price: '₹399',
    days: '30 Days',
    daily: '~666.7K / day',
    total: '~20M Total',
    tone: 'from-amber-400/30 to-orange-500/10 border-amber-300/70',
    best: true,
  },
  {
    name: 'Yearly VIP',
    price: '₹999',
    days: '365 Days',
    daily: '~164.4K / day',
    total: '~60M Total',
    tone: 'from-cyan-400/25 to-indigo-500/10 border-cyan-300/60',
  },
]

const TOPUP_PACKS = [
  ['₹99', '1.5M'],
  ['₹150', '3M'],
  ['₹200', '5M'],
  ['₹5,000', '5B'],
  ['₹10,000', '15B'],
]

const STAKES = ['Free', '5K', '100K', '1M', '10M', '100M', '1B', '10B', '100B']

const GIFT_AMTS = ['5K', '100K', '1M', '10M', '15M', '50M', '100M']

const ATOZ_FEATURES = [
  {
    Icon: Mic,
    title: 'Live Voice Rooms',
    desc: 'Create your own voice party room (1 per account). Real-time crystal voice, talking sound waves, mute/kick/ban & theme FX.',
    tag: 'Voice',
  },
  {
    Icon: Gift,
    title: 'Gifts & Animations',
    desc: 'Send 5K to 100M gifts inside rooms. Transparent chroma-keyed video animations fly smoothly right over the live room.',
    tag: 'Live FX',
  },
  {
    Icon: Rocket,
    title: 'Rocket Launch Bonus',
    desc: 'Room gifts charge Rocket Lv.1 → Lv.5 in 59:59 mins. Every launch levels up the room and drops bonus coins on seated users.',
    tag: 'Rewards',
  },
  {
    Icon: Gamepad2,
    title: 'Multiplayer Game Arena',
    desc: 'Play 1v1 Live Carrom, Temple Run Battle & Ludo Number Challenge with live voice active and real stake Prize Pools.',
    tag: 'Games',
  },
  {
    Icon: UserPlus,
    title: 'Follow Popup (4s)',
    desc: 'When anyone follows you from inside a room or outside, a 4-second popup lets you Accept or Reject instantly.',
    tag: 'Social',
  },
  {
    Icon: Users,
    title: 'Mutual Friends & Lists',
    desc: 'Tap Followers / Following on any profile to view friends, open their showcase profiles, or jump straight into DM chat.',
    tag: 'Friends',
  },
  {
    Icon: MessageCircle,
    title: 'World Chat & DMs',
    desc: 'Chat live with everyone online in World Chat (unlocks at Level 2 / 10M spent) or send private 1-on-1 messages anytime.',
    tag: 'Chat',
  },
  {
    Icon: Heart,
    title: 'Stories & Moments',
    desc: 'Share 24-hour Stories and photo Posts with captions, likes & comments directly on your profile showcase.',
    tag: 'Feed',
  },
  {
    Icon: Trophy,
    title: 'Royal Leaderboard',
    desc: 'Top gifters, rooms and star performers shine on the Royal Palace Leaderboard (managed directly by Admin).',
    tag: 'Ranking',
  },
  {
    Icon: History,
    title: 'Wallet & Coin History',
    desc: 'Live Gold Balance shows on Home & Room headers with <3s shine animations. Full transaction log tracks every gift & reward.',
    tag: 'Wallet',
  },
  {
    Icon: Sparkles,
    title: 'Pure Black Frame Stage',
    desc: 'Profile banner is locked to pure black so animated VIP frames, crowns & wings glow cleanly with zero harsh edges.',
    tag: 'Showcase',
  },
  {
    Icon: ShieldCheck,
    title: 'Safety & Mic Recovery',
    desc: 'Report or Block users anytime, recover blocked microphone permissions in Settings, and reach 24/7 Customer Support.',
    tag: 'Safety',
  },
]

export default function RulesBoard({ me, onBack, onOpenWallet, onOpenGames }) {
  const [tab, setTab] = useState('levels')

  const progress = useMemo(() => {
    const level = Math.max(1, Number(me?.level || 1))
    const spent = Math.max(0, Number(me?.spent || 0))
    const nextEntry = BADGES.find(([l]) => l > level)
    if (!nextEntry) {
      return {
        level,
        spent,
        nextBadge: 'Grandmaster',
        nextLevel: 100,
        needed: 0,
        pct: 100,
        maxed: true,
      }
    }
    const [nextLevel, nextBadge] = nextEntry
    const curRankFloor = spentForLevel(level)
    const targetSpent = spentForLevel(nextLevel)
    const span = Math.max(1, targetSpent - curRankFloor)
    const pct = spent <= curRankFloor ? 0 : Math.min(100, Math.max(2, Math.round(((spent - curRankFloor) / span) * 100)))
    return {
      level,
      spent,
      nextBadge,
      nextLevel,
      needed: Math.max(0, targetSpent - spent),
      pct,
      maxed: false,
    }
  }, [me?.level, me?.spent])

  return (
    <div className="min-h-dvh bg-[#07050f] pb-16 text-white anim-fade-in">
      {/* Sticky Game-Board Header */}
      <div className="sticky top-0 z-30 border-b border-amber-300/20 bg-[#0b0716]/95 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-2 px-3.5">
          <button
            aria-label="Back"
            onClick={onBack}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/10 text-white active:scale-95"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#fde047] to-[#d97706] text-[#2b1500] shadow">
              <BookOpen className="h-4 w-4 stroke-[2.5]" />
            </span>
            <h1 className="font-display text-lg font-bold tracking-wide text-[#fde68a]">
              MASTI STAR · RULES
            </h1>
          </div>
          <span className="rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-1 font-mono text-[10px] font-bold text-[#fde047]">
            A–Z BOARD
          </span>
        </div>

        {/* Category Game-Board Tabs */}
        <div className="no-scrollbar mx-auto flex max-w-2xl gap-2 overflow-x-auto px-3.5 pb-3 pt-1">
          {TABS.map(({ id, label, Icon }) => {
            const active = tab === id
            return (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                  active
                    ? 'border-[#fde047] bg-gradient-to-b from-[#fef08a] to-[#f59e0b] text-[#2e1500] shadow-[0_0_16px_rgba(250,204,21,0.45)]'
                    : 'border-white/15 bg-white/5 text-white/75 hover:bg-white/10'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="mx-auto max-w-2xl space-y-4 px-3.5 pt-4">
        {/* Live Player Rank & Progress Hero Board */}
        <div className="relative overflow-hidden rounded-[26px] border border-amber-300/40 bg-gradient-to-br from-[#1f1038] via-[#120b24] to-[#080511] p-4 shadow-[0_14px_38px_-14px_rgba(250,204,21,0.28)]">
          <div className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-amber-400/20 blur-2xl" />
          <div className="relative z-10 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-200/80">
                Your Progress
              </p>
              <p className="font-display text-2xl font-bold text-white">
                Lv.{progress.level}{' '}
                <span className="text-base font-bold text-[#fde047]">· {me?.badge || 'Bronze'}</span>
              </p>
              <p className="mt-0.5 text-xs font-medium text-white/70 tabular-nums">
                Total Gift XP: <strong className="text-white">{fmtCoins(progress.spent)}</strong>
              </p>
            </div>
            <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl border border-amber-300/50 bg-black/60 text-center">
              <Crown className="h-5 w-5 text-[#fde047]" />
              <span className="font-mono text-[10px] font-bold text-amber-200">
                {progress.maxed ? 'MAX' : `→ Lv.${progress.nextLevel}`}
              </span>
            </div>
          </div>

          <div className="relative z-10 mt-3 space-y-1.5">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#f472b6] via-[#facc15] to-[#34d399] transition-all duration-500"
                style={{ width: `${progress.pct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-semibold">
              <span className="text-white/70">
                {progress.maxed
                  ? 'Grandmaster reached!'
                  : `${fmtCoins(progress.needed)} more gift coins for ${progress.nextBadge}`}
              </span>
              <span className="font-mono text-[#fde047] tabular-nums">{progress.pct}%</span>
            </div>
          </div>
        </div>

        {/* 1) LEVELS & BADGES BOARD */}
        {tab === 'levels' && (
          <div className="space-y-4 anim-fade-up">
            {/* How Level Increases */}
            <div className="rounded-[24px] border border-pink-300/30 bg-[#120b21] p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Flame className="h-5 w-5 text-pink-400" />
                <h2 className="font-display text-base font-bold text-white">
                  How Levels Work (Gift XP)
                </h2>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  ['100%', 'Sender XP', 'Every gift counts as level XP', 'text-[#fde047]'],
                  ['50%', 'Receiver Gold', 'Recipient receives 50% in coins', 'text-emerald-300'],
                  ['100%', 'Rocket Charge', 'Powers up the room rocket', 'text-pink-300'],
                ].map(([val, title, sub, col]) => (
                  <div key={title} className="rounded-2xl border border-white/10 bg-black/50 p-2.5">
                    <p className={`font-display text-xl font-bold tabular-nums ${col}`}>{val}</p>
                    <p className="mt-0.5 text-[11px] font-bold text-white">{title}</p>
                    <p className="mt-0.5 text-[10px] leading-tight text-white/60">{sub}</p>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/10 bg-black/40 p-2.5">
                <span className="mr-1 text-[10px] font-bold uppercase text-white/60">Gifts:</span>
                {GIFT_AMTS.map(a => (
                  <span
                    key={a}
                    className="rounded-full border border-amber-300/35 bg-amber-400/10 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#fde68a]"
                  >
                    {a}
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-2 rounded-2xl border border-cyan-300/35 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-100">
                <Zap className="h-4 w-4 shrink-0 text-cyan-300" />
                <span>
                  <strong>Level 2 (10M spent)</strong> unlocks <strong>World Chat</strong>. Formula:{' '}
                  <span className="font-mono">5M × L × (L − 1)</span>
                </span>
              </div>
            </div>

            {/* All 11 Ranks Ladder */}
            <div className="rounded-[24px] border border-amber-300/30 bg-[#120b21] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="truncate font-display text-base font-bold text-[#fde68a]">
                  Bronze → Grandmaster
                </h2>
                <span className="shrink-0 whitespace-nowrap font-mono text-[10px] text-white/60">
                  Total Spent
                </span>
              </div>
              <p className="text-[11px] text-white/65">
                Each rank unlocks its own exclusive <strong>Badge, Animated Frame, and Room Entry Effect</strong>.
              </p>
              <div className="space-y-2 pt-1">
                {BADGES.map(([lv, name]) => {
                  const req = spentForLevel(lv)
                  const unlocked = progress.level >= lv
                  const style = RANK_STYLE[name] || RANK_STYLE.Bronze
                  return (
                    <div
                      key={name}
                      className={`flex items-center justify-between gap-2.5 rounded-2xl border bg-gradient-to-r p-3 ${style} ${
                        unlocked ? 'shadow-md' : 'opacity-80'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-black/35 font-mono text-xs font-extrabold text-white">
                          L{lv}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-display text-sm font-bold">{name}</p>
                          <p className="text-[10px] font-semibold opacity-85">
                            {lv === 1
                              ? 'Starter Rank · Default Access'
                              : `Unlocks ${name} Badge, Frame & Entry`}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-mono text-xs font-extrabold tabular-nums">
                          {req === 0 ? 'Free' : fmtCoins(req)}
                        </p>
                        <p className="text-[10px] font-bold opacity-85">
                          {unlocked ? '✓ Unlocked' : 'Locked'}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {/* 2) ROCKET LAUNCH BOARD */}
        {tab === 'rocket' && (
          <div className="space-y-4 anim-fade-up">
            <div className="rounded-[24px] border border-amber-300/35 bg-[#120b21] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Rocket className="h-5 w-5 text-[#fde047]" />
                  <h2 className="font-display text-base font-bold text-white">
                    Room Rocket Launch Guide
                  </h2>
                </div>
                <span className="rounded-full bg-rose-500/20 px-2.5 py-0.5 font-mono text-[10px] font-bold text-rose-200 ring-1 ring-rose-400/40">
                  Timer: 59m 59s
                </span>
              </div>
              <p className="text-xs leading-relaxed text-white/75">
                Gifts sent inside a room charge the Rocket. Once the target is reached, the rocket
                launches, the <strong>Room Level increases by +1</strong>, and the reward pool is
                split equally among <strong>active seated members</strong>.
              </p>

              <div className="space-y-2">
                {ROCKET_TIERS.map(r => (
                  <div
                    key={r.lv}
                    className={`flex items-center justify-between gap-3 rounded-2xl border bg-gradient-to-r p-3.5 ${r.color}`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-black/50 font-display text-base font-bold text-[#fde047]">
                        Lv.{r.lv}
                      </span>
                      <div>
                        <p className="font-display text-sm font-bold text-white">
                          Rocket Level {r.lv}
                        </p>
                        <p className="text-[11px] font-semibold text-white/75">
                          Target Gifts: <strong className="text-[#fde68a]">{r.need}</strong>
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-sm font-extrabold text-emerald-300 tabular-nums">
                        +{r.reward}
                      </p>
                      <p className="text-[10px] text-white/65">Split on Seats</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1 rounded-2xl border border-amber-300/25 bg-black/50 p-3 text-xs text-amber-100/90">
                <p>
                  • <strong>Active Seat Rule:</strong> Only members seated and active within the
                  last 90 seconds receive the payout.
                </p>
                <p>
                  • <strong>Cycle Reset:</strong> After Level 5 launches (or when the 59:59 timer
                  expires), the cycle resets to Level 1.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* 3) SEATS & ROOM OWNER BOARD */}
        {tab === 'seats' && (
          <div className="space-y-4 anim-fade-up">
            <div className="rounded-[24px] border border-cyan-300/30 bg-[#120b21] p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-cyan-300" />
                <h2 className="font-display text-base font-bold text-white">
                  Room Level → Seats Unlock
                </h2>
              </div>
              <p className="text-xs text-white/70">
                Launching rockets increases Room Level and unlocks additional voice seats:
              </p>
              <div className="space-y-2.5">
                {SEAT_TIERS.map(s => (
                  <div
                    key={s.lv}
                    className="rounded-2xl border border-white/10 bg-black/50 p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-bold text-white">{s.lv}</span>
                      <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 font-mono text-xs font-bold text-[#fde047]">
                        {s.seats}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                      <div className={`h-full rounded-full bg-gradient-to-r from-cyan-400 to-amber-300 ${s.bar}`} />
                    </div>
                    <p className="text-[11px] text-white/65">{s.note}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[24px] border border-amber-300/30 bg-[#120b21] p-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <Lock className="h-5 w-5 text-[#fde047]" />
                <h3 className="font-display text-base font-bold text-white">
                  Seat & Room Owner Rules
                </h3>
              </div>
              <div className="space-y-2 text-xs text-white/80">
                {[
                  ['Host Throne (Seat 1)', 'Seat 1 is permanently reserved for the Room Owner, even when the owner leaves the room or is offline.'],
                  ['1 Room Per Account', 'Every user can own 1 live voice room at a time. Delete your current room to create a new one.'],
                  ['Seat Fill Bonus', 'The Room Owner earns +500K coins once for each unique user who takes a seat.'],
                  ['Owner Controls', 'Mute, Kick, Ban, Private Password, Invite mutual friends, Theme FX, and Mic permissions.'],
                ].map(([t, d]) => (
                  <div key={t} className="rounded-2xl border border-white/10 bg-black/45 p-3">
                    <p className="font-bold text-[#fde68a]">{t}</p>
                    <p className="mt-0.5 text-white/70">{d}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 4) FREE COINS, FOLLOWERS & REFERRALS BOARD */}
        {tab === 'coins' && (
          <div className="space-y-4 anim-fade-up">
            <div className="rounded-[24px] border border-emerald-300/30 bg-[#120b21] p-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <Coins className="h-5 w-5 text-[#fde047]" />
                <h2 className="font-display text-base font-bold text-white">
                  Ways to Earn Free Coins
                </h2>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  ['Signup Bonus', '+500K', 'Instant welcome reward'],
                  ['Daily Login', '+500K/day', '7-day continuous streak'],
                  ['Room Stay Time', '+5K/min', 'Earned per active minute'],
                  ['Seat Fill (Host)', '+500K', 'Per unique seated guest'],
                  ['Referral (You)', '+10M', 'For every friend who joins'],
                  ['Referral (Friend)', '+3M', 'Bonus for using your code'],
                ].map(([title, amt, sub]) => (
                  <div
                    key={title}
                    className="rounded-2xl border border-white/10 bg-black/50 p-3 text-center"
                  >
                    <p className="text-[11px] font-bold text-white/75">{title}</p>
                    <p className="mt-0.5 font-display text-lg font-bold text-[#fde047] tabular-nums">
                      {amt}
                    </p>
                    <p className="mt-0.5 text-[10px] text-white/55">{sub}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[24px] border border-pink-300/35 bg-[#120b21] p-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <Award className="h-5 w-5 text-pink-400" />
                <h2 className="font-display text-base font-bold text-white">
                  Follower Milestones → Coin Rewards
                </h2>
              </div>
              <p className="text-xs text-white/70">
                Rewards are credited automatically to your wallet each time you reach a milestone (once per milestone):
              </p>
              <div className="grid grid-cols-2 gap-2">
                {FOLLOWER_MILESTONES.map(m => (
                  <div
                    key={m.count}
                    className={`flex items-center justify-between rounded-2xl border px-3 py-2.5 ${
                      m.count === '1,000'
                        ? 'col-span-2 border-yellow-300/80 bg-gradient-to-r from-amber-500/25 via-yellow-500/20 to-amber-500/25'
                        : 'border-white/10 bg-black/45'
                    }`}
                  >
                    <span className="text-xs font-bold text-white">{m.count} Followers</span>
                    <span className="font-mono text-xs font-extrabold text-emerald-300 tabular-nums">
                      +{m.reward}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 5) VIP PLANS, TOP-UPS & PARTNER PROGRAM BOARD */}
        {tab === 'vip' && (
          <div className="space-y-4 anim-fade-up">
            <div className="rounded-[24px] border border-amber-300/40 bg-[#120b21] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Crown className="h-5 w-5 text-[#fde047]" />
                  <h2 className="font-display text-base font-bold text-[#fde68a]">
                    VIP / SVIP Plan Benefits
                  </h2>
                </div>
                {onOpenWallet && (
                  <button
                    onClick={() => onOpenWallet('VIP')}
                    className="cursor-pointer rounded-full bg-amber-400 px-3 py-1 text-[11px] font-bold text-[#2d1400] active:scale-95"
                  >
                    Open VIP
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {VIP_PLANS.map(v => (
                  <div
                    key={v.name}
                    className={`rounded-2xl border bg-gradient-to-r p-3.5 ${v.tone}`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <p className="font-display text-sm font-bold text-white">{v.name}</p>
                        {v.best && (
                          <span className="rounded-full bg-[#fde047] px-2 py-0.5 text-[9px] font-extrabold text-[#2b1500]">
                            POPULAR
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-base font-extrabold text-[#fde047]">
                        {v.price}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-semibold text-white/85">
                      <span>{v.days}</span>
                      <span>· {v.daily}</span>
                      <span>· {v.total}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1 rounded-2xl border border-white/10 bg-black/50 p-3 text-xs text-white/80">
                <p>• Exclusive <strong>VIP Animated Avatar Frame</strong> & <strong>Room Entry Effect</strong></p>
                <p>• <strong>Daily Claimable VIP Coins</strong> inside Wallet → VIP</p>
                <p>• <strong>Custom Profile Link</strong> (https://) on your profile page</p>
                <p>• Profile banner is locked to <strong>Pure Black</strong> so animated frames stand out cleanly</p>
              </div>
            </div>

            {/* Coin Top-Up Packs */}
            <div className="rounded-[24px] border border-white/15 bg-[#120b21] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Wallet className="h-5 w-5 text-pink-400" />
                  <h3 className="font-display text-base font-bold text-white">Top-Up Coin Packs</h3>
                </div>
                {onOpenWallet && (
                  <button
                    onClick={() => onOpenWallet('Top-up')}
                    className="cursor-pointer rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold text-white"
                  >
                    Recharge
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                {TOPUP_PACKS.map(([price, coins]) => (
                  <div key={price} className="rounded-2xl border border-white/10 bg-black/50 p-2.5">
                    <p className="font-display text-base font-bold text-[#fde047] tabular-nums">{coins}</p>
                    <p className="font-mono text-[11px] font-semibold text-white/75">{price}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Partner Program */}
            <div className="rounded-[24px] border border-emerald-300/40 bg-gradient-to-br from-[#072721] via-[#0c1a1c] to-[#110c21] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Handshake className="h-5 w-5 text-emerald-300" />
                  <h3 className="font-display text-base font-bold text-emerald-200">
                    Partner (Coin Seller) Program
                  </h3>
                </div>
                {onOpenWallet && (
                  <button
                    onClick={() => onOpenWallet('Partner')}
                    className="cursor-pointer rounded-full bg-emerald-400 px-3 py-1 text-[11px] font-bold text-[#052e22] active:scale-95"
                  >
                    Apply
                  </button>
                )}
              </div>
              <div className="space-y-2 text-xs text-white/85">
                <p>
                  <strong className="text-[#fde047]">Step 1:</strong> Purchase any <strong>VIP Plan</strong> or{' '}
                  <strong>Coin Top-up</strong> first.
                </p>
                <p>
                  <strong className="text-[#fde047]">Step 2:</strong> Open <strong>Wallet → Partner</strong> and
                  tap <strong>Apply to Partner Program</strong>.
                </p>
                <p>
                  <strong className="text-[#fde047]">Step 3:</strong> Once approved by Admin, you unlock:
                </p>
                <ul className="space-y-1 pl-3 text-emerald-100">
                  <li>• Discounted Partner Rate: <strong>₹20 instead of ₹99</strong></li>
                  <li>• Exclusive <strong>Partner Badge</strong> for your profile</li>
                  <li>• Exclusive <strong>Partner Frame & Room Entry Animation</strong></li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* 6) MULTIPLAYER GAME ARENA RULES */}
        {tab === 'games' && (
          <div className="space-y-4 anim-fade-up">
            <div className="rounded-[24px] border border-pink-300/35 bg-[#120b21] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Gamepad2 className="h-5 w-5 text-pink-400" />
                  <h2 className="font-display text-base font-bold text-white">
                    Multiplayer Game Rules
                  </h2>
                </div>
                {onOpenGames && (
                  <button
                    onClick={onOpenGames}
                    className="cursor-pointer rounded-full bg-pink-500 px-3 py-1 text-[11px] font-bold text-white active:scale-95"
                  >
                    Play Now
                  </button>
                )}
              </div>
              <p className="text-xs text-white/75">
                <strong>1v1 Live Carrom, Temple Run Battle & Ludo Number Challenge</strong> follow
                these multiplayer rules:
              </p>

              <div className="space-y-2">
                {[
                  ['1. Invite Players', 'Invite from Room Members (+ & Invite All), Followers (tap a user to invite their followers too), or broadcast to World Chat.'],
                  ['2. Choose Stake Tier', 'Pick any stake from Free up to 100B coins before starting.'],
                  ['3. 5-Second Popup (✓ / ×)', 'Invited players get a 5-second prompt. Accepting moves the stake into the Prize Pool while room voice stays live.'],
                  ['4. Start & Match Timer', 'Host taps Start → 3 → 2 → 1 → GO! → 5-minute match for Temple Run, 20s (max 10 rolls) for Ludo, and NO time limit for Carrom.'],
                  ['5. End & 70% Payout', 'When the match ends → 3 → 2 → 1 → Winner Scoreboard. Winner takes 70% of the Prize Pool (30% fee deducted).'],
                  ['Carrom · 1 vs 1 Rules', '11 White (Host) vs 11 Black (Challenger) + 1 Red Queen + 1 Striker. First opponent to accept locks the match (max 2 players). After pocketing Red, you must confirm it by pocketing your own coin on the next shot or Red returns to center. Foul (pocketed striker) returns 1 coin.'],
                  ['Ludo · Call Players', 'Ludo has a Call Players button that broadcasts to every online user with no player limit — anyone who accepts within 5s joins!'],
                ].map(([title, desc]) => (
                  <div key={title} className="rounded-2xl border border-white/10 bg-black/45 p-3">
                    <p className="font-display text-xs font-bold text-[#fde68a]">{title}</p>
                    <p className="mt-0.5 text-xs text-white/75">{desc}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 rounded-2xl border border-amber-300/30 bg-black/50 p-3">
                <p className="text-[11px] font-bold text-[#fde047]">Available Stake Tiers</p>
                <div className="flex flex-wrap gap-1.5">
                  {STAKES.map(s => (
                    <span
                      key={s}
                      className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 font-mono text-[10px] font-bold text-white"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 7) A TO Z EVERYTHING YOU CAN DO */}
        {tab === 'atoz' && (
          <div className="space-y-3 anim-fade-up">
            <div className="flex items-center gap-2 px-1">
              <Bell className="h-4 w-4 text-[#fde047]" />
              <h2 className="font-display text-base font-bold text-[#fde68a]">
                Everything You Can Do (A to Z)
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {ATOZ_FEATURES.map(({ Icon, title, desc, tag }) => (
                <div
                  key={title}
                  className="rounded-[22px] border border-white/15 bg-[#120b21] p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500/30 to-amber-400/20 text-[#fde047]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-white/70">
                      {tag}
                    </span>
                  </div>
                  <p className="font-display text-sm font-bold text-white">{title}</p>
                  <p className="text-[11px] leading-relaxed text-white/70">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
