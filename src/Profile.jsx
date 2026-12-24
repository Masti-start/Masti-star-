import React, { useEffect, useState } from 'react'
import {
  ArrowLeft,
  Award,
  Ban,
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
} from 'lucide-react'
import { Country, State } from 'country-state-city'
import { db } from './supabase'
import { GAME_ASSETS } from './gameAssets'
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
import { ChromaVideo, Frame, url } from './media'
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

function ShowcaseTile({ title, videoKey, badge }) {
  const src = videoKey ? url(videoKey) : ''
  if (!src) return null
  const isFrame = videoKey.startsWith('frame_')
  return (
    <div className="space-y-1.5">
      <p className="font-display text-sm font-bold text-[#2b1f3d]">{title}</p>
      <div
        className={`relative h-28 w-28 overflow-hidden rounded-[22px] border-2 shadow-md ${
          isFrame
            ? 'border-[#e9d5ff] bg-gradient-to-br from-[#2b1448] via-[#1b0c31] to-[#12071f]'
            : 'border-[#efe5fa] bg-[#12071f]'
        }`}
      >
        <ChromaVideo
          src={src}
          maxSize={240}
          threshold={20}
          softness={74}
          darkBackdrop
          className="h-full w-full object-contain"
        />
        <span className="absolute inset-x-1.5 bottom-1.5 truncate rounded-full bg-black/65 px-2 py-0.5 text-center font-mono text-[9px] font-bold text-[#fde047]">
          {badge}
        </span>
      </div>
    </div>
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
  const [list, setList] = useState()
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

  const own = me.id === id

  useEffect(() => {
    if (!own || !isHub) return
    db.from('rooms')
      .select('id, name, level')
      .eq('owner', me.id)
      .order('id', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => setMyRoom(data || null))
  }, [own, isHub, me?.id])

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
  const entryBadge = own ? me.equipped_entry : p.entry
  const frameBadge = p.frame || (own ? me.equipped_frame : null)

  /* PROFILE HUB VIEW (Exact Screenshot 10-10-53-216 with 4-col 3D Pastel Menu Grid!) */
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
      { label: 'World Chat', Comp: GlobeChat3D, onClick: () => openWorld?.() },
      { label: 'Moments', Comp: Hearts3D, onClick: () => openPost?.() },
      { label: 'Stories', Comp: ShieldHeart3D, onClick: () => openStory?.() },
      { label: 'Feedback', Comp: Feedback3D, onClick: () => openWallet?.('Help') },
      { label: 'Settings', Comp: Settings3D, onClick: () => setSettingsOpen(v => !v) },
    ]

    return (
      <div className="relative min-h-dvh pb-6 anim-fade-in">
        {/* Sleek Pure Black Profile Hub Header (frame blends seamlessly with zero dark box!) */}
        <div className="relative overflow-hidden rounded-b-[32px] bg-black px-5 pb-7 pt-8 shadow-[0_16px_36px_-18px_rgba(0,0,0,0.75)]">
          <div className="relative z-10 space-y-6">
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
                ['Following', p.following],
                ['Followers', p.followers],
                ['Posts', p.posts],
              ].map(([label, val]) => (
                <button
                  key={label}
                  onClick={() => setDetailMode(true)}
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
              <button
                className="btn-danger w-full"
                onClick={() => db.auth.signOut()}
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    )
  }

  /* PROFILE SHOWCASE DETAIL VIEW (Exact Screenshots 10-10-45-208 & 10-10-37-788!) */
  return (
    <div className="space-y-4 pb-6 anim-fade-up">
      {/* Pastel Cloud Banner Header with Back & Edit Pill */}
      <div className="relative h-44 w-full overflow-hidden rounded-b-[30px]">
        <img
          src={p.banner || GAME_ASSETS.pastelCloudBg}
          alt="Profile banner"
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-white/40" />
        <div className="absolute inset-x-3 top-3 flex items-center justify-between">
          {(close || (own && isHub)) ? (
            <button
              aria-label="Back"
              onClick={() => (close ? close() : setDetailMode(false))}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/85 text-[#2b1f3d] shadow backdrop-blur-sm active:scale-95"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          ) : (
            <span />
          )}
          {own && (
            <button
              onClick={() => setEdit(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white/90 px-4 py-1.5 font-display text-sm font-bold text-[#2b1f3d] shadow backdrop-blur-sm active:scale-95"
            >
              <Pencil className="h-3.5 w-3.5 text-[#ec4899]" />
              Edit
            </button>
          )}
        </div>
      </div>

      {/* Main White Curved Showcase Sheet */}
      <div className="-mt-12 space-y-5 px-3.5">
        <div className="ms-glass space-y-4 p-5 pt-3 overflow-visible">
          <div className="relative -mt-12 h-24 w-24 overflow-visible">
            <img
              src={p.avatar || '/logo.png'}
              alt={p.name}
              className="relative z-0 h-24 w-24 rounded-full border-4 border-white object-cover shadow-lg"
            />
            <Frame badge={frameBadge} sizeClass="h-[145%] w-[145%]" />
          </div>

          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-bold text-[#2b1f3d]">{p.name}</h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                disabled={!own}
                onClick={() => setBadges(!badges)}
                className="cursor-pointer disabled:cursor-default"
              >
                <LevelBadge level={p.level || 1} size="sm" />
              </button>
              <span className="rounded-full bg-[#dcfce7] px-2.5 py-0.5 text-[11px] font-bold text-[#15803d]">
                {p.badge}
              </span>
              {p.room_level > 0 && (
                <span className="rounded-full bg-[#fce7f3] px-2.5 py-0.5 text-[11px] font-bold text-[#be185d]">
                  Room Lv.{p.room_level}
                </span>
              )}
            </div>
            <button
              onClick={() => {
                navigator.clipboard?.writeText(String(p.uid))
                setMsg('ID copied!')
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-xs font-semibold text-[#6e6082] hover:text-[#ec4899]"
            >
              ID: {p.uid}
              <Copy className="h-3.5 w-3.5" />
              {flag && <span className="ml-1">{flag}</span>}
            </button>
            {p.bio && (
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#3f2c5c]">
                {p.bio}
              </p>
            )}
            {p.link && p.link.startsWith('https://') && (
              <a
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#ec4899] hover:underline"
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
            <div className="flex flex-wrap gap-2 rounded-2xl border border-[#efe5fa] bg-[#faf7ff] p-3 anim-fade-in">
              {[...BADGES.filter(([l]) => p.level >= l).map(b => b[1]), 'Partner'].map(b => (
                <button
                  key={b}
                  className="btn-sm"
                  onClick={() => run(db.rpc('equip_badge', { p: b }))}
                >
                  <Award className="h-3.5 w-3.5 text-amber-500" />
                  {b}
                </button>
              ))}
            </div>
          )}

          {/* Inline Stats Row */}
          <div className="flex items-center gap-5 border-t border-[#f2e8fc] pt-3 text-sm">
            {['following', 'followers'].map(k => (
              <button
                key={k}
                disabled={!p.mutual}
                className="cursor-pointer disabled:cursor-default"
                onClick={async () =>
                  setList(
                    (await db.rpc('follow_list', { p_id: id, p_following: k === 'following' })).data
                  )
                }
              >
                <span className="text-[#6e6082] capitalize">{k} </span>
                <span className="font-display font-bold text-[#2b1f3d] tabular-nums">{p[k]}</span>
              </button>
            ))}
            <span>
              <span className="text-[#6e6082]">Posts </span>
              <span className="font-display font-bold text-[#2b1f3d] tabular-nums">{p.posts}</span>
            </span>
          </div>

          {list?.length > 0 && (
            <div className="space-y-1 rounded-2xl border border-[#efe5fa] bg-[#faf7ff] p-3">
              {list.map(u => (
                <p key={u.id} className="text-sm font-medium text-[#2b1f3d]">
                  {u.name}
                </p>
              ))}
            </div>
          )}

          {/* Pastel CP / Relationship Card matching Screenshot! */}
          <div className="relative overflow-hidden rounded-[22px] bg-gradient-to-r from-[#fbcfe8] via-[#fce7f3] to-[#ccfbf1] p-4">
            <span className="absolute left-1/2 top-0 -translate-x-1/2 rounded-b-xl bg-white px-3 py-0.5 font-display text-[11px] font-bold text-[#db2777] shadow-sm">
              CP
            </span>
            <div className="mt-2 flex items-center justify-around">
              <img
                src={p.avatar || '/logo.png'}
                alt={p.name}
                className="h-14 w-14 rounded-full border-2 border-white object-cover shadow"
              />
              <Heart className="h-11 w-11 fill-[#f9a8d4] text-[#f472b6] drop-shadow" />
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(`${location.origin}/?ref=${p.uid}`)
                  setMsg('Invite link copied!')
                }}
                className="flex h-14 w-14 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-white/90 text-[#6e6082] shadow transition-transform active:scale-90"
              >
                <Plus className="h-6 w-6" />
              </button>
            </div>
          </div>

          {/* Entrance & Frames Video Showcase */}
          {!p.locked && (entryBadge || frameBadge) && (
            <div className="flex flex-wrap gap-5 pt-1">
              {entryBadge && (
                <ShowcaseTile title="Entrance" videoKey={`entry_${entryBadge}`} badge={entryBadge} />
              )}
              {frameBadge && (
                <ShowcaseTile title="Frames" videoKey={`frame_${frameBadge}`} badge={frameBadge} />
              )}
            </div>
          )}

          {/* Medals Section (matching Screenshot gift-box empty state!) */}
          <div className="space-y-2 border-t border-[#f2e8fc] pt-4">
            <p className="font-display text-sm font-bold text-[#2b1f3d]">Medals</p>
            {p.badge && p.badge !== 'Bronze' ? (
              <div className="inline-flex items-center gap-2 rounded-2xl bg-[#fdf2f8] px-3.5 py-2">
                <Award className="h-5 w-5 text-amber-500" />
                <span className="font-display text-sm font-bold text-[#2b1f3d]">{p.badge}</span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1 py-4 text-center">
                <Sparkles className="h-8 w-8 text-[#f472b6]" />
                <p className="text-xs font-semibold text-[#8c7ba3]">Nothing here yet</p>
              </div>
            )}
          </div>

          {/* Other-User Actions (Follow / Message / Report / Block / Unblock) */}
          {!own && (
            <div className="space-y-2.5 border-t border-[#f2e8fc] pt-3">
              <div className="flex flex-wrap gap-2">
                <button
                  className={p.follow == null ? 'btn-gold-sm' : 'btn-sm'}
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
                <button className="btn-sm" onClick={() => setReportOpen(v => !v)}>
                  <Flag className="h-3.5 w-3.5" />
                  Report
                </button>
                <button className="btn-sm" onClick={() => setBlockConfirm(v => !v)}>
                  <Ban className="h-3.5 w-3.5" />
                  Block
                </button>
                <button
                  className="btn-sm"
                  onClick={() => run(db.from('blocks').delete().eq('blocked', id))}
                >
                  <ShieldOff className="h-3.5 w-3.5" />
                  Unblock
                </button>
              </div>
              {reportOpen && (
                <div className="flex gap-2">
                  <input
                    className="field"
                    placeholder="What happened?"
                    value={reportText}
                    onChange={e => setReportText(e.target.value)}
                  />
                  <button
                    className="btn-gold-sm min-h-[44px] shrink-0 px-4"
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
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-700">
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
            <div className="flex items-center justify-center gap-2 rounded-2xl bg-[#faf5ff] p-3 text-sm font-medium text-[#6e6082]">
              <Lock className="h-4 w-4 text-[#ec4899]" />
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
    banner_url: me.banner_url,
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
    if (!isVip) {
      delete body.link
      delete body.banner_url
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
        <div className="space-y-3">
          <label className="ms-upload-zone">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#fce7f3] text-[#db2777]">
              <ImagePlus className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[#2b1f3d]">VIP Profile Banner</p>
              <p className="truncate text-xs text-[#6e6082]">
                {f.banner_url ? 'Tap to replace banner image' : 'Tap to upload a wide cover photo'}
              </p>
            </div>
            <input type="file" accept="image/*" className="sr-only" onChange={pic('banner_url')} />
          </label>
          <input {...bind('link')} placeholder="https://your-link" />
        </div>
      ) : (
        <div className="flex items-center gap-2.5 rounded-2xl border border-[#efe5fa] bg-[#faf5ff] px-4 py-3 text-xs font-medium text-[#6e6082]">
          <Lock className="h-4 w-4 shrink-0 text-[#ec4899]" />
          <span>Banner and custom link unlock with active VIP</span>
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
