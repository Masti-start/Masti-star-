import React, { useEffect, useState } from 'react'
import { db } from './supabase'
import { BADGES } from './assets'

const CATS = [...BADGES.map(b => b[1]), 'Top 1', 'Coin Sellers', 'vip_99', 'vip_399', 'vip_999', 'Partner requests']
const when = d => new Date(d).toLocaleString('en-IN')

export default function Panel({ me }) {
  const admin = me.role === 'admin'
  const tabs = ['Users', 'Support', 'Reports', 'Pay', ...(admin ? ['Staff', 'Log', 'Partners', 'Leaders', 'Theme'] : [])]
  const [tab, setTab] = useState('Users')
  const [msg, setMsg] = useState('')
  const rpc = async (name, args) => {
    const { data, error } = await db.rpc(name, args)
    setMsg(error ? error.message : data ? '' : 'Done')
    return data
  }
  const View = { Users, Support, Reports, Pay, Staff, Log, Partners, Leaders, Theme }[tab]
  return (
    <main className="mx-auto max-w-lg space-y-3 p-4">
      <h1 className="text-xl font-bold">{admin ? 'Admin panel' : 'Employee panel'}</h1>
      <nav className="flex flex-wrap gap-2">
        {tabs.map(t => (
          <button
            key={t}
            className={`rounded-lg px-3 py-1 ${t === tab ? 'bg-white/25' : ''}`}
            onClick={() => {
              setTab(t)
              setMsg('')
            }}
          >
            {t}
          </button>
        ))}
      </nav>
      <p role="status">{msg}</p>
      <View me={me} rpc={rpc} say={setMsg} />
      <button className="btn" onClick={() => db.auth.signOut()}>
        Sign out
      </button>
    </main>
  )
}

function People({ cat, rpc }) {
  const [rows, setRows] = useState([])
  const get = async () => setRows((await rpc('staff_users', { p_cat: cat })) || [])
  useEffect(() => {
    get()
  }, [cat])
  return (
    <>
      {rows.length === 0 && <p>No users here</p>}
      {rows.map(r => (
        <div key={r.id} className="rounded-xl bg-white/10 p-3">
          {r.name}, UID {r.uid}, Lv {r.level}
          <br />
          {Number(r.coins).toLocaleString('en-IN')} coins
          {r.approved_by && `, approved by ${r.approved_by}`}
          {cat === 'Partner requests' && (
            <button
              className="btn mt-2"
              onClick={async () => {
                await rpc('approve_partner', { p_user: r.id })
                get()
              }}
            >
              Approve
            </button>
          )}
        </div>
      ))}
    </>
  )
}

function Users({ rpc }) {
  const [cat, setCat] = useState('Bronze')
  return (
    <>
      <select className="field" value={cat} onChange={e => setCat(e.target.value)}>
        {CATS.map(c => (
          <option key={c}>{c}</option>
        ))}
      </select>
      <People cat={cat} rpc={rpc} />
    </>
  )
}

const Partners = ({ rpc }) => <People cat="Coin Sellers" rpc={rpc} />

function Support({ me, say }) {
  const [rows, setRows] = useState([])
  const [who, setWho] = useState()
  const [text, setText] = useState('')
  const [file, setFile] = useState()

  const get = async () => {
    const { data } = await db
      .from('support_messages')
      .select('*, owner:profiles!support_messages_user_id_fkey(uid,name)')
      .order('id', { ascending: false })
      .limit(200)
    setRows(
      await Promise.all(
        (data || []).reverse().map(async r =>
          r.image
            ? {
                ...r,
                src: (await db.storage.from('support').createSignedUrl(r.image, 3600)).data
                  ?.signedUrl,
              }
            : r
        )
      )
    )
  }

  useEffect(() => {
    get()
    const ch = db
      .channel('inbox')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'support_messages' }, get)
      .subscribe()
    return () => {
      db.removeChannel(ch)
    }
  }, [])

  const send = async () => {
    let image = null
    if (file) {
      image = `${who}/${Date.now()}`
      const { error } = await db.storage.from('support').upload(image, file)
      if (error) return say(error.message)
    }
    const { error } = await db
      .from('support_messages')
      .insert({ user_id: who, name: me.name, text, image })
    if (error) return say(error.message)
    setText('')
    setFile(undefined)
    get()
  }

  const chats = [...new Map(rows.map(r => [r.user_id, r])).values()]

  return (
    <>
      {chats.map(c => (
        <button
          key={c.user_id}
          className={`block w-full rounded-xl p-2 text-left ${who === c.user_id ? 'bg-white/25' : 'bg-white/10'}`}
          onClick={() => setWho(c.user_id)}
        >
          {c.owner?.name || 'User'} (UID {c.owner?.uid ?? '—'})
          {c.sender === c.user_id && ', waiting for reply'}
        </button>
      ))}
      {who && (
        <>
          {rows
            .filter(r => r.user_id === who)
            .map(r => (
              <div key={r.id}>
                <b>{r.name}:</b> {r.text}
                {r.src && <img src={r.src} alt="Attachment" className="max-w-48" />}
              </div>
            ))}
          <input
            className="field"
            placeholder="Reply"
            value={text}
            onChange={e => setText(e.target.value)}
          />
          <input
            key={rows.length}
            type="file"
            accept="image/*"
            onChange={e => setFile(e.target.files?.[0])}
          />
          <button className="btn" disabled={!text && !file} onClick={send}>
            Send reply
          </button>
        </>
      )}
    </>
  )
}

