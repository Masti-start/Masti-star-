import React, { useEffect, useState } from 'react'
import {
  ArrowLeft,
  Bell as BellIcon,
  Camera,
  Check,
  ChevronRight,
  Gamepad2,
  Home as HomeIcon,
  ImagePlus,
  MessageCircle,
  Mic,
  Moon,
  Plus,
  PlusCircle,
  Search,
  Send,
  Sparkles,
  Sun,
  UserPlus,
  Wallet as WalletIcon,
  X,
} from 'lucide-react'
import { db } from './supabase'
import { url } from './media'
import { useTheme } from './theme'
import Games from './Games'
import { enablePush } from './push'
import Rooms from './Rooms'
import Wallet from './Wallet'
import Profile, { upload } from './Profile'
import { Banner, WorldChat, Leaders } from './social'

export default function Home({ me, done }) {
  const [theme, toggleTheme] = useTheme()
  const [page, setPage] = useState('Home')
  const [tab, setTab] = useState('Rooms')
  const [walletTab, setWalletTab] = useState('VIP')
  const [jump, setJump] = useState()
  const [peer, setPeer] = useState()
  const [plus, setPlus] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [inRoom, setInRoom] = useState(false)
  const [themeFx, setThemeFx] = useState(() => localStorage.getItem('ms_theme_fx') === '1')

  const toggleThemeFx = () => {
    setThemeFx(v => {
      const next = !v
      localStorage.setItem('ms_theme_fx', next ? '1' : '0')
      return next
    })
  }

  const join = id => {
    setPage('Home')
    setTab('Rooms')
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
    { id: 'Home', label: 'Home', Icon: HomeIcon },
    { id: 'Message', label: 'Messages', Icon: MessageCircle },
    { id: '+', label: 'Create', Icon: PlusCircle },
    { id: 'Game', label: 'Games', Icon: Gamepad2 },
    { id: 'Wallet', label: 'Wallet', Icon: WalletIcon },
  ]

  const themeSrc = url('theme')

  return (
    <div className="ms-stage">
      {/* Optional theme animation video in Dark Mode (non-blocking) */}
      {theme === 'dark' && themeFx && themeSrc && (
        <video
          src={themeSrc}
          muted
          loop
          autoPlay
          playsInline
          aria-hidden="true"
          className="ms-theme-over opacity-40"
        />
      )}

      {/* Real-time rocket & room invite banners */}
      <Banner me={me} join={join} />

      <div className="relative z-20 flex min-h-dvh flex-col">
        {/* Clean Instagram-style Top Bar (hidden inside full-screen Voice Room) */}
        {!inRoom && (
          <header className="sticky top-0 z-30 border-b border-[#dbdbdb] bg-white/95 backdrop-blur-md dark:border-[#262626] dark:bg-black/95">
            <div className="mx-auto flex h-14 w-full max-w-2xl items-center justify-between gap-3 px-4">
              {page === 'Home' ? (
                <>
                  <button
                    onClick={() => {
                      setPage('Home')
                      setTab('Rooms')
                    }}
                    className="cursor-pointer whitespace-nowrap text-xl font-bold tracking-tight text-black dark:text-white"
                  >
                    Masti Star
                  </button>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                      onClick={toggleTheme}
                      className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-black transition-colors hover:bg-[#f5f5f5] active:scale-95 dark:text-white dark:hover:bg-[#1a1a1a]"
                    >
                      {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                    </button>
                    <button
                      aria-label="Notifications"
                      onClick={() => {
                        enablePush().catch(console.warn)
                        setPage('Bell')
                      }}
                      className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-black transition-colors hover:bg-[#f5f5f5] active:scale-95 dark:text-white dark:hover:bg-[#1a1a1a]"
                    >
                      <BellIcon className="h-5 w-5" />
                      <span
                        aria-hidden="true"
                        className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-[#0095f6] ring-2 ring-white dark:ring-black"
                      />
                    </button>
                    <button
                      aria-label="Open profile"
                      onClick={() => setPage('Profile')}
                      className="ml-0.5 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-95"
                    >
                      <img
                        src={me.avatar_url || '/logo.png'}
                        alt="My profile"
                        className="h-8 w-8 rounded-full border border-[#dbdbdb] object-cover dark:border-[#262626]"
                      />
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <button
                    aria-label="Back"
                    onClick={() => setPage('Home')}
                    className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-black transition-colors hover:bg-[#f5f5f5] active:scale-95 dark:text-white dark:hover:bg-[#1a1a1a]"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <h1 className="truncate text-lg font-semibold text-black dark:text-white">
                    {page === 'Message'
                      ? 'Messages'
                      : page === 'Bell'
                        ? 'Notifications'
                        : page === 'Game'
                          ? 'Games'
                          : page}
                  </h1>
                  <button
                    aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                    onClick={toggleTheme}
                    className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-black transition-colors hover:bg-[#f5f5f5] active:scale-95 dark:text-white dark:hover:bg-[#1a1a1a]"
                  >
                    {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                  </button>
                </>
              )}
            </div>
          </header>
        )}

        <main
          className={
            inRoom
              ? 'flex-1'
              : 'mx-auto w-full max-w-2xl flex-1 space-y-4 px-4 pt-4 pb-24'
          }
        >
          <div hidden={page !== 'Home'} className="space-y-4 anim-fade-in">
            {!inRoom && (
              <nav className="ms-tabs">
                {['Rooms', 'World Chat', 'Leaderboard'].map(t => (
                  <button
                    key={t}
                    className={`ms-tab ${t === tab ? 'ms-tab-active' : ''}`}
                    onClick={() => setTab(t)}
                  >
                    {t}
                  </button>
                ))}
              </nav>
            )}

            {!inRoom && tab === 'Rooms' && <Stories />}

            <div hidden={tab !== 'Rooms'}>
              <Rooms
                me={me}
                jump={jump}
                createOpen={createOpen}
                setCreateOpen={setCreateOpen}
                onRoomChange={setInRoom}
              />
            </div>
            {!inRoom && tab === 'World Chat' && <WorldChat me={me} join={join} chat={chat} />}
            {!inRoom && tab === 'Leaderboard' && <Leaders />}
          </div>

          {!inRoom && page === 'Profile' && (
            <div className="anim-fade-up">
              <Profile
                me={me}
                id={me.id}
                done={done}
                theme={theme}
                toggleTheme={toggleTheme}
                themeFx={themeFx}
                toggleThemeFx={toggleThemeFx}
              />
            </div>
          )}

          {!inRoom && page === 'Message' && (
            <div className="anim-fade-up">
              <Messages key={peer?.id} me={me} start={peer} />
            </div>
          )}

          {!inRoom && page === 'Bell' && (
            <div className="anim-fade-up">
              <Bell join={join} />
            </div>
          )}

          {!inRoom && page === 'Wallet' && (
            <div className="anim-fade-up">
              <Wallet me={me} done={done} initialTab={walletTab} />
            </div>
          )}

          {!inRoom && page === 'Game' && (
            <div className="anim-fade-up">
              <Games />
            </div>
          )}

          {!inRoom && (page === 'Post' || page === 'Story') && (
            <div className="anim-fade-up">
              <Compose key={page} story={page === 'Story'} close={() => setPage('Home')} />
            </div>
          )}
        </main>

        {/* Create Action Sheet (+) matching exact spec */}
        {plus && !inRoom && (
          <>
            <button
              aria-label="Close create menu"
              onClick={() => setPlus(false)}
              className="fixed inset-0 z-40 cursor-pointer bg-black/50 backdrop-blur-[2px] anim-fade-in"
            />
            <div className="fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-lg anim-sheet-up">
              <div className="rounded-t-3xl border-t border-[#dbdbdb] bg-white pb-6 pt-2 shadow-2xl dark:border-[#262626] dark:bg-[#121212]">
                <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-[#dbdbdb] dark:bg-[#363636]" />
                <div className="flex items-center justify-between border-b border-[#dbdbdb] px-4 pb-3 dark:border-[#262626]">
                  <h3 className="text-base font-semibold text-black dark:text-white">Create</h3>
                  <button
                    aria-label="Close"
                    onClick={() => setPlus(false)}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#737373] hover:bg-[#f5f5f5] dark:text-[#a8a8a8] dark:hover:bg-[#262626]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="divide-y divide-[#efefef] dark:divide-[#262626]">
                  {[
                    { label: 'Create Room', desc: 'Start a live voice room', Icon: Mic },
                    { label: 'Story', desc: 'Share a 24-hour photo', Icon: Sparkles },
                    { label: 'Post', desc: 'Add a photo to your profile', Icon: Camera },
                  ].map(({ label, desc, Icon }) => (
                    <button
                      key={label}
                      className="ms-row py-3.5"
                      onClick={() => {
                        setPlus(false)
                        if (label === 'Create Room') {
                          setPage('Home')
                          setTab('Rooms')
                          setCreateOpen(true)
                        } else {
                          setPage(label)
                        }
                      }}
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#efefef] text-black dark:bg-[#262626] dark:text-white">
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-black dark:text-white">{label}</p>
                        <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">{desc}</p>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-[#737373] dark:text-[#a8a8a8]" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        {/* Exact 5-Icon Instagram Bottom Navigation (Home, Message, +, Games, Wallet) */}
        {!inRoom && (
          <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-[#dbdbdb] bg-white pb-safe dark:border-[#262626] dark:bg-black">
            <div className="mx-auto grid h-14 max-w-2xl grid-cols-5 items-center">
              {navItems.map(({ id, label, Icon }) => {
                const isPlus = id === '+'
                const active = id === page
                return (
                  <button
                    key={id}
                    aria-label={label}
                    onClick={() => {
                      if (isPlus) {
                        setPlus(v => !v)
                      } else {
                        setPlus(false)
                        setPeer(undefined)
                        setPage(id)
                      }
                    }}
                    className={`flex min-h-[44px] cursor-pointer items-center justify-center transition-all duration-150 active:scale-90 ${
                      active || (isPlus && plus)
                        ? 'text-black dark:text-white'
                        : 'text-[#737373] hover:text-black dark:text-[#a8a8a8] dark:hover:text-white'
                    }`}
                  >
                    <Icon
                      className={`h-6 w-6 transition-transform ${
                        active ? 'stroke-[2.5]' : 'stroke-[1.75]'
                      } ${isPlus && plus ? 'rotate-45' : ''}`}
                    />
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
      <div className="flex items-center justify-between border-b border-[#dbdbdb] pb-3 dark:border-[#262626]">
        <h2 className="text-base font-semibold text-black dark:text-white">
          {story ? 'New Story' : 'New Post'}
        </h2>
        <button className="btn-sm" onClick={close}>
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>
      </div>
      <label className="ms-upload-zone flex-col justify-center py-6 text-center">
        {preview ? (
          <img src={preview} alt="Preview" className="max-h-60 w-full rounded-xl object-contain" />
        ) : (
          <div className="flex flex-col items-center gap-2">
            <span className="ms-empty-icon h-12 w-12">
              <ImagePlus className="h-5 w-5" />
            </span>
            <p className="text-sm font-semibold text-black dark:text-white">Tap to select photo</p>
            <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">JPG, PNG or WebP</p>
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
          className="flex shrink-0 cursor-pointer flex-col items-center gap-1 transition-transform active:scale-95"
        >
          <span className="rounded-full bg-gradient-to-tr from-[#feda75] via-[#d62976] to-[#4f5bd5] p-[2px]">
            <img
              src={s.a?.avatar_url || '/logo.png'}
              alt=""
              className="h-14 w-14 rounded-full border-2 border-white object-cover dark:border-black"
            />
          </span>
          <span className="max-w-16 truncate text-[11px] font-medium text-black dark:text-white">
            {s.a?.name || 'User'}
          </span>
        </button>
      ))}
      {open && (
        <button
          className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center gap-3 bg-black/95 p-4 anim-fade-in"
          onClick={() => setOpen(undefined)}
        >
          <span className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white">
            <X className="h-5 w-5" />
          </span>
          <img
            src={open.image}
            alt="Story"
            className="max-h-[78vh] max-w-full rounded-2xl object-contain anim-scale-in"
          />
          {open.caption && (
            <p className="max-w-md rounded-xl bg-[#121212] px-4 py-2 text-center text-sm text-white">
              {open.caption}
            </p>
          )}
          <span className="text-xs text-[#a8a8a8]">Tap anywhere to close</span>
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
      <div className="ms-glass flex min-h-[65dvh] flex-col overflow-hidden">
        <div className="flex items-center gap-3 border-b border-[#dbdbdb] px-4 py-3 dark:border-[#262626]">
          <button className="btn-sm" onClick={() => setPeer(undefined)}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
          <img
            src={peer.avatar_url || '/logo.png'}
            alt=""
            className="h-8 w-8 rounded-full border border-[#dbdbdb] object-cover dark:border-[#262626]"
          />
          <h2 className="truncate text-sm font-semibold text-black dark:text-white">{peer.name}</h2>
        </div>
        <div className="flex-1 space-y-2 overflow-y-auto p-4">
          {rows.filter(m => other(m)?.id === peer.id).length === 0 && (
            <p className="py-12 text-center text-xs text-[#737373] dark:text-[#a8a8a8]">
              Say hello to start chatting
            </p>
          )}
          {rows
            .filter(m => other(m)?.id === peer.id)
            .map(m => {
              const mine = m.sender === me.id
              return (
                <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                  <p
                    className={`max-w-[78%] break-words rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                      mine
                        ? 'rounded-br-sm bg-[#0095f6] text-white'
                        : 'rounded-bl-sm bg-[#efefef] text-black dark:bg-[#262626] dark:text-white'
                    }`}
                  >
                    {m.text}
                  </p>
                </div>
              )
            })}
        </div>
        <div className="border-t border-[#dbdbdb] p-3 dark:border-[#262626]">
          <div className="flex items-center gap-2">
            <input
              className="field rounded-full"
              maxLength={500}
              value={text}
              placeholder="Message..."
              onChange={e => setText(e.target.value)}
            />
            <button
              className="btn-gold-sm min-h-[42px] shrink-0 rounded-full px-4"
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

  const chats = [...new Map(rows.filter(m => other(m)?.id).map(m => [other(m).id, m])).values()]
    .reverse()
    .filter(m => follows.includes(other(m).id) === (tab === 'Primary'))
    .filter(m => !query.trim() || (other(m).name || '').toLowerCase().includes(query.toLowerCase()))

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

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737373] dark:text-[#a8a8a8]" />
        <input
          className="field pl-10"
          placeholder="Search conversations"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
      </div>

      {chats.length === 0 ? (
        <div className="ms-empty">
          <div className="ms-empty-icon">
            <MessageCircle className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm font-semibold text-black dark:text-white">No messages yet</p>
            <p className="mt-0.5 text-xs text-[#737373] dark:text-[#a8a8a8]">
              Connect with friends in rooms or World Chat
            </p>
          </div>
        </div>
      ) : (
        <div className="ms-glass divide-y divide-[#efefef] overflow-hidden dark:divide-[#262626]">
          {chats.map(m => {
            const u = other(m)
            return (
              <button key={m.id} className="ms-row" onClick={() => setPeer(u)}>
                {u.avatar_url ? (
                  <img
                    src={u.avatar_url}
                    alt={u.name || ''}
                    className="h-12 w-12 shrink-0 rounded-full border border-[#dbdbdb] object-cover dark:border-[#262626]"
                  />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#0095f6]/15 text-base font-bold text-[#0095f6]">
                    {(u.name || 'U')[0]?.toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-black dark:text-white">{u.name}</p>
                  <p className="truncate text-xs text-[#737373] dark:text-[#a8a8a8]">{m.text}</p>
                </div>
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#0095f6]" />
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
        <p className="text-sm font-semibold text-black dark:text-white">Recent Activity</p>
        <span className="text-xs text-[#737373] dark:text-[#a8a8a8]">{rows.length} items</span>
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
            <p className="text-sm font-semibold text-black dark:text-white">You&apos;re all caught up</p>
            <p className="mt-0.5 text-xs text-[#737373] dark:text-[#a8a8a8]">
              New invites, follows, and alerts appear here
            </p>
          </div>
        </div>
      ) : (
        <div className="ms-glass divide-y divide-[#efefef] overflow-hidden dark:divide-[#262626]">
          {rows.map(n => (
            <div key={n.id} className="space-y-2.5 p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0095f6]/12 text-[#0095f6]">
                  <BellIcon className="h-4 w-4" />
                </div>
                <p className="flex-1 pt-1 text-sm leading-relaxed text-black dark:text-white">{n.text}</p>
              </div>
              <div className="flex flex-wrap gap-2 pl-12">
                {n.room_id && (
                  <button className="btn-gold-sm" onClick={() => join(n.room_id)}>
                    {n.text?.includes('invited') ? 'Accept invite' : 'Join room'}
                  </button>
                )}
                {n.kind === 'request' && (
                  <button
                    className="btn-gold-sm"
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
                    <UserPlus className="h-3.5 w-3.5" />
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
