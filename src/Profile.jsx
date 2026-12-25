import React, { useEffect, useState } from 'react'
import {
  ArrowLeft,
  Award,
  Ban,
  BookOpen,
  Camera,
  ChevronRight,
  Copy,
  ExternalLink,
  Flag,
  Heart,
  ImagePlus,
  Lock,
  LogOut,
  MessageSquare,
  Mic,
  Pencil,
  Plus,
  ShieldOff,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react'
import { Country, State } from 'country-state-city'
import { db } from './supabase'
import MicPermissionPanel from './MicPermission'
import {
  Backpack3D,
  CoinSeller3D,
  Feedback3D,
  Games3D,
  GlobeChat3D,
  Hearts3D,
  Invite3D,
  Level3D,
  LevelBadge,
  Medal3D,
  Settings3D,
  ShieldHeart3D,
  Store3D,
  Svip3D,
  Trophy3D,
  Wallet3D,
} from './GameIcons'
import { ChromaVideo, Frame, Overlay, url, useAssetsVersion } from './media'
import { emitCoinAnim } from './CoinFX'
import { BADGES } from './assets'

export async function upload(file) {
  if (!file) throw new Error('Select an image first')
  const img = await createImageBitmap(file)
  const k = Math.min(1, 1080 / Math.max(img.width, img.height))
  const c = Object.assign(document.createElement('canvas'), {
    width: img.width * k,
    height: img.height * k,
  })
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.8))
  if (!blob) throw new Error('Could not process image')
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user) throw new Error('Please sign in again')
  const path = `avatars/${user.id}/${crypto.randomUUID()}.jpg`
  const { error } = await db.storage.from('app-assets').upload(path, blob)
  if (error) throw error
  return db.storage.from('app-assets').getPublicUrl(path).data.publicUrl
}

function ShowcaseTile({ title, videoKey, badge, onPreview }) {
  useAssetsVersion()
  const src = videoKey ? url(videoKey) : ''
  if (!src) return null
  return (
    <button
      type="button"
      onClick={() => onPreview?.({ src, label: `${title} · ${badge}` })}
      className="group flex cursor-pointer flex-col items-start gap-2 text-left transition-transform active:scale-95"
    >
      <p className="font-display text-sm font-bold text-white">{title}</p>
      <div className="relative h-32 w-32 overflow-hidden rounded-[22px] border border-amber-300/35 bg-black shadow-lg sm:h-36 sm:w-36">
        <ChromaVideo
          src={src}
          maxSize={260}
          threshold={22}
          softness={52}
          darkBackdrop
          className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-105"
        />
        <span className="absolute inset-x-1.5 bottom-1.5 truncate rounded-full border border-amber-300/30 bg-black/85 px-2 py-0.5 text-center font-mono text-[10px] font-bold text-[#fde047]">
          {badge}
        </span>
      </div>
    </button>
  )
}