function BanControls({ uid, rpc }) {
  const [date, setDate] = useState('')
  const [pending, setPending] = useState(null)

  const confirmBan = async () => {
    if (!pending) return
    await rpc('staff_ban', { p_uid: +uid, p_until: pending.until })
    setPending(null)
  }

  return (
    <div className="space-y-2">
      <input type="date" className="field" value={date} onChange={e => setDate(e.target.value)} />
      <div className="flex flex-wrap gap-4">
        <button
          className="underline"
          disabled={!date}
          onClick={() => setPending({ label: `Ban UID ${uid} until ${date}`, until: `${date}T23:59:59+05:30` })}
        >
          Ban until date
        </button>
        <button
          className="underline"
          onClick={() => setPending({ label: `Permanently ban UID ${uid}`, until: '9999-12-31' })}
        >
          Permanent ban
        </button>
        <button
          className="underline"
          onClick={() => setPending({ label: `Unban UID ${uid}`, until: null })}
        >
          Unban
        </button>
      </div>
      {pending && (
        <div className="flex items-center gap-3 rounded-xl bg-white/10 p-2 text-sm">
          <span>{pending.label}?</span>
          <button className="underline" onClick={confirmBan}>
            Confirm
          </button>
          <button onClick={() => setPending(null)}>Cancel</button>
        </div>
      )}
    </div>
  )
}

function Reports({ rpc }) {
  const [rows, setRows] = useState([])
  const [uid, setUid] = useState('')
  useEffect(() => {
    db.from('reports')
      .select('*, p:profiles!reports_target_fkey(uid,name)')
      .order('id', { ascending: false })
      .limit(100)
      .then(({ data }) => setRows(data || []))
  }, [])
  return (
    <>
      <input
        className="field"
        inputMode="numeric"
        placeholder="UID to ban or unban"
        value={uid}
        onChange={e => setUid(e.target.value)}
      />
      {uid.length === 6 && <BanControls uid={uid} rpc={rpc} />}
      {rows.map(r => (
        <div key={r.id} className="rounded-xl bg-white/10 p-3">
          {r.p?.name || 'User'} (UID {r.p?.uid ?? '—'}), {when(r.created_at)}
          <p>{r.reason}</p>
          {r.p?.uid && (
            <button className="underline" onClick={() => setUid(String(r.p.uid))}>
              Select for action
            </button>
          )}
          <Content id={r.target} />
        </div>
      ))}
    </>
  )
}

function Pay({ me, rpc }) {
  const [uid, setUid] = useState('')
  const [amount, setAmount] = useState('')
  const [found, setFound] = useState()
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    setFound(undefined)
    setConfirming(false)
    if (uid.length === 6) {
      db.from('profiles')
        .select('name,role')
        .eq('uid', uid)
        .maybeSingle()
        .then(({ data }) => setFound(data))
    }
  }, [uid])

  const pay = async () => {
    setBusy(true)
    await rpc('staff_pay', { p_uid: +uid, p_amount: +amount })
    setBusy(false)
    setConfirming(false)
    setAmount('')
  }

  return (
    <>
      <p>{me.role === 'admin' ? 'Unlimited balance' : 'Paid from your own coin balance'}</p>
      <input
        className="field"
        inputMode="numeric"
        placeholder="6-digit UID"
        value={uid}
        onChange={e => setUid(e.target.value)}
      />
      {found && (
        <p>
          {found.name}, {found.role}
        </p>
      )}
      <input
        className="field"
        inputMode="numeric"
        placeholder="Coins"
        value={amount}
        onChange={e => setAmount(e.target.value.replace(/\D/g, ''))}
      />
      {confirming ? (
        <div className="flex items-center gap-3 rounded-xl bg-white/10 p-3 text-sm">
          <span>
            Send {Number(amount).toLocaleString('en-IN')} coins to {found?.name} ({uid})?
          </span>
          <button className="underline" disabled={busy} onClick={pay}>
            Confirm
          </button>
          <button onClick={() => setConfirming(false)}>Cancel</button>
        </div>
      ) : (
        <button className="btn" disabled={busy || !found || !amount} onClick={() => setConfirming(true)}>
          Send coins
        </button>
      )}
    </>
  )
}

