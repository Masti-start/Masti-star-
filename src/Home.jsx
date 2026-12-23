import React, { useEffect, useState } from 'react'
import {
  ArrowLeft,
  Bell as BellIcon,
  Camera,
  Check,
  Coins,
  Gamepad2,
  Home as HomeIcon,
  ImagePlus,
  MessageCircle,
  Mic,
  Plus,
  Send,
  Sparkles,
  UserPlus,
  Wallet as WalletIcon,
  X,
} from 'lucide-react'
import { db } from './supabase'
import { url } from './media'
import Games from './Games'
import { enablePush } from './push'
import Rooms from './Rooms'
import Wallet from './Wallet'
import Profile, { upload } from './Profile'
import { Banner, WorldChat, Leaders } from './social'

export default function Home({ me, done }) {
  const [page, setPage] = useState('Home')
  const [tab, setTab] = useState('Rooms')
  const [jump, setJump] = useState()
  const [peer, setPeer] = useState()
  const [plus, setPlus] = useState(false)

  const join = id => {
    setPage('Home')
    setTab('Rooms')
    setJump({ id })
  }
  const chat = p => {
    setPeer(p)
    setPage('Message')
  }

  const navItems = [
    { id: 'Home', label: 'Home', Icon: HomeIcon },
    { id: 'Message', label: 'Chat', Icon: MessageCircle },
    { id: '+', label: 'Create', Icon: Plus },
    { id: 'Game', label: 'Games', Icon: Gamepad2 },
    { id: 'Wallet', label: 'Wallet', Icon: WalletIcon },
  ]

  return (
    <div className="ms-stage">
      {/* Dedicated fixed background theme layer with contrast scrim */}
      <div className="ms-ambient">
        <video
          src={url('theme')}
          muted
          loop
          autoPlay
          playsInline
          className="relative z-0 h-full w-full object-cover opacity-30"
        />
        <div className="ms-scrim z-10" />
      </div>

      {/* Real-time rocket & room invite banners (above header) */}
      <Banner me={me} join={join} />

      {/* Foreground application shell strictly layered above theme */}
      <div className="relative z-20 isolate flex min-h-dvh flex-col">
        <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0e0820]/85 backdrop-blur-xl">
          <div className="mx-auto flex h-14 w-full max-w-2xl items-center justify-between gap-4 px-4">
            <button
              aria-label="Open profile"
              onClick={() => setPage('Profile')}
              className="flex min-w-0 cursor-pointer items-center gap-2.5 rounded-full pr-2 transition-all duration-150 active:scale-95"
            >
              <img
                src={me.avatar_url || '/logo.png'}
                alt="My profile"
                className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-amber-400/75 shadow-sm shadow-amber-500/30"
              />
              <span className="hidden truncate font-display text-sm font-bold text-white sm:inline">
                {me.name}
              </span>
            </button>

            <button
              onClick={() => setPage('Home')}
              className="ms-gold-text cursor-pointer whitespace-nowrap font-display text-lg font-extrabold tracking-tight transition-opacity hover:opacity-90 active:scale-95"
            >
              Masti Star
            </button>

            <div className="flex shrink-0 items-center gap-2">
              <button
                onClick={() => setPage('Wallet')}
                className="hidden cursor-pointer items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 font-mono text-xs font-semibold text-amber-300 tabular-nums transition-all duration-150 hover:bg-amber-400/20 active:scale-95 sm:flex"
              >
                <Coins className="h-3.5 w-3.5" />
                {Number(me.coins).toLocaleString('en-IN')}
              </button>
              <button
                aria-label="Notifications"
                onClick={() => {
                  enablePush().catch(console.warn)
                  setPage('Bell')
                }}
                className={`anim-bell relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border transition-all duration-150 active:scale-95 ${
                  page === 'Bell'
                    ? 'border-amber-400/60 bg-amber-400/20 text-amber-300 shadow-md shadow-amber-500/20'
                    : 'border-white/10 bg-white/[0.06] text-white hover:border-white/25 hover:bg-white/[0.12]'
                }`}
              >
                <BellIcon className="h-5 w-5" />
                <span
                  aria-hidden="true"
                  className="absolute right-2 top-2 h-2 w-2 rounded-full bg-amber-400 ring-2 ring-[#0e0820]"
                />
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-2xl flex-1 space-y-4 px-4 pt-4 pb-28">
          <div hidden={page !== 'Home'} className="space-y-4 anim-fade-in">
            <Stories />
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
            <div hidden={tab !== 'Rooms'}>
              <Rooms me={me} jump={jump} />
            </div>
            {tab === 'World Chat' && <WorldChat me={me} join={join} chat={chat} />}
            {tab === 'Leaderboard' && <Leaders />}
          </div>

          {page === 'Profile' && (
            <div className="anim-fade-up">
              <Profile me={me} id={me.id} done={done} />
            </div>
          )}
          {page === 'Message' && (
            <div className="anim-fade-up">
              <Messages key={peer?.id} me={me} start={peer} />
            </div>
          )}
          {page === 'Bell' && (
            <div className="anim-fade-up">
              <Bell join={join} />
            </div>
          )}
          {page === 'Wallet' && (
            <div className="anim-fade-up">
              <Wallet me={me} done={done} />
            </div>
          )}
          {page === 'Game' && (
            <div className="anim-fade-up">
              <Games />
            </div>
          )}
          {(page === 'Post' || page === 'Story') && (
            <div className="anim-fade-up">
              <Compose key={page} story={page === 'Story'} close={() => setPage('Home')} />
            </div>
          )}
        </main>

        {/* Bottom Sheet Backdrop + Action Drawer */}
        {plus && (
          <>
            <button
              aria-label="Close create menu"
              onClick={() => setPlus(false)}
              className="fixed inset-0 z-40 cursor-pointer bg-black/60 backdrop-blur-sm anim-fade-in"
            />
            <div className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-sm">
              <div className="ms-glass-strong space-y-2.5 p-4 anim-sheet-up">
                <div className="mx-auto mb-1 h-1 w-10 rounded-full bg-white/20" />
                <div className="flex items-center justify-between px-1 pb-1">
                  <h3 className="font-display text-base font-bold text-white">Create</h3>
                  <button
                    aria-label="Close"
                    onClick={() => setPlus(false)}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {[
                  { label: 'Create Room', desc: 'Start a live voice room', Icon: Mic },
                  { label: 'Story', desc: 'Share a 24h moment', Icon: Sparkles },
                  { label: 'Post', desc: 'Add a photo to your profile', Icon: Camera },
                ].map(({ label, desc, Icon }) => (
                  <button
                    key={label}
                    className="ms-card-interactive flex w-full cursor-pointer items-center gap-3.5 p-3.5 text-left"
                    onClick={() => {
                      setPlus(false)
                      if (label === 'Create Room') {
                        setPage('Home')
                        setTab('Rooms')
                      } else setPage(label)
                    }}
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#ffd452] to-[#f59e0b] text-[#1f0738] shadow-md">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-white">{label}</p>
                      <p className="text-xs text-slate-400">{desc}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Fixed Luxury Bottom Navigation Bar */}
        <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0e0820]/85 pb-safe backdrop-blur-xl">
          <div className="mx-auto grid h-16 max-w-2xl grid-cols-5 items-center px-2">
            {navItems.map(({ id, label, Icon }) => {
              const isPlus = id === '+'
              const active = id === page
              if (isPlus) {
                return (
                  <button
                    key={id}
                    aria-label="Create"
                    onClick={() => setPlus(!plus)}
                    className="mx-auto flex h-13 w-13 -translate-y-3 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-500 text-black shadow-[0_10px_28px_-4px_rgba(251,191,36,0.75)] ring-4 ring-[#0e0820] transition-all duration-150 hover:scale-105 active:scale-95"
                  >
                    <Plus className={`h-6 w-6 stroke-[2.5] transition-transform duration-200 ${plus ? 'rotate-45' : ''}`} />
                  </button>
                )
              }
              return (
                <button
                  key={id}
                  onClick={() => {
                    setPlus(false)
                    setPeer(undefined)
                    setPage(id)
                  }}
                  className={`flex min-h-[44px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl transition-all duration-150 active:scale-95 ${
                    active ? 'text-amber-300' : 'text-white/55 hover:text-white'
                  }`}
                >
                  <span
                    className={`flex h-7 w-11 items-center justify-center rounded-full transition-all duration-150 ${
                      active ? 'bg-amber-400/18 shadow-[0_0_16px_-4px_rgba(251,191,36,0.65)]' : ''
                    }`}
                  >
                    <Icon className="h-[19px] w-[19px]" />
                  </span>
                  <span className="text-[11px] font-semibold tracking-tight">{label}</span>
                </button>
              )
            })}
          </div>
        </nav>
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
        <button className="btn-sm" onClick={close}>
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
      <button className="btn" disabled={!file || busy} onClick={share}>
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
    <div className="ms-glass p-3">
      <div className="no-scrollbar flex gap-3 overflow-x-auto pb-0.5">
        {rows.map(s => (
          <button
            key={s.id}
            onClick={() => setOpen(s)}
            className="flex shrink-0 cursor-pointer flex-col items-center gap-1.5 transition-transform duration-150 active:scale-95"
          >
            <span className="rounded-full bg-gradient-to-tr from-[#e11d8a] via-[#ffc52e] to-[#7c3aed] p-[2px]">
              <img
                src={s.a?.avatar_url || '/logo.png'}
                alt=""
                className="h-14 w-14 rounded-full border-2 border-[#0e0520] object-cover"
              />
            </span>
            <span className="max-w-16 truncate text-[11px] font-medium text-slate-200">
              {s.a?.name || 'User'}
            </span>
          </button>
        ))}
      </div>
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
          <button className="btn-sm" onClick={() => setPeer(undefined)}>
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
            className="btn-gold-sm min-h-[46px] shrink-0 px-4"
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
    </div>
  )
}
