import React, { useEffect, useState } from 'react'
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

  return (
    <main className="mx-auto max-w-sm space-y-3 p-4 pb-24">
      <video
        src={url('theme')}
        muted
        loop
        autoPlay
        playsInline
        className="fixed inset-0 -z-10 h-full w-full object-cover opacity-30"
      />
      <Banner me={me} join={join} />
      <header className="flex justify-between">
        <button onClick={() => setPage('Profile')}>
          <img
            src={me.avatar_url || '/logo.png'}
            alt="My profile"
            className="h-10 w-10 rounded-full object-cover"
          />
        </button>
        <button
          aria-label="Notifications"
          onClick={() => {
            enablePush().catch(console.warn)
            setPage('Bell')
          }}
        >
          🔔
        </button>
      </header>
      <div hidden={page !== 'Home'} className="space-y-3">
        <Stories />
        <nav className="flex gap-3">
          {['Rooms', 'World Chat', 'Leaderboard'].map(t => (
            <button key={t} className={t === tab ? 'underline' : ''} onClick={() => setTab(t)}>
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
      {page === 'Profile' && <Profile me={me} id={me.id} done={done} />}
      {page === 'Message' && <Messages key={peer?.id} me={me} start={peer} />}
      {page === 'Bell' && <Bell join={join} />}
      {page === 'Wallet' && <Wallet me={me} done={done} />}
      {page === 'Game' && <Games />}
      {(page === 'Post' || page === 'Story') && (
        <Compose key={page} story={page === 'Story'} close={() => setPage('Home')} />
      )}
      {plus && (
        <div className="fixed inset-x-6 bottom-20 z-30 space-y-2 rounded-xl bg-[#3a1066] p-3">
          {['Create Room', 'Story', 'Post'].map(x => (
            <button
              key={x}
              className="btn"
              onClick={() => {
                setPlus(false)
                if (x === 'Create Room') {
                  setPage('Home')
                  setTab('Rooms')
                } else setPage(x)
              }}
            >
              {x}
            </button>
          ))}
        </div>
      )}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex justify-around bg-[#2a0a45] p-4">
        {['Home', '+', 'Message', 'Game', 'Wallet'].map(x => (
          <button
            key={x}
            className={x === page ? 'text-[#ffc52e]' : ''}
            onClick={() => {
              if (x === '+') return setPlus(!plus)
              setPlus(false)
              setPeer(undefined)
              setPage(x)
            }}
          >
            {x}
          </button>
        ))}
      </nav>
    </main>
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

  return (
    <div className="space-y-3">
      <input type="file" accept="image/*" onChange={e => setFile(e.target.files?.[0])} />
      <input
        className="field"
        placeholder="Caption"
        maxLength={300}
        value={caption}
        onChange={e => setCaption(e.target.value)}
      />
      <button className="btn" disabled={!file || busy} onClick={share}>
        {story ? 'Share story' : 'Share post'}
      </button>
      <p role="alert">{msg}</p>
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

  return (
    <div className="flex gap-3 overflow-x-auto">
      {rows.map(s => (
        <button key={s.id} onClick={() => setOpen(s)} className="text-xs">
          <img
            src={s.a?.avatar_url || '/logo.png'}
            alt=""
            className="h-12 w-12 rounded-full object-cover ring-2 ring-[#ff3da5]"
          />
          {s.a?.name || 'User'}
        </button>
      ))}
      {open && (
        <button className="fixed inset-0 z-50 bg-black" onClick={() => setOpen(undefined)}>
          <img src={open.image} alt="Story" className="mx-auto max-h-[85vh]" />
          <p>{open.caption}</p>
          <p>Tap to close</p>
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
      <div className="space-y-2">
        <button onClick={() => setPeer(undefined)}>Back</button> <b>{peer.name}</b>
        {rows
          .filter(m => other(m)?.id === peer.id)
          .map(m => (
            <p key={m.id} className={m.sender === me.id ? 'text-right' : ''}>
              {m.text}
            </p>
          ))}
        <input
          className="field"
          maxLength={500}
          value={text}
          placeholder="Message"
          onChange={e => setText(e.target.value)}
        />
        <button className="btn" disabled={!text.trim()} onClick={send}>
          Send
        </button>
        <p role="alert">{msg}</p>
      </div>
    )
  }

  const chats = [...new Map(rows.filter(m => other(m)?.id).map(m => [other(m).id, m])).values()]
    .reverse()
    .filter(m => follows.includes(other(m).id) === (tab === 'Primary'))

  return (
    <div className="space-y-2">
      {['Primary', 'General'].map(t => (
        <button
          key={t}
          className={`mr-4 ${t === tab ? 'underline' : ''}`}
          onClick={() => setTab(t)}
        >
          {t}
        </button>
      ))}
      {chats.length === 0 && <p>No messages yet</p>}
      {chats.map(m => (
        <button
          key={m.id}
          className="block w-full rounded-xl bg-white/10 p-3 text-left"
          onClick={() => setPeer(other(m))}
        >
          <b>{other(m).name}</b>
          <br />
          {m.text}
        </button>
      ))}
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
    <div className="space-y-2">
      <p role="status">{msg}</p>
      {rows.map(n => (
        <div key={n.id} className="rounded-xl bg-white/10 p-3">
          {n.text}
          <div className="flex gap-4">
            {n.room_id && (
              <button className="underline" onClick={() => join(n.room_id)}>
                {n.text?.includes('invited') ? 'Accept' : 'Join'}
              </button>
            )}
            {n.kind === 'request' && (
              <button
                className="underline"
                onClick={() => run(db.rpc('accept_follow', { p_from: n.actor }), 'Accepted')}
              >
                Accept
              </button>
            )}
            {(n.kind === 'request' || n.kind === 'follow') && (
              <button
                className="underline"
                onClick={() =>
                  run(db.from('follows').insert({ followee: n.actor }), 'Follow sent')
                }
              >
                Follow Back
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