function Staff({ rpc }) {
  const [email, setEmail] = useState('')
  return (
    <>
      <input
        className="field"
        type="email"
        placeholder="Employee email"
        value={email}
        onChange={e => setEmail(e.target.value)}
      />
      <button className="btn" onClick={() => rpc('set_employee', { p_email: email, p_on: true })}>
        Make employee
      </button>
      <button className="btn" onClick={() => rpc('set_employee', { p_email: email, p_on: false })}>
        Remove employee access
      </button>
    </>
  )
}

function Log({ rpc }) {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [rows, setRows] = useState([])
  useEffect(() => {
    rpc('pay_log', { p_from: from || null, p_to: to || null }).then(d => setRows(d || []))
  }, [from, to])
  return (
    <>
      <div className="flex gap-2">
        <input type="date" aria-label="From" className="field" value={from} onChange={e => setFrom(e.target.value)} />
        <input type="date" aria-label="To" className="field" value={to} onChange={e => setTo(e.target.value)} />
      </div>
      {rows.map((r, i) => (
        <p key={i}>
          {when(r.at)}: {r.staff} sent {Number(r.amount).toLocaleString('en-IN')} to UID {r.target_uid}
        </p>
      ))}
    </>
  )
}

function Leaders({ rpc }) {
  const [v, set] = useState({})
  const month = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 7)
  return (
    <>
      <input
        className="field"
        placeholder="Month label"
        onChange={e => set({ ...v, label: e.target.value })}
      />
      <button
        className="btn"
        onClick={() => rpc('set_setting', { p_key: `label:${month}`, p_value: v.label || '' })}
      >
        Save label
      </button>
      {[
        ['gifter', 'Top Gifter'],
        ['seller', 'Top Coin Seller'],
        ['vip', 'Top VIP Player'],
      ].map(([c, l]) => (
        <div key={c} className="flex gap-2">
          <input
            className="field"
            placeholder={`${l} UID (empty clears)`}
            onChange={e => set({ ...v, [c]: e.target.value })}
          />
          <button
            className="underline"
            onClick={() => rpc('set_leader', { p_cat: c, p_uid: v[c] ? +v[c] : null })}
          >
            Save
          </button>
        </div>
      ))}
    </>
  )
}

function Theme({ rpc, say }) {
  const [files, setFiles] = useState([])
  const [announcement, setAnnouncement] = useState('')
  const get = async () => {
    const { data, error } = await db.storage.from('app-assets').list('themes')
    if (error) say(error.message)
    setFiles(data?.filter(f => f.name.endsWith('.mp4')) || [])
  }
  useEffect(() => {
    get()
  }, [])
  const upload = async f => {
    const { error } = await db.storage.from('app-assets').upload(`themes/${f.name}`, f, { upsert: true })
    say(error ? error.message : 'Uploaded')
    get()
  }
  return (
    <>
      <div className="flex gap-2">
        <input
          className="field"
          placeholder="Announcement to all users"
          value={announcement}
          onChange={e => setAnnouncement(e.target.value)}
        />
        <button
          className="rounded-xl bg-[#ffc52e] px-4 font-semibold text-[#2a0a45] disabled:opacity-50"
          disabled={!announcement.trim()}
          onClick={async () => {
            await rpc('announce', { p_text: announcement.trim() })
            setAnnouncement('')
          }}
        >
          Send
        </button>
      </div>
      {files.map(f => (
        <button
          key={f.name}
          className="btn"
          onClick={() => rpc('set_setting', { p_key: 'theme', p_value: `themes/${f.name}` })}
        >
          Use {f.name}
        </button>
      ))}
      <label className="block">
        Upload a new .mp4
        <input
          type="file"
          accept="video/mp4"
          className="field"
          onChange={e => e.target.files?.[0] && upload(e.target.files[0])}
        />
      </label>
    </>
  )
}

function Content({ id }) {
  const [rows, setRows] = useState()
  const get = async () =>
    setRows(
      (
        await Promise.all(
          [
            ['posts', 'caption'],
            ['comments', 'text'],
            ['world_chat', 'text'],
            ['room_messages', 'text'],
          ].map(async ([t, c]) =>
            (
              (
                await db
                  .from(t)
                  .select('*')
                  .eq('user_id', id)
                  .order('id', { ascending: false })
                  .limit(10)
              ).data || []
            ).map(r => ({ t, id: r.id, text: r[c], image: r.image }))
          )
        )
      ).flat()
    )
  if (!rows)
    return (
      <button className="ml-3 underline" onClick={get}>
        Review content
      </button>
    )
  return (
    <>
      {rows.length === 0 && <p>No content</p>}
      {rows.map(r => (
        <div key={r.t + r.id}>
          {r.image && <img src={r.image} alt="" className="max-w-32" />}
          {r.t}: {r.text}{' '}
          <button
            className="underline"
            onClick={async () => {
              await db.from(r.t).delete().eq('id', r.id)
              get()
            }}
          >
            Delete
          </button>
        </div>
      ))}
    </>
  )
}
