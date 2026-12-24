import React, { useEffect, useState } from 'react'
import {
  ArrowLeft,
  Bell as BellIcon,
  Camera,
  Check,
  ChevronRight,
  Coins,
  Copy,
  Crown,
  Gamepad2,
  Globe,
  Handshake,
  HelpCircle,
  Home as HomeIcon,
  ImagePlus,
  LogOut,
  MessageCircle,
  Package,
  Pencil,
  Plus,
  Search,
  Send,
  Share2,
  Sparkles,
  Trophy,
  User,
  UserPlus,
  Wallet as WalletIcon,
  X,
} from 'lucide-react'
import { Country } from 'country-state-city'
import { db } from './supabase'
import { Frame, url } from './media'
import Games from './Games'
import { enablePush } from './push'
import Rooms from './Rooms'
import Wallet from './Wallet'
import Profile, { upload } from './Profile'
import { Banner, WorldChat, Leaders } from './social'

function MeHub({ me, openProfile, openWallet, openPage, openTab, themeOn, toggleTheme }) {
  const [stats, setStats] = useState({ following: 0, followers: 0, posts: 0, uid: me.uid || '', country: me.country || '' })
  const [copied, setCopied] = useState('')

  useEffect(() => {
    db.rpc('profile_view', { p_id: me.id }).then(({ data }) => {
      if (data) {
        setStats({
          following: data.following ?? 0,
          followers: data.followers ?? 0,
          posts: data.posts ?? 0,
          uid: data.uid ?? me.uid ?? '',
          country: data.country ?? me.country ?? '',
        })
      }
    })
  }, [me.id])

  const flag = Country.getCountryByCode((stats.country || '').toUpperCase())?.flag || ''

  const menu = [
    { label: 'Wallet', Icon: WalletIcon, tone: 'from-pink-300 to-rose-400 text-[#4a044e]', go: () => openWallet('VIP') },
    { label: 'Top-up', Icon: Coins, tone: 'from-amber-200 to-yellow-400 text-[#451a03]', go: () => openWallet('Top-up') },
    { label: 'Partner', Icon: Handshake, tone: 'from-teal-200 to-emerald-400 text-[#064e3b]', go: () => openWallet('Partner') },
    { label: 'VIP', Icon: Crown, tone: 'from-violet-200 to-purple-400 text-[#2e1065]', go: () => openWallet('VIP') },
    { label: 'My Items', Icon: Package, tone: 'from-sky-200 to-cyan-400 text-[#082f49]', go: () => openWallet('Assets') },
    { label: 'Games', Icon: Gamepad2, tone: 'from-fuchsia-200 to-pink-400 text-[#4a044e]', go: () => openPage('Game') },
    { label: 'World Chat', Icon: Globe, tone: 'from-indigo-200 to-blue-400 text-[#172554]', go: () => openTab('World Chat') },
    { label: 'Ranking', Icon: Trophy, tone: 'from-orange-200 to-amber-400 text-[#431407]', go: () => openTab('Leaderboard') },
    { label: 'New Post', Icon: Camera, tone: 'from-rose-200 to-pink-400 text-[#4c0519]', go: () => openPage('Post') },
    { label: 'New Story', Icon: Sparkles, tone: 'from-yellow-200 to-orange-400 text-[#422006]', go: () => openPage('Story') },
    { label: 'Invite', Icon: Share2, tone: 'from-emerald-200 to-teal-400 text-[#022c22]', go: () => {
      navigator.clipboard?.writeText(`${location.origin}/?ref=${stats.uid || me.uid}`)
      setCopied('Invite link copied!')
      setTimeout(() => setCopied(''), 2200)
    }},
    { label: 'Help', Icon: HelpCircle, tone: 'from-slate-200 to-sky-300 text-[#0f172a]', go: () => openWallet('Help') },
    { label: 'Edit Profile', Icon: Pencil, tone: 'from-amber-200 to-pink-300 text-[#3b0764]', go: openProfile },
    { label: themeOn ? 'Theme ON' : 'Theme OFF', Icon: Sparkles, tone: themeOn ? 'from-amber-300 to-fuchsia-400 text-[#2e1065]' : 'from-slate-500 to-slate-600 text-white', go: toggleTheme },
    { label: 'Sign Out', Icon: LogOut, tone: 'from-rose-300 to-red-400 text-[#450a0a]', go: () => db.auth.signOut() },
  ]

  return (
    <div className="space-y-4 anim-fade-up">
      {/* Top Me Header Banner (matching Screenshot 3) */}
      <div className="relative overflow-visible rounded-3xl border border-white/15 bg-gradient-to-br from-[#4c1d95]/75 via-[#6b21a8]/55 to-[#155e75]/55 p-5 shadow-xl">
        <button
          onClick={openProfile}
          className="flex w-full cursor-pointer items-center gap-4 text-left overflow-visible"
        >
          <div className="relative h-20 w-20 shrink-0 overflow-visible">
            <img
              src={me.avatar_url || '/logo.png'}
              alt={me.name}
              className="relative z-0 h-20 w-20 rounded-full object-cover ring-3 ring-amber-300/90 shadow-lg"
            />
            <Frame badge={me.equipped_frame} scale="scale-[1.9]" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="truncate font-display text-xl font-extrabold text-white ms-text-crisp">
              {me.name}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-white/90">
              <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 px-2 py-0.5 font-display text-[11px] font-bold text-black">
                Lv.{me.level || 1}
              </span>
              <span
                onClick={e => {
                  e.stopPropagation()
                  navigator.clipboard?.writeText(String(stats.uid || ''))
                  setCopied('ID copied!')
                  setTimeout(() => setCopied(''), 2000)
                }}
                className="inline-flex items-center gap-1 font-mono hover:text-amber-300"
              >
                ID: {stats.uid}
                <Copy className="h-3 w-3" />
              </span>
              {flag && <span className="text-sm leading-none">{flag}</span>}
            </div>
            <p className="font-mono text-xs font-bold text-amber-200 tabular-nums">
              {Number(me.coins).toLocaleString('en-IN')} Coins
            </p>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-white/80" />
        </button>

        {/* 3-Column Stats Row */}
        <div className="mt-5 grid grid-cols-3 divide-x divide-white/15 border-t border-white/15 pt-3.5 text-center">
          {[
            ['Following', stats.following],
            ['Followers', stats.followers],
            ['Posts', stats.posts],
          ].map(([label, val]) => (
            <button
              key={label}
              onClick={openProfile}
              className="cursor-pointer transition-opacity hover:opacity-80"
            >
              <p className="font-display text-lg font-extrabold text-white tabular-nums ms-text-crisp">
                {val}
              </p>
              <p className="text-[11px] font-medium text-white/75">{label}</p>
            </button>
          ))}
        </div>
      </div>

      {copied && <p className="ms-status text-center text-xs">{copied}</p>}

      {/* 4-Column Icon Menu Card (matching Screenshot 3) */}
      <div className="ms-glass p-4">
        <div className="grid grid-cols-4 gap-x-2 gap-y-5">
          {menu.map(({ label, Icon, tone, go }) => (
            <button
              key={label}
              onClick={go}
              className="group flex cursor-pointer flex-col items-center gap-1.5 text-center transition-transform duration-150 active:scale-90"
            >
              <span
                className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${tone} shadow-md transition-transform group-hover:scale-105`}
              >
                <Icon className="h-6 w-6" />
              </span>
              <span className="line-clamp-2 text-[11px] font-semibold leading-tight text-white/90 ms-text-crisp">
                {label}
              </span>
            </button>
          ))}
        </div>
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
  const [searchOpen, setSearchOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [inRoom, setInRoom] = useState(false)
  const [themeOn, setThemeOn] = useState(() => localStorage.getItem('ms_theme_fx') !== '0')

  const toggleTheme = () => {
    setThemeOn(v => {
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
  const openTab = t => {
    setPage('Home')
    setTab(t)
  }

  const navItems = [
    { id: 'Home', label: 'Home', Icon: HomeIcon },
    { id: 'Message', label: 'Message', Icon: MessageCircle },
    { id: 'Game', label: 'Games', Icon: Gamepad2 },
    { id: 'Me', label: 'Profile', Icon: User },
  ]

  const themeSrc = url('theme')

  return (
    <div className="ms-stage">
      {/* Base royal night gradient layer */}
      <div className="ms-ambient">
        <div className="ms-scrim" />
      </div>

      {/* Theme Animation Video floating ABOVE text & cards (pointer-events-none keeps 100% clickability!) */}
      {themeOn && themeSrc && (
        <video
          src={themeSrc}
          muted
          loop
          autoPlay
          playsInline
          aria-hidden="true"
          className="ms-theme-over opacity-50"
        />
      )}

      {/* Real-time rocket & room invite capsule banners */}
      <Banner me={me} join={join} />

      {/* Main App Shell */}
      <div className="relative z-20 isolate flex min-h-dvh flex-col">
        {/* Clean Discovery Top Bar (hidden inside full-screen Voice Room) */}
        {!inRoom && (
          <header className="sticky top-0 z-30 border-b border-white/10 bg-[#120726]/82 backdrop-blur-xl">
            <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-2 px-3 sm:px-5">
              {page === 'Home' ? (
                <>
                  <button
                    aria-label="Search rooms"
                    onClick={() => {
                      setTab('Popular')
                      setSearchOpen(true)
                    }}
                    className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/[0.08] text-pink-300 transition-transform hover:bg-white/[0.15] active:scale-90"
                  >
                    <Search className="h-5 w-5" />
                  </button>

                  <nav className="flex min-w-0 items-center justify-center gap-4 sm:gap-7">
                    {['Popular', 'World Chat', 'Leaderboard'].map(t => {
                      const active = t === tab
                      const label = t === 'Leaderboard' ? 'Rank' : t
                      return (
                        <button
                          key={t}
                          onClick={() => setTab(t)}
                          className={`relative cursor-pointer whitespace-nowrap py-1 font-display transition-all duration-150 ${
                            active
                              ? 'text-base font-extrabold text-white sm:text-lg ms-text-crisp'
                              : 'text-sm font-semibold text-white/55 hover:text-white/85'
                          }`}
                        >
                          {label}
                          {active && (
                            <span className="absolute inset-x-1 -bottom-0.5 h-[3px] rounded-full bg-gradient-to-r from-amber-300 via-yellow-400 to-pink-400" />
                          )}
                        </button>
                      )
                    })}
                  </nav>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      aria-label="Create room"
                      onClick={() => {
                        setTab('Popular')
                        setCreateOpen(true)
                      }}
                      className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-emerald-300 to-teal-500 text-[#052e16] shadow-md transition-transform hover:scale-105 active:scale-90"
                    >
                      <Plus className="h-5 w-5 stroke-[2.5]" />
                    </button>
                    <button
                      aria-label="Notifications"
                      onClick={() => {
                        enablePush().catch(console.warn)
                        setPage('Bell')
                      }}
                      className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/[0.08] text-amber-200 transition-transform hover:bg-white/[0.15] active:scale-90"
                    >
                      <BellIcon className="h-5 w-5" />
                      <span
                        aria-hidden="true"
                        className="absolute right-2 top-2 h-2 w-2 rounded-full bg-amber-400 ring-2 ring-[#120726]"
                      />
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <button
                    aria-label="Back to Home"
                    onClick={() => setPage(page === 'Profile' ? 'Me' : 'Home')}
                    className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/[0.08] text-white transition-transform hover:bg-white/[0.16] active:scale-90"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <p className="font-display text-base font-extrabold text-white ms-text-crisp">
                    {page === 'Me'
                      ? 'Profile'
                      : page === 'Profile'
                        ? 'My Profile'
                        : page === 'Bell'
                          ? 'Notifications'
                          : page === 'Game'
                            ? 'Games'
                            : page}
                  </p>
                  <button
                    onClick={() => openWallet('Top-up')}
                    className="flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/15 px-3 py-1.5 font-mono text-xs font-bold text-amber-200 tabular-nums active:scale-95"
                  >
                    <Coins className="h-3.5 w-3.5 text-amber-300" />
                    {Number(me.coins).toLocaleString('en-IN')}
                  </button>
                </>
              )}
            </div>
          </header>
        )}

        <main className={inRoom ? 'flex-1' : 'mx-auto w-full max-w-5xl flex-1 space-y-4 px-3 pt-3.5 pb-28 sm:px-5'}>
          <div hidden={page !== 'Home'} className="space-y-4 anim-fade-in">
            {!inRoom && tab === 'Popular' && <Stories />}
            <div hidden={tab !== 'Popular'}>
              <Rooms
                me={me}
                jump={jump}
                searchOpen={searchOpen}
                setSearchOpen={setSearchOpen}
                createOpen={createOpen}
                setCreateOpen={setCreateOpen}
                onOpenRanking={() => setTab('Leaderboard')}
                onOpenGames={() => setPage('Game')}
                onRoomChange={setInRoom}
              />
            </div>
            {!inRoom && tab === 'World Chat' && <WorldChat me={me} join={join} chat={chat} />}
            {!inRoom && tab === 'Leaderboard' && <Leaders />}
          </div>

          {!inRoom && page === 'Me' && (
            <MeHub
              me={me}
              openProfile={() => setPage('Profile')}
              openWallet={openWallet}
              openPage={setPage}
              openTab={openTab}
              themeOn={themeOn}
              toggleTheme={toggleTheme}
            />
          )}

          {!inRoom && page === 'Profile' && (
            <div className="mx-auto max-w-2xl anim-fade-up">
              <Profile me={me} id={me.id} done={done} close={() => setPage('Me')} />
            </div>
          )}

          {!inRoom && page === 'Message' && (
            <div className="mx-auto max-w-2xl anim-fade-up">
              <Messages key={peer?.id} me={me} start={peer} />
            </div>
          )}

          {!inRoom && page === 'Bell' && (
            <div className="mx-auto max-w-2xl anim-fade-up">
              <Bell join={join} />
            </div>
          )}

          {!inRoom && page === 'Wallet' && (
            <div className="mx-auto max-w-2xl anim-fade-up">
              <Wallet me={me} done={done} initialTab={walletTab} />
            </div>
          )}

          {!inRoom && page === 'Game' && (
            <div className="mx-auto max-w-3xl anim-fade-up">
              <Games />
            </div>
          )}

          {!inRoom && (page === 'Post' || page === 'Story') && (
            <div className="mx-auto max-w-xl anim-fade-up">
              <Compose key={page} story={page === 'Story'} close={() => setPage('Home')} />
            </div>
          )}
        </main>

        {/* Clean Floating Bottom Navigation Bar (hidden inside full-screen Voice Room) */}
        {!inRoom && (
          <nav className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md rounded-full border border-white/15 bg-[#120726]/88 px-2 py-1.5 shadow-[0_14px_38px_rgba(0,0,0,0.75)] backdrop-blur-xl">
            <div className="grid grid-cols-4 items-center">
              {navItems.map(({ id, label, Icon }) => {
                const active = id === page || (id === 'Me' && page === 'Profile')
                return (
                  <button
                    key={id}
                    onClick={() => {
                      setPeer(undefined)
                      setPage(id)
                    }}
                    className={`flex min-h-[46px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-full transition-all duration-150 active:scale-90 ${
                      active ? 'text-amber-300' : 'text-white/55 hover:text-white'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-12 items-center justify-center rounded-full transition-all duration-150 ${
                        active ? 'bg-gradient-to-r from-amber-400/25 to-pink-500/25' : ''
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="text-[10px] font-bold tracking-tight">{label}</span>
                  </button>
                )
              })}
            </div>
          </nav>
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
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
            {story ? <Sparkles className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
          </div>
          <h2 className="font-display text-lg font-bold text-white">
            {story ? 'New Story' : 'New Post'}
          </h2>
        </div>
        <button className="btn-sm rounded-full" onClick={close}>
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>
      </div>
      <label className="ms-upload-zone flex-col justify-center py-6 text-center">
        {preview ? (
          <img
            src={preview}
            alt="Preview"
            className="max-h-52 w-full rounded-xl object-contain"
          />
        ) : (
          <div className="flex flex-col items-center gap-2">
            <span className="ms-empty-icon h-12 w-12">
              <ImagePlus className="h-5 w-5" />
            </span>
            <p className="font-display text-sm font-bold text-white">Tap to select photo</p>
            <p className="text-xs text-white/55">JPG, PNG or WebP</p>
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
      <button className="btn rounded-full" disabled={!file || busy} onClick={share}>
        {busy ? 'Sharing…' : story ? 'Share story' : 'Share post'}
      </button>
      <p role="alert" className="ms-alert">
        {msg}
      </p>
    </div>
  )
}

function Stories() {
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

  if (rows.length === 0) return null

  return (
    <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
      {rows.map(s => (
        <button
          key={s.id}
          onClick={() => setOpen(s)}
          className="flex shrink-0 cursor-pointer flex-col items-center gap-1 transition-transform duration-150 active:scale-95"
        >
          <span className="rounded-full bg-gradient-to-tr from-pink-500 via-amber-400 to-violet-500 p-[2.5px] shadow-md">
            <img
              src={s.a?.avatar_url || '/logo.png'}
              alt=""
              className="h-14 w-14 rounded-full border-2 border-[#120726] object-cover"
            />
          </span>
          <span className="max-w-16 truncate text-[11px] font-semibold text-white/90 ms-text-crisp">
            {s.a?.name || 'User'}
          </span>
        </button>
      ))}
      {open && (
        <button
          className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center gap-3 bg-black/92 p-4 backdrop-blur-md anim-fade-in"
          onClick={() => setOpen(undefined)}
        >
          <span className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white">
            <X className="h-5 w-5" />
          </span>
          <img
            src={open.image}
            alt="Story"
            className="max-h-[78vh] max-w-full rounded-2xl object-contain shadow-2xl anim-scale-in"
          />
          {open.caption && (
            <p className="max-w-md rounded-xl border border-white/10 bg-[#140d2b]/85 px-4 py-2 text-center text-sm font-medium text-white">
              {open.caption}
            </p>
          )}
          <span className="text-xs font-medium text-white/55">Tap anywhere to close</span>
        </button>
      )}
    </div>
  )
}

function Messages({ me, start }) {
  const [rows, setRows] = useState([])
  const [follows, setFollows] = useState([])
  const [peer, setPeer] = useState(start)
  const [tab, setTab] = useState('Primary')
  const [text, setText] = useState('')
  const [msg, setMsg] = useState('')

  const get = async () =>
    setRows(
      (
        await db
          .from('dms')
          .select('*, s:profiles!dms_sender_fkey(id,name), r:profiles!dms_receiver_fkey(id,name)')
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
      <div className="ms-glass space-y-3 p-4">
        <div className="flex items-center gap-3 border-b border-white/[0.08] pb-3">
          <button className="btn-sm rounded-full" onClick={() => setPeer(undefined)}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
          <h2 className="truncate font-display text-base font-bold text-white">{peer.name}</h2>
        </div>
        <div className="max-h-[52vh] space-y-2 overflow-y-auto pr-1">
          {rows.filter(m => other(m)?.id === peer.id).length === 0 && (
            <div className="py-10 text-center">
              <div className="ms-empty-icon mx-auto mb-2 h-11 w-11">
                <MessageCircle className="h-5 w-5" />
              </div>
              <p className="text-xs text-white/60">Say hello to start the conversation</p>
            </div>
          )}
          {rows
            .filter(m => other(m)?.id === peer.id)
            .map(m => {
              const mine = m.sender === me.id
              return (
                <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                  <p
                    className={`max-w-[82%] break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                      mine
                        ? 'rounded-br-sm bg-gradient-to-r from-amber-400 to-amber-500 font-medium text-black'
                        : 'rounded-bl-sm border border-white/10 bg-white/[0.08] text-white'
                    }`}
                  >
                    {m.text}
                  </p>
                </div>
              )
            })}
        </div>
        <div className="flex items-center gap-2 pt-1">
          <input
            className="field"
            maxLength={500}
            value={text}
            placeholder="Write a message..."
            onChange={e => setText(e.target.value)}
          />
          <button
            className="btn-gold-sm min-h-[46px] shrink-0 rounded-full px-4"
            disabled={!text.trim()}
            onClick={send}
          >
            <Send className="h-4 w-4" />
            Send
          </button>
        </div>
        <p role="alert" className="ms-alert">
          {msg}
        </p>
      </div>
    )
  }

  const chats = [...new Map(rows.filter(m => other(m)?.id).map(m => [other(m).id, m])).values()]
    .reverse()
    .filter(m => follows.includes(other(m).id) === (tab === 'Primary'))

  return (
    <div className="space-y-3">
      <div className="ms-tabs">
        {['Primary', 'General'].map(t => (
          <button
            key={t}
            className={`ms-tab ${t === tab ? 'ms-tab-active' : ''}`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {chats.length === 0 && (
        <div className="ms-empty anim-fade-in">
          <div className="ms-empty-icon">
            <MessageCircle className="h-6 w-6" />
          </div>
          <div>
            <p className="font-display text-sm font-bold text-white">No messages yet</p>
            <p className="mt-0.5 text-xs text-white/55">
              Connect with friends in rooms or World Chat
            </p>
          </div>
        </div>
      )}
      <div className="space-y-2">
        {chats.map(m => (
          <button
            key={m.id}
            className="ms-card-interactive flex w-full cursor-pointer items-center gap-3 p-3.5 text-left"
            onClick={() => setPeer(other(m))}
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600/80 to-fuchsia-600/80 font-display text-base font-bold text-white">
              {(other(m).name || 'U')[0]?.toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-sm font-bold text-white">{other(m).name}</p>
              <p className="truncate text-xs text-slate-300/85">{m.text}</p>
            </div>
          </button>
        ))}
      </div>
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
        <h2 className="font-display text-xl font-bold text-white">Notifications</h2>
        <span className="text-xs text-slate-400">{rows.length} recent</span>
      </div>
      <p role="status" className="ms-status">
        {msg}
      </p>
      {rows.length === 0 && (
        <div className="ms-empty anim-fade-in">
          <div className="ms-empty-icon">
            <BellIcon className="h-6 w-6" />
          </div>
          <div>
            <p className="font-display text-sm font-bold text-white">You&apos;re all caught up</p>
            <p className="mt-0.5 text-xs text-white/55">
              New invites, follows, and alerts appear here
            </p>
          </div>
        </div>
      )}
      <div className="space-y-2">
        {rows.map(n => (
          <div key={n.id} className="ms-glass space-y-2.5 p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400/12 text-amber-300">
                <BellIcon className="h-4 w-4" />
              </div>
              <p className="flex-1 pt-1 text-sm leading-relaxed text-white">{n.text}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {n.room_id && (
                <button className="btn-gold-sm rounded-full" onClick={() => join(n.room_id)}>
                  {n.text?.includes('invited') ? 'Accept invite' : 'Join room'}
                </button>
              )}
              {n.kind === 'request' && (
                <button
                  className="btn-gold-sm rounded-full"
                  onClick={() => run(db.rpc('accept_follow', { p_from: n.actor }), 'Accepted')}
                >
                  <Check className="h-3.5 w-3.5" />
                  Accept
                </button>
              )}
              {(n.kind === 'request' || n.kind === 'follow') && (
                <button
                  className="btn-sm rounded-full"
                  onClick={() =>
                    run(db.from('follows').insert({ followee: n.actor }), 'Follow sent')
                  }
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Follow Back
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