export default function Profile({
  me,
  id,
  close,
  chat,
  done,
  isHub = false,
  openWallet,
  openGames,
  openLeaderboard,
  openRules,
  openWorld,
  openPost,
  openStory,
  openCreateRoom,
  openBell,
  themeFx,
  toggleThemeFx,
}) {
  const [p, setP] = useState()
  const [posts, setPosts] = useState([])
  const [list, setList] = useState([])
  const [listKind, setListKind] = useState(null)
  const [listLoading, setListLoading] = useState(false)
  const [listError, setListError] = useState('')
  const [viewUserId, setViewUserId] = useState()
  const [previewOverlay, setPreviewOverlay] = useState(null)
  const [edit, setEdit] = useState(false)
  const [detailMode, setDetailMode] = useState(!isHub)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [badges, setBadges] = useState(false)
  const [msg, setMsg] = useState('')
  const [reportOpen, setReportOpen] = useState(false)
  const [reportText, setReportText] = useState('')
  const [blockConfirm, setBlockConfirm] = useState(false)
  const [commentPostId, setCommentPostId] = useState()
  const [commentText, setCommentText] = useState('')
  const [myRoom, setMyRoom] = useState(null)
  const [refs, setRefs] = useState([])
  const [refInput, setRefInput] = useState('')
  const [refBusy, setRefBusy] = useState(false)

  const own = me.id === id

  const loadRefs = () => {
    if (!own || !isHub) return
    db.from('referrals')
      .select('id, code, referrer_reward, referred_id, created_at, friend:profiles!referrals_referred_id_fkey(name, uid)')
      .eq('referrer_id', me.id)
      .order('id', { ascending: false })
      .then(({ data }) => setRefs(data || []), () => {})
  }

  const claimRefCode = async () => {
    if (!refInput.trim() || refBusy) return
    setRefBusy(true)
    setMsg('')
    const { error } = await db.rpc('claim_referral', { p_code: refInput.trim() })
    setRefBusy(false)
    if (error) {
      setMsg(error.message)
    } else {
      setRefInput('')
      setMsg('Referral applied! +3M bonus coins added!')
      emitCoinAnim({ delta: 3000000, label: 'Referral Bonus' })
      done?.()
    }
  }

  const loadMyRoom = () => {
    if (!own || !isHub) return
    db.from('rooms')
      .select('id, name, level')
      .eq('owner', me.id)
      .order('id', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => setMyRoom(data || null))
  }

  useEffect(() => {
    loadMyRoom()
    loadRefs()
    if (!own || !isHub) return
    const syncRoom = () => loadMyRoom()
    window.addEventListener('ms-room-changed', syncRoom)
    return () => window.removeEventListener('ms-room-changed', syncRoom)
  }, [own, isHub, me?.id])

  const openFollowList = async kind => {
    setListKind(kind)
    setListLoading(true)
    setListError('')
    setList([])
    try {
      const { data, error } = await db.rpc('follow_list', {
        p_id: id,
        p_following: kind === 'following',
      })
      if (error) {
        setListError(error.message)
        return
      }
      const rows = data || []
      if (rows.length > 0) {
        const ids = rows.map(r => r.id)
        const { data: profs } = await db
          .from('profiles')
          .select('id, uid, name, avatar_url, level, badge')
          .in('id', ids)
        const byId = new Map((profs || []).map(x => [x.id, x]))
        setList(rows.map(r => ({ ...r, ...(byId.get(r.id) || {}) })))
      } else {
        setList([])
      }
    } finally {
      setListLoading(false)
    }
  }

  const get = async () => {
    const pv = await db.rpc('profile_view', { p_id: id })
    setP(pv.data)
    const ps = await db
      .from('posts')
      .select('*, likes(user_id), comments(id,text,c:profiles(name))')
      .eq('user_id', id)
      .eq('story', false)
      .order('id', { ascending: false })
    setPosts(ps.data || [])
  }

  useEffect(() => {
    get()
  }, [id])

  const run = async q => {
    const { error } = await q
    setMsg(error?.message || '')
    await get()
    done?.()
  }

  if (!p) {
    return (
      <div className="ms-glass m-4 space-y-4 p-6">
        <div className="ms-skeleton mx-auto h-24 w-24 rounded-full" />
        <div className="ms-skeleton mx-auto h-5 w-36" />
        <div className="ms-skeleton h-28 w-full" />
      </div>
    )
  }

  if (edit) {
    return (
      <div className="px-3.5 pt-2">
        <Edit
          me={me}
          close={() => {
            setEdit(false)
            get()
            done?.()
          }}
        />
      </div>
    )
  }

  const flag = Country.getCountryByCode(p.country || '')?.flag
  const entryBadge = p.entry || (own ? me.equipped_entry : null) || p.badge
  const frameBadge = p.frame || (own ? me.equipped_frame : null)

  // Shared interactive Followers / Following Modal + Nested User Profile Viewer
  const renderOverlays = () => (
    <>
      {listKind && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 backdrop-blur-[2px] sm:items-center anim-fade-in">
          <div className="w-full max-w-md space-y-3 rounded-[28px] border border-amber-300/25 bg-black p-4 text-white shadow-2xl anim-sheet-up">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <h3 className="font-display text-lg font-bold capitalize text-white">
                {listKind}
              </h3>
              <button
                aria-label="Close list"
                onClick={() => setListKind(null)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {listLoading ? (
              <p className="py-8 text-center text-xs font-semibold text-white/65">Loading…</p>
            ) : listError ? (
              <p className="rounded-2xl bg-rose-500/20 px-3 py-2 text-center text-xs font-semibold text-rose-200">
                {listError}
              </p>
            ) : list.length === 0 ? (
              <p className="py-8 text-center text-xs font-semibold text-white/65">
                {p.mutual ? `No ${listKind} yet` : 'Follow each other to view this list'}
              </p>
            ) : (
              <div className="max-h-[56dvh] space-y-2 overflow-y-auto pr-1 no-scrollbar">
                {list.map(u => (
                  <div
                    key={u.id}
                    className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-2.5 transition-colors hover:bg-white/10"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setListKind(null)
                        setViewUserId(u.id)
                      }}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                    >
                      <img
                        src={u.avatar_url || '/logo.png'}
                        alt={u.name || 'User'}
                        className="h-11 w-11 shrink-0 rounded-full border border-amber-300/60 object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-sm font-bold text-white">
                          {u.name || 'User'}
                        </p>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          {u.uid != null && (
                            <span className="font-mono text-[10px] text-white/65 tabular-nums">
                              ID: {u.uid}
                            </span>
                          )}
                          <LevelBadge level={u.level || 1} size="xs" />
                        </div>
                      </div>
                    </button>
                    {chat && u.id !== me.id && (
                      <button
                        aria-label={`Message ${u.name}`}
                        onClick={() => {
                          setListKind(null)
                          chat(u)
                        }}
                        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-teal-400/20 text-teal-200 active:scale-90"
                      >
                        <MessageSquare className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setListKind(null)
                        setViewUserId(u.id)
                      }}
                      className="shrink-0 cursor-pointer rounded-full bg-amber-400/20 px-3 py-1.5 text-[11px] font-bold text-[#fde68a] active:scale-95"
                    >
                      View
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {viewUserId && (
        <div className="fixed inset-0 z-[55] flex items-end justify-center bg-black/85 p-3 backdrop-blur-[2px] sm:items-center anim-fade-in">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-[28px] bg-black p-2 shadow-2xl anim-sheet-up">
            <Profile
              me={me}
              id={viewUserId}
              chat={u => {
                setViewUserId(undefined)
                chat?.(u)
              }}
              close={() => setViewUserId(undefined)}
            />
          </div>
        </div>
      )}

      {previewOverlay && (
        <Overlay
          src={previewOverlay.src}
          label={previewOverlay.label}
          muted={false}
          done={() => setPreviewOverlay(null)}
        />
      )}
    </>
  )

  /* PROFILE HUB VIEW */
  if (own && isHub && !detailMode) {
    const menuItems = [
      { label: 'Wallet', Comp: Wallet3D, onClick: () => openWallet?.('Top-up') },
      { label: 'Coin Seller', Comp: CoinSeller3D, onClick: () => openWallet?.('Partner') },
      {
        label: 'Invite Friends',
        Comp: Invite3D,
        onClick: () => {
          navigator.clipboard?.writeText(`${location.origin}/?ref=${p.uid}`)
          setMsg('Invite link copied!')
        },
      },
      { label: 'Medal', Comp: Medal3D, onClick: () => setDetailMode(true) },
      { label: 'SVIP', Comp: Svip3D, tag: 'Join', onClick: () => openWallet?.('VIP') },
      { label: 'Level', Comp: Level3D, onClick: () => openWallet?.('Assets') },
      { label: 'Store', Comp: Store3D, onClick: () => openWallet?.('Top-up') },
      { label: 'My Items', Comp: Backpack3D, onClick: () => openWallet?.('Assets') },
      { label: 'Games', Comp: Games3D, onClick: () => openGames?.() },
      { label: 'Leaderboard', Comp: Trophy3D, tag: 'Top', onClick: () => openLeaderboard?.() },
      {
        label: 'Rules',
        Comp: ({ className }) => (
          <span className={`flex items-center justify-center rounded-2xl border border-amber-300/60 bg-gradient-to-br from-[#2a154d] via-[#130b24] to-black text-[#fde047] shadow-md ${className}`}>
            <BookOpen className="h-6 w-6 stroke-[2.2]" />
          </span>
        ),
        tag: 'A-Z',
        onClick: () => openRules?.(),
      },
      { label: 'World Chat', Comp: GlobeChat3D, onClick: () => openWorld?.() },
      { label: 'Moments', Comp: Hearts3D, onClick: () => openPost?.() },
      { label: 'Stories', Comp: ShieldHeart3D, onClick: () => openStory?.() },
      { label: 'Feedback', Comp: Feedback3D, onClick: () => openWallet?.('Help') },
      { label: 'Settings', Comp: Settings3D, onClick: () => setSettingsOpen(v => !v) },
    ]

    return (
      <div className="relative min-h-dvh pb-6 anim-fade-in">
        {/* Sleek Pure Black Profile Hub Header (frame blends seamlessly with zero dark box!) */}
        <div className="relative overflow-hidden rounded-b-[32px] bg-black px-5 pb-7 pt-6 shadow-[0_16px_36px_-18px_rgba(0,0,0,0.75)]">
          <div className="relative z-10 space-y-5">
            <div className="flex items-center justify-between">
              <span className="font-display text-xs font-bold uppercase tracking-widest text-white/60">
                My Profile
              </span>
              <button
                type="button"
                aria-label="Logout"
                onClick={() => db.auth.signOut()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/40 bg-rose-500/15 px-3 py-1 text-xs font-bold text-rose-200 transition-transform active:scale-95 hover:bg-rose-500/25"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            </div>
            {/* User Header Row */}
            <button
              onClick={() => setDetailMode(true)}
              className="flex w-full cursor-pointer items-center gap-4 text-left transition-transform active:scale-[0.99]"
            >
              <div className="relative ml-1 h-20 w-20 shrink-0 overflow-visible">
                <img
                  src={p.avatar || '/logo.png'}
                  alt={p.name}
                  className="h-20 w-20 rounded-full border-2 border-amber-300/50 object-cover shadow-md"
                />
                <Frame dark badge={frameBadge} sizeClass="h-[145%] w-[145%]" />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5 pl-1">
                <h2 className="truncate font-display text-xl font-bold text-white">
                  {p.name}
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-white/75">
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={e => {
                      e.stopPropagation()
                      navigator.clipboard?.writeText(String(p.uid))
                      setMsg('ID copied!')
                    }}
                    className="inline-flex items-center gap-1 font-mono tabular-nums hover:text-[#fde047]"
                  >
                    ID: {p.uid}
                    <Copy className="h-3 w-3" />
                  </span>
                  {flag && <span>{flag}</span>}
                </div>
                <div className="flex items-center gap-2">
                  <LevelBadge level={p.level || 1} size="xs" />
                  <span className="rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-bold text-[#fde68a]">
                    {p.badge}
                  </span>
                </div>
              </div>
              <ChevronRight className="h-6 w-6 shrink-0 text-white/75" />
            </button>

            {/* 3-Column Stats (Following | Followers | Posts) */}
            <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-4 text-center">
              {[
                ['Following', p.following, () => openFollowList('following')],
                ['Followers', p.followers, () => openFollowList('followers')],
                ['Posts', p.posts, () => setDetailMode(true)],
              ].map(([label, val, onTap]) => (
                <button
                  key={label}
                  onClick={onTap}
                  className="cursor-pointer rounded-2xl py-1 transition-colors hover:bg-white/10"
                >
                  <p className="font-display text-xl font-bold text-[#fde68a] tabular-nums">
                    {val}
                  </p>
                  <p className="text-xs font-semibold text-white/65">{label}</p>
                </button>
              ))}
            </div>

            {/* Prominent Create Room / My Room Action (1 Room Per Account!) */}
            {openCreateRoom && (
              <button
                onClick={openCreateRoom}
                className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-amber-300/45 bg-gradient-to-r from-[#2c124c] via-[#3c1456] to-[#1f1038] px-4 py-3 text-left shadow-lg transition-transform active:scale-[0.98]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#f472b6] to-[#ec4899] text-white shadow">
                    <Mic className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-bold text-white">
                      {myRoom ? `My Room · ${myRoom.name}` : 'Create My Voice Room'}
                    </p>
                    <p className="truncate text-[11px] text-amber-200/80">
                      {myRoom ? `ID: ${myRoom.id} · Tap to enter or delete` : 'Launch your own live party room (1 per user)'}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-gradient-to-b from-[#fef08a] to-[#f59e0b] px-3 py-1 font-display text-[11px] font-bold text-[#311600]">
                  {myRoom ? 'Manage' : '+ Create'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* 4-Column Game-World Menu Grid Card */}
        <div className="mt-3.5 px-3.5 space-y-3">
          {msg && <p role="status" className="ms-status text-center">{msg}</p>}

          <div className="ms-glass grid grid-cols-4 gap-x-2 gap-y-5 px-3 py-5 text-center">
            {menuItems.map(({ label, Comp, tag, onClick }) => (
              <button
                key={label}
                onClick={onClick}
                className="group relative flex cursor-pointer flex-col items-center gap-1.5 transition-transform active:scale-90"
              >
                {tag && (
                  <span className="absolute -top-1 right-1 z-10 rounded-full bg-gradient-to-r from-[#f472b6] to-[#ec4899] px-1.5 py-[1px] text-[9px] font-bold text-white shadow">
                    {tag}
                  </span>
                )}
                <div className="transition-transform group-hover:scale-105">
                  <Comp className="h-11 w-11" />
                </div>
                <span className="max-w-[76px] text-[11px] font-semibold leading-tight text-[#3f2c5c]">
                  {label}
                </span>
              </button>
            ))}
          </div>

          {/* Referral Code & Rewards Card (You get 10M · Friend gets 3M!) */}
          <div className="space-y-3 rounded-[26px] border border-amber-300/45 bg-black p-4 text-white shadow-lg">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-display text-sm font-bold text-[#fde68a]">Invite & Earn Coins</p>
                <p className="text-[11px] font-medium text-white/70">
                  You get <strong className="text-emerald-300">10M</strong> · Friend gets{' '}
                  <strong className="text-[#fde047]">3M</strong>
                </p>
              </div>
              <span className="rounded-full border border-amber-300/50 bg-amber-400/15 px-3 py-1 font-mono text-sm font-extrabold text-[#fde047] tabular-nums">
                {p.uid}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(String(p.uid))
                  setMsg('Referral code copied!')
                }}
                className="btn-gold-sm justify-center min-h-[38px]"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy Code
              </button>
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(`${location.origin}/?ref=${p.uid}`)
                  setMsg('Invite link copied!')
                }}
                className="btn-mint-sm justify-center min-h-[38px]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Copy Link
              </button>
            </div>

            {/* One-time Referral Code Redeem */}
            <div className="flex gap-2">
              <input
                className="min-h-[38px] flex-1 rounded-full border border-white/20 bg-white/10 px-3.5 font-mono text-xs text-white placeholder:text-white/50 focus:border-amber-300 focus:outline-none"
                placeholder="Enter friend's code for +3M"
                value={refInput}
                onChange={e => setRefInput(e.target.value)}
              />
              <button
                disabled={!refInput.trim() || refBusy}
                onClick={claimRefCode}
                className="shrink-0 cursor-pointer rounded-full bg-gradient-to-r from-[#f472b6] to-[#ec4899] px-4 text-xs font-bold text-white disabled:opacity-40"
              >
                {refBusy ? '…' : 'Apply'}
              </button>
            </div>

            {/* Referral Success History */}
            {refs.length > 0 && (
              <div className="space-y-1.5 border-t border-white/10 pt-2.5">
                <p className="text-[11px] font-bold text-emerald-300">
                  Successful Referrals ({refs.length})
                </p>
                {refs.slice(0, 6).map(r => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-1.5 text-xs"
                  >
                    <span className="truncate font-bold text-white">
                      {r.friend?.name || 'Friend'}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] font-bold text-[#fde047]">
                      Success · +10M
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Settings Quick Drawer (includes Microphone Permission recovery!) */}
          {settingsOpen && (
            <div className="ms-glass space-y-3 p-4 anim-fade-up">
              <p className="font-display text-sm font-bold text-[#2b1f3d]">Settings & Account</p>
              <MicPermissionPanel />
              <div className="grid grid-cols-2 gap-2">
                <button className="btn-sm min-h-[40px]" onClick={() => setEdit(true)}>
                  <Pencil className="h-3.5 w-3.5 text-[#ec4899]" />
                  Edit Profile
                </button>
                {toggleThemeFx && (
                  <button className="btn-sm min-h-[40px]" onClick={toggleThemeFx}>
                    <Sparkles className="h-3.5 w-3.5 text-[#ec4899]" />
                    Room FX: {themeFx ? 'ON' : 'OFF'}
                  </button>
                )}
              </div>
              {openBell && (
                <button className="btn-ghost w-full" onClick={openBell}>
                  Notifications & Invites
                </button>
              )}
            </div>
          )}

          {/* Always-visible Logout Button */}
          <button
            type="button"
            className="btn-danger w-full"
            onClick={() => db.auth.signOut()}
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
        {renderOverlays()}
      </div>
    )
  }

  /* PROFILE SHOWCASE DETAIL VIEW (Exact Screenshots 10-10-45-208 & 10-10-37-788!) */
  return (
    <div className="space-y-4 pb-6 anim-fade-up">
      {/* Pure Black Profile Banner Header (locked — no banner edit so avatar frame glows cleanly!) */}
      <div className="relative h-36 w-full overflow-hidden rounded-b-[30px] bg-black">
        <div className="absolute inset-x-3 top-3 flex items-center justify-between">
          {(close || (own && isHub)) ? (
            <button
              aria-label="Back"
              onClick={() => (close ? close() : setDetailMode(false))}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/15 text-white shadow backdrop-blur-sm active:scale-95"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          ) : (
            <span />
          )}
          {own && (
            <button
              onClick={() => setEdit(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-300/40 bg-white/15 px-4 py-1.5 font-display text-sm font-bold text-white shadow backdrop-blur-sm active:scale-95"
            >
              <Pencil className="h-3.5 w-3.5 text-[#fde047]" />
              Edit
            </button>
          )}
        </div>
      </div>

      {/* Pure Black Profile & Animation Showcase Sheet (crisp white/gold text so animations glow!) */}
      <div className="-mt-12 space-y-5 px-3.5">
        <div className="space-y-4 overflow-visible rounded-[28px] border border-amber-300/25 bg-black p-5 pt-3 text-white shadow-[0_18px_40px_-16px_rgba(0,0,0,0.85)]">
          <div className="relative -mt-12 ml-1 h-24 w-24 overflow-visible">
            <img
              src={p.avatar || '/logo.png'}
              alt={p.name}
              className="relative z-0 h-24 w-24 rounded-full border-2 border-amber-300/70 object-cover shadow-lg"
            />
            <Frame dark badge={frameBadge} sizeClass="h-[146%] w-[146%]" />
          </div>

          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-bold text-white">{p.name}</h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                disabled={!own}
                onClick={() => setBadges(!badges)}
                className="cursor-pointer disabled:cursor-default"
              >
                <LevelBadge level={p.level || 1} size="sm" />
              </button>
              <span className="rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-bold text-[#fde68a]">
                {p.badge}
              </span>
              {p.room_level > 0 && (
                <span className="rounded-full border border-pink-400/40 bg-pink-500/20 px-2.5 py-0.5 text-[11px] font-bold text-pink-200">
                  Room Lv.{p.room_level}
                </span>
              )}
            </div>
            <button
              onClick={() => {
                navigator.clipboard?.writeText(String(p.uid))
                setMsg('ID copied!')
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-xs font-semibold text-white/75 hover:text-[#fde047]"
            >
              ID: {p.uid}
              <Copy className="h-3.5 w-3.5" />
              {flag && <span className="ml-1">{flag}</span>}
            </button>
            {p.bio && (
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-white/85">
                {p.bio}
              </p>
            )}
            {p.link && p.link.startsWith('https://') && (
              <a
                className="inline-flex items-center gap-1.5 text-xs font-bold text-pink-300 hover:underline"
                href={p.link}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {p.link}
              </a>
            )}
          </div>

          {badges && (
            <div className="flex flex-wrap gap-2 rounded-2xl border border-white/15 bg-white/5 p-3 anim-fade-in">
              {[...BADGES.filter(([l]) => p.level >= l).map(b => b[1]), 'Partner'].map(b => (
                <button
                  key={b}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-300/35 bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-400/20"
                  onClick={() => run(db.rpc('equip_badge', { p: b }))}
                >
                  <Award className="h-3.5 w-3.5 text-amber-300" />
                  {b}
                </button>
              ))}
            </div>
          )}

          {/* Inline Clickable Stats Row (opens interactive Followers/Following modal!) */}
          <div className="flex items-center gap-5 border-t border-white/15 pt-3 text-sm">
            {['following', 'followers'].map(k => (
              <button
                key={k}
                className="cursor-pointer rounded-xl px-2 py-1 transition-colors hover:bg-white/10 active:scale-95"
                onClick={() => openFollowList(k)}
              >
                <span className="text-white/65 capitalize">{k} </span>
                <span className="font-display font-bold text-[#fde68a] tabular-nums">{p[k]}</span>
              </button>
            ))}
            <span className="px-2 py-1">
              <span className="text-white/65">Posts </span>
              <span className="font-display font-bold text-[#fde68a] tabular-nums">{p.posts}</span>
            </span>
          </div>

          {/* Entrance & Frames Black Animation Theater */}
          {!p.locked && (entryBadge || frameBadge) && (
            <div className="space-y-2.5 rounded-[22px] border border-amber-300/30 bg-black p-4">
              <p className="font-display text-xs font-bold tracking-wide text-[#fde68a]">
                ANIMATIONS · TAP TO PREVIEW
              </p>
              <div className="flex flex-wrap gap-5">
                {entryBadge && (
                  <ShowcaseTile
                    title="Entrance"
                    videoKey={`entry_${entryBadge}`}
                    badge={entryBadge}
                    onPreview={setPreviewOverlay}
                  />
                )}
                {frameBadge && (
                  <ShowcaseTile
                    title="Frame"
                    videoKey={`frame_${frameBadge}`}
                    badge={frameBadge}
                    onPreview={setPreviewOverlay}
                  />
                )}
              </div>
            </div>
          )}

          {/* CP / Relationship Card */}
          <div className="relative overflow-hidden rounded-[22px] border border-white/15 bg-gradient-to-r from-[#2e0b22] via-[#1c0920] to-[#0a2926] p-4">
            <span className="absolute left-1/2 top-0 -translate-x-1/2 rounded-b-xl bg-amber-400 px-3 py-0.5 font-display text-[11px] font-bold text-[#2b1500] shadow-sm">
              CP
            </span>
            <div className="mt-2 flex items-center justify-around">
              <img
                src={p.avatar || '/logo.png'}
                alt={p.name}
                className="h-14 w-14 rounded-full border-2 border-amber-300/70 object-cover shadow"
              />
              <Heart className="h-11 w-11 fill-pink-400 text-pink-300 drop-shadow" />
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(`${location.origin}/?ref=${p.uid}`)
                  setMsg('Invite link copied!')
                }}
                className="flex h-14 w-14 cursor-pointer items-center justify-center rounded-full border-2 border-white/30 bg-white/10 text-white shadow transition-transform active:scale-90"
              >
                <Plus className="h-6 w-6" />
              </button>
            </div>
          </div>

          {/* Medals Section */}
          <div className="space-y-2 border-t border-white/15 pt-4">
            <p className="font-display text-sm font-bold text-white">Medals</p>
            {p.badge && p.badge !== 'Bronze' ? (
              <div className="inline-flex items-center gap-2 rounded-2xl border border-amber-300/35 bg-amber-400/15 px-3.5 py-2">
                <Award className="h-5 w-5 text-[#fde047]" />
                <span className="font-display text-sm font-bold text-[#fde68a]">{p.badge}</span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1 py-4 text-center">
                <Sparkles className="h-8 w-8 text-pink-300" />
                <p className="text-xs font-semibold text-white/60">Nothing here yet</p>
              </div>
            )}
          </div>

          {/* Other-User Actions (Follow / Message / Report / Block / Unblock) */}
          {!own && (
            <div className="space-y-2.5 border-t border-white/15 pt-3">
              <div className="flex flex-wrap gap-2">
                <button
                  className={p.follow == null ? 'btn-gold-sm' : 'inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-xs font-bold text-white'}
                  disabled={p.follow != null}
                  onClick={() => run(db.from('follows').insert({ followee: id }))}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  {p.follow == null ? 'Follow' : p.follow ? 'Following' : 'Requested'}
                </button>
                {!p.locked && chat && (
                  <button className="btn-mint-sm" onClick={() => chat(p)}>
                    <MessageSquare className="h-3.5 w-3.5" />
                    Message
                  </button>
                )}
                <button
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-white/90"
                  onClick={() => setReportOpen(v => !v)}
                >
                  <Flag className="h-3.5 w-3.5" />
                  Report
                </button>
                <button
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-white/90"
                  onClick={() => setBlockConfirm(v => !v)}
                >
                  <Ban className="h-3.5 w-3.5" />
                  Block
                </button>
                <button
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-white/90"
                  onClick={() => run(db.from('blocks').delete().eq('blocked', id))}
                >
                  <ShieldOff className="h-3.5 w-3.5" />
                  Unblock
                </button>
              </div>
              {reportOpen && (
                <div className="flex gap-2">
                  <input
                    className="min-h-[42px] flex-1 rounded-2xl border border-white/20 bg-white/10 px-3.5 text-sm text-white placeholder:text-white/50 focus:border-amber-300 focus:outline-none"
                    placeholder="What happened?"
                    value={reportText}
                    onChange={e => setReportText(e.target.value)}
                  />
                  <button
                    className="btn-gold-sm min-h-[42px] shrink-0 px-4"
                    disabled={!reportText.trim()}
                    onClick={async () => {
                      await run(db.from('reports').insert({ target: id, reason: reportText.trim() }))
                      setReportText('')
                      setReportOpen(false)
                    }}
                  >
                    Send
                  </button>
                </div>
              )}
              {blockConfirm && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-400/50 bg-rose-950/60 p-3 text-sm text-rose-100">
                  <span>Block this user?</span>
                  <div className="flex gap-2">
                    <button
                      className="btn-danger min-h-[34px] px-3 py-1 text-xs"
                      onClick={async () => {
                        await run(db.from('blocks').insert({ blocked: id }))
                        setBlockConfirm(false)
                      }}
                    >
                      Confirm
                    </button>
                    <button className="btn-sm" onClick={() => setBlockConfirm(false)}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {p.locked && (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 p-3 text-sm font-medium text-white/75">
              <Lock className="h-4 w-4 text-pink-300" />
              This account is private
            </div>
          )}
        </div>

        <p role="alert" className={msg.includes('copied') ? 'ms-status' : 'ms-alert'}>
          {msg}
        </p>

        {/* Posts Grid */}
        {posts.length === 0 && !p.locked && (
          <div className="ms-empty">
            <div className="ms-empty-icon">
              <ImagePlus className="h-6 w-6" />
            </div>
            <div>
              <p className="font-display text-base font-bold text-[#2b1f3d]">No posts yet</p>
              <p className="mt-0.5 text-xs text-[#6e6082]">
                {own ? 'Share your first moment from Moments' : 'No photos shared yet'}
              </p>
            </div>
          </div>
        )}
        {posts.length > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {posts.map(x => {
              const liked = x.likes?.some(l => l.user_id === me.id)
              return (
                <article key={x.id} className="ms-glass overflow-hidden">
                  <img
                    src={x.image}
                    alt={x.caption || 'Post'}
                    loading="lazy"
                    className="aspect-square w-full object-cover"
                  />
                  <div className="space-y-2 p-3.5">
                    {x.caption && <p className="text-sm text-[#2b1f3d]">{x.caption}</p>}
                    <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
                      <button
                        className={`inline-flex cursor-pointer items-center gap-1 transition-transform active:scale-90 ${
                          liked ? 'text-rose-500' : 'text-[#6e6082] hover:text-[#2b1f3d]'
                        }`}
                        onClick={() =>
                          run(
                            liked
                              ? db.from('likes').delete().match({ post_id: x.id, user_id: me.id })
                              : db.from('likes').insert({ post_id: x.id })
                          )
                        }
                      >
                        <Heart className={`h-4 w-4 ${liked ? 'fill-current' : ''}`} />
                        <span className="tabular-nums">{x.likes?.length || 0}</span>
                      </button>
                      <button
                        className="cursor-pointer text-[#6e6082] hover:text-[#2b1f3d]"
                        onClick={() => setCommentPostId(commentPostId === x.id ? undefined : x.id)}
                      >
                        Comment
                      </button>
                      {!own && (
                        <button
                          className="ml-auto cursor-pointer text-[#8c7ba3] hover:text-rose-500"
                          onClick={() => run(db.from('reports').insert({ target: id, reason: `Post ${x.id}` }))}
                        >
                          Report
                        </button>
                      )}
                    </div>
                    {commentPostId === x.id && (
                      <div className="flex gap-1.5">
                        <input
                          className="field min-h-[38px] py-1.5 text-xs"
                          placeholder="Write a comment..."
                          maxLength={300}
                          value={commentText}
                          onChange={e => setCommentText(e.target.value)}
                        />
                        <button
                          className="btn-gold-sm shrink-0"
                          disabled={!commentText.trim()}
                          onClick={async () => {
                            await run(db.from('comments').insert({ post_id: x.id, text: commentText.trim() }))
                            setCommentText('')
                            setCommentPostId(undefined)
                          }}
                        >
                          Post
                        </button>
                      </div>
                    )}
                    {x.comments?.length > 0 && (
                      <div className="space-y-1 border-t border-[#f2e8fc] pt-2">
                        {x.comments.map(c => (
                          <p key={c.id} className="text-xs text-[#2b1f3d]">
                            <span className="mr-1 font-bold">{c.c?.name || 'User'}</span>
                            <span className="text-[#6e6082]">{c.text}</span>
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>
      {renderOverlays()}
    </div>
  )
}

function Edit({ me, close }) {
  const [f, set] = useState({
    name: me.name,
    gender: me.gender,
    bio: me.bio || '',
    country: me.country || 'IN',
    state: me.state || '',
    is_private: me.is_private,
    avatar_url: me.avatar_url,
    link: me.link || '',
  })
  const [dob, setDob] = useState('')
  const [isVip, setVip] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    db.from('profile_private')
      .select('dob')
      .single()
      .then(({ data }) => setDob(data?.dob || ''))
    db.from('vip')
      .select('plan')
      .gt('expires_at', new Date().toISOString())
      .then(({ data }) => setVip(!!data?.length))
  }, [])

  const bind = k => ({
    className: 'field',
    value: f[k] || '',
    onChange: e => set({ ...f, [k]: e.target.value }),
  })

  const pic = k => async e => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const u = await upload(file)
      set(v => ({ ...v, [k]: u }))
    } catch (x) {
      setMsg(x.message)
    }
  }

  const save = async () => {
    const body = { ...f, link: f.link || null }
    delete body.banner_url
    if (!isVip) {
      delete body.link
    }
    const { error } = await db.from('profiles').update(body).eq('id', me.id)
    if (error) return setMsg(error.message)
    if (dob) await db.from('profile_private').update({ dob }).eq('id', me.id)
    close()
  }

  return (
    <div className="ms-glass space-y-4 p-5 anim-fade-up">
      <div className="flex items-center justify-between border-b border-[#f0e6fb] pb-3">
        <h2 className="font-display text-lg font-bold text-[#2b1f3d]">Edit Profile</h2>
        <button className="btn-sm" onClick={close}>
          Cancel
        </button>
      </div>
      <label className="group mx-auto flex w-fit cursor-pointer flex-col items-center gap-2 py-1">
        <span className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-4 border-[#fce7f3] bg-[#faf5ff] shadow">
          <img
            src={f.avatar_url || '/logo.png'}
            alt="Profile avatar"
            className="h-full w-full object-cover"
          />
          <span className="absolute bottom-1 right-1 flex h-8 w-8 items-center justify-center rounded-full bg-[#ec4899] text-white shadow">
            <Camera className="h-3.5 w-3.5" />
          </span>
        </span>
        <span className="text-xs font-bold text-[#ec4899]">Change profile photo</span>
        <input type="file" accept="image/*" className="sr-only" onChange={pic('avatar_url')} />
      </label>
      <input {...bind('name')} aria-label="Name" placeholder="Display name" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <select {...bind('gender')} aria-label="Gender">
          <option value="male">Male</option>
          <option value="female">Female</option>
          <option value="none">None</option>
        </select>
        <input
          type="date"
          aria-label="Date of birth"
          className="field"
          value={dob}
          onChange={e => setDob(e.target.value)}
        />
      </div>
      <textarea {...bind('bio')} aria-label="Bio" placeholder="Bio" maxLength={150} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <select
          {...bind('country')}
          aria-label="Country"
          onChange={e => set({ ...f, country: e.target.value, state: '' })}
        >
          {Country.getAllCountries().map(c => (
            <option key={c.isoCode} value={c.isoCode}>
              {c.flag} {c.name}
            </option>
          ))}
        </select>
        <select {...bind('state')} aria-label="State">
          <option value="">Select state</option>
          {State.getStatesOfCountry(f.country).map(s => (
            <option key={s.isoCode}>{s.name}</option>
          ))}
        </select>
      </div>
      <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-[#e6d8f7] bg-[#faf5ff] px-4 py-3 text-sm text-[#2b1f3d]">
        <span className="flex items-center gap-2 font-semibold">
          <Lock className="h-4 w-4 text-[#ec4899]" />
          Private account
        </span>
        <input
          type="checkbox"
          checked={f.is_private}
          onChange={e => set({ ...f, is_private: e.target.checked })}
          className="h-4 w-4 accent-[#ec4899]"
        />
      </label>
      {isVip ? (
        <input {...bind('link')} placeholder="https://your-link" />
      ) : (
        <div className="flex items-center gap-2.5 rounded-2xl border border-[#efe5fa] bg-[#faf5ff] px-4 py-3 text-xs font-medium text-[#6e6082]">
          <Lock className="h-4 w-4 shrink-0 text-[#ec4899]" />
          <span>Custom profile link unlocks with active VIP</span>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button className="btn" onClick={save}>
          Save Changes
        </button>
        <button className="btn-ghost" onClick={close}>
          Cancel
        </button>
      </div>
      <p role="alert" className="ms-alert">
        {msg}
      </p>
    </div>
  )
}
