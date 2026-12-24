import React, { useEffect, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  FileText,
  Handshake,
  Headphones,
  LogOut,
  Megaphone,
  Moon,
  Palette,
  Paperclip,
  Send,
  ShieldCheck,
  Sun,
  Trash2,
  Trophy,
  Upload,
  UserCog,
  Users as UsersIcon,
} from 'lucide-react'
import { db } from './supabase'
import { BADGES } from './assets'
import { useTheme } from './theme'

const CATS = [...BADGES.map(b => b[1]), 'Top 1', 'Coin Sellers', 'vip_99', 'vip_399', 'vip_999', 'Partner requests']
const when = d => new Date(d).toLocaleString('en-IN')

export default function Panel({ me }) {
  const admin = me.role === 'admin'
  const tabs = ['Users', 'Support', 'Reports', 'Pay', ...(admin ? ['Staff', 'Log', 'Partners', 'Leaders', 'Theme'] : [])]
  const [tab, setTab] = useState('Users')
  const [msg, setMsg] = useState('')
  const [theme, toggleTheme] = useTheme()

  const rpc = async (name, args) => {
    const { data, error } = await db.rpc(name, args)
    setMsg(error ? error.message : data ? '' : 'Done')
    return data
  }
  const View = { Users, Support, Reports, Pay, Staff, Log, Partners, Leaders, Theme }[tab]

  return (
    <div className="ms-stage bg-white text-black dark:bg-black dark:text-white">
      <div className="relative z-10 flex min-h-dvh flex-col">
        <header className="sticky top-0 z-30 border-b border-[#dbdbdb] bg-white/95 backdrop-blur-md dark:border-[#262626] dark:bg-black/95">
          <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-3 px-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0095f6] text-white">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-[16px] font-semibold tracking-tight text-black dark:text-white">
                  {admin ? 'Admin Console' : 'Employee Console'}
                </h1>
                <p className="truncate text-xs text-[#737373] dark:text-[#a8a8a8]">
                  Masti Star · {me.name}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                aria-label="Toggle theme"
                title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                onClick={toggleTheme}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#dbdbdb] bg-[#fafafa] text-black transition-colors hover:bg-[#efefef] dark:border-[#262626] dark:bg-[#121212] dark:text-white dark:hover:bg-[#1e1e1e]"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <button className="btn-ghost shrink-0 min-h-[36px] px-3 py-1.5 text-xs" onClick={() => db.auth.signOut()}>
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-4xl flex-1 space-y-4 p-4 pb-12">
          <nav className="ms-tabs">
            {tabs.map(t => {
              const TabIcon = {
                Users: UsersIcon,
                Support: Headphones,
                Reports: AlertTriangle,
                Pay: Coins,
                Staff: UserCog,
                Log: FileText,
                Partners: Handshake,
                Leaders: Trophy,
                Theme: Palette,
              }[t]
              return (
                <button
                  key={t}
                  className={`ms-tab flex flex-none shrink-0 items-center justify-center gap-1.5 px-3.5 ${
                    t === tab ? 'ms-tab-active' : ''
                  }`}
                  onClick={() => {
                    setTab(t)
                    setMsg('')
                  }}
                >
                  {TabIcon && <TabIcon className="h-3.5 w-3.5" />}
                  {t}
                </button>
              )
            })}
          </nav>

          <p role="status" className={msg === 'Done' || msg === 'Uploaded' ? 'ms-status' : 'ms-alert'}>
            {msg}
          </p>

          <div key={tab} className="space-y-4 anim-fade-up">
            <View me={me} rpc={rpc} say={setMsg} />
          </div>
        </main>
      </div>
    </div>
  )
}

function People({ cat, rpc }) {
  const [rows, setRows] = useState([])
  const get = async () => setRows((await rpc('staff_users', { p_cat: cat })) || [])
  useEffect(() => {
    get()
  }, [cat])
  return (
    <div className="space-y-3">
      {rows.length === 0 && (
        <div className="ms-empty anim-fade-in">
          <div className="ms-empty-icon">
            <UsersIcon className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm font-semibold text-black dark:text-white">No users in {cat}</p>
            <p className="mt-0.5 text-xs text-[#737373] dark:text-[#a8a8a8]">
              Try selecting a different category above
            </p>
          </div>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {rows.map(r => (
          <div key={r.id} className="ms-glass flex flex-col justify-between gap-3 p-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-[15px] font-semibold text-black dark:text-white">{r.name}</p>
                <span className="rounded-md bg-[#efefef] px-2 py-0.5 font-mono text-xs font-medium text-[#737373] tabular-nums dark:bg-[#262626] dark:text-[#a8a8a8]">
                  Lv {r.level}
                </span>
              </div>
              <p className="font-mono text-xs text-[#737373] tabular-nums dark:text-[#a8a8a8]">
                UID {r.uid}
              </p>
              <p className="flex items-center gap-1.5 text-sm font-semibold text-amber-600 tabular-nums dark:text-amber-400">
                <Coins className="h-3.5 w-3.5" />
                {Number(r.coins).toLocaleString('en-IN')} coins
              </p>
              {r.approved_by && (
                <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">Approved by {r.approved_by}</p>
              )}
            </div>
            {cat === 'Partner requests' && (
              <button
                className="btn"
                onClick={async () => {
                  await rpc('approve_partner', { p_user: r.id })
                  get()
                }}
              >
                <CheckCircle2 className="h-4 w-4" />
                Approve partner
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

function Users({ rpc }) {
  const [cat, setCat] = useState('Bronze')
  return (
    <div className="space-y-4">
      <div className="ms-glass p-4">
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-[#737373] dark:text-[#a8a8a8]">Filter category</span>
          <select className="field" value={cat} onChange={e => setCat(e.target.value)}>
            {CATS.map(c => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      <People cat={cat} rpc={rpc} />
    </div>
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
    <div className="grid gap-4 lg:grid-cols-5">
      <div className="ms-glass space-y-2 p-4 lg:col-span-2">
        <h2 className="text-sm font-semibold text-black dark:text-white">Support Inbox</h2>
        {chats.length === 0 && (
          <div className="py-8 text-center">
            <div className="ms-empty-icon mx-auto mb-2 h-11 w-11">
              <Headphones className="h-5 w-5" />
            </div>
            <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">No support tickets yet</p>
          </div>
        )}
        {chats.map(c => (
          <button
            key={c.user_id}
            className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors ${
              who === c.user_id
                ? 'border-[#0095f6]/50 bg-[#0095f6]/10 text-black dark:text-white'
                : 'border-[#dbdbdb] bg-[#fafafa] text-black hover:bg-[#efefef] dark:border-[#262626] dark:bg-[#1a1a1a] dark:text-white dark:hover:bg-[#222222]'
            }`}
            onClick={() => setWho(c.user_id)}
          >
            <div className="min-w-0">
              <p className="truncate font-semibold">{c.owner?.name || 'User'}</p>
              <p className="font-mono text-[11px] text-[#737373] tabular-nums dark:text-[#a8a8a8]">
                UID {c.owner?.uid ?? '—'}
              </p>
            </div>
            {c.sender === c.user_id && (
              <span className="shrink-0 text-[11px] font-semibold text-[#0095f6]">Waiting</span>
            )}
          </button>
        ))}
      </div>

      <div className="ms-glass space-y-3 p-4 lg:col-span-3">
        {who ? (
          <>
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {rows
                .filter(r => r.user_id === who)
                .map(r => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-[#dbdbdb] bg-[#fafafa] px-3.5 py-2.5 text-sm text-black dark:border-[#262626] dark:bg-[#1a1a1a] dark:text-white"
                  >
                    <span className="font-semibold text-[#0095f6]">{r.name}:</span> {r.text}
                    {r.src && (
                      <img
                        src={r.src}
                        alt="Attachment"
                        className="mt-2 max-w-56 rounded-xl border border-[#dbdbdb] dark:border-[#262626]"
                      />
                    )}
                  </div>
                ))}
            </div>
            <input
              className="field"
              placeholder="Type your reply..."
              value={text}
              onChange={e => setText(e.target.value)}
            />
            <label className="ms-upload-zone">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#efefef] text-[#0095f6] dark:bg-[#262626]">
                <Paperclip className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1 truncate text-xs font-medium text-[#737373] dark:text-[#a8a8a8]">
                {file ? file.name : 'Attach image (optional)'}
              </span>
              <input
                key={rows.length}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={e => setFile(e.target.files?.[0])}
              />
            </label>
            <button className="btn" disabled={!text && !file} onClick={send}>
              <Send className="h-4 w-4" />
              Send reply
            </button>
          </>
        ) : (
          <div className="py-14 text-center">
            <div className="ms-empty-icon mx-auto mb-3">
              <Headphones className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-black dark:text-white">No ticket selected</p>
            <p className="mt-0.5 text-xs text-[#737373] dark:text-[#a8a8a8]">
              Select a conversation to reply
            </p>
          </div>
        )}
      </div>
    </div>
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
    <div className="space-y-3 border-t border-[#dbdbdb] pt-3 dark:border-[#262626]">
      <input type="date" className="field" value={date} onChange={e => setDate(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        <button
          className="btn-sm"
          disabled={!date}
          onClick={() => setPending({ label: `Ban UID ${uid} until ${date}`, until: `${date}T23:59:59+05:30` })}
        >
          Ban until date
        </button>
        <button
          className="btn-danger min-h-[36px] rounded-lg px-3 py-1.5 text-xs"
          onClick={() => setPending({ label: `Permanently ban UID ${uid}`, until: '9999-12-31' })}
        >
          Permanent ban
        </button>
        <button
          className="btn-gold-sm"
          onClick={() => setPending({ label: `Unban UID ${uid}`, until: null })}
        >
          Unban
        </button>
      </div>
      {pending && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-700 dark:text-rose-200">
          <span>{pending.label}?</span>
          <div className="flex gap-2">
            <button className="btn-danger min-h-[34px] px-3 py-1 text-xs" onClick={confirmBan}>
              Confirm
            </button>
            <button className="btn-sm" onClick={() => setPending(null)}>
              Cancel
            </button>
          </div>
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
    <div className="space-y-4">
      <div className="ms-glass space-y-3 p-4">
        <h2 className="text-[15px] font-semibold text-black dark:text-white">Account Moderation</h2>
        <input
          className="field font-mono tracking-wider tabular-nums"
          inputMode="numeric"
          placeholder="6-digit UID to ban or unban"
          value={uid}
          onChange={e => setUid(e.target.value)}
        />
        {uid.length === 6 && <BanControls uid={uid} rpc={rpc} />}
      </div>

      <div className="space-y-3">
        {rows.length === 0 && (
          <div className="ms-empty anim-fade-in">
            <div className="ms-empty-icon">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-black dark:text-white">No active reports</p>
              <p className="mt-0.5 text-xs text-[#737373] dark:text-[#a8a8a8]">
                Reported users and content appear here
              </p>
            </div>
          </div>
        )}
        {rows.map(r => (
          <div key={r.id} className="ms-glass space-y-2.5 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-black dark:text-white">
                {r.p?.name || 'User'}{' '}
                <span className="font-mono text-xs font-normal text-[#737373] tabular-nums dark:text-[#a8a8a8]">
                  · UID {r.p?.uid ?? '—'}
                </span>
              </p>
              <span className="text-[11px] text-[#737373] dark:text-[#a8a8a8]">{when(r.created_at)}</span>
            </div>
            <p className="rounded-xl border border-[#dbdbdb] bg-[#fafafa] px-3 py-2 text-sm text-black dark:border-[#262626] dark:bg-[#1a1a1a] dark:text-white">
              {r.reason}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {r.p?.uid && (
                <button className="btn-gold-sm" onClick={() => setUid(String(r.p.uid))}>
                  Select for action
                </button>
              )}
              <Content id={r.target} />
            </div>
          </div>
        ))}
      </div>
    </div>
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
    <div className="ms-glass mx-auto max-w-lg space-y-4 p-5">
      <div>
        <h2 className="text-[17px] font-semibold text-black dark:text-white">Send Gold Coins</h2>
        <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">
          {me.role === 'admin' ? 'Admin unlimited balance' : 'Paid from your own coin balance'}
        </p>
      </div>
      <input
        className="field font-mono tracking-wider tabular-nums"
        inputMode="numeric"
        placeholder="6-digit recipient UID"
        value={uid}
        onChange={e => setUid(e.target.value)}
      />
      {found && (
        <div className="flex items-center justify-between rounded-xl border border-[#0095f6]/35 bg-[#0095f6]/10 px-4 py-2.5 text-sm">
          <span className="font-semibold text-black dark:text-white">{found.name}</span>
          <span className="capitalize text-[#0095f6]">{found.role}</span>
        </div>
      )}
      <input
        className="field font-mono tabular-nums"
        inputMode="numeric"
        placeholder="Coin amount"
        value={amount}
        onChange={e => setAmount(e.target.value.replace(/\D/g, ''))}
      />
      {confirming ? (
        <div className="space-y-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-200">
          <p>
            Send <b>{Number(amount).toLocaleString('en-IN')}</b> coins to <b>{found?.name}</b> (UID{' '}
            {uid})?
          </p>
          <div className="flex gap-2">
            <button className="btn flex-1" disabled={busy} onClick={pay}>
              Confirm transfer
            </button>
            <button className="btn-ghost" onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button className="btn" disabled={busy || !found || !amount} onClick={() => setConfirming(true)}>
          <Coins className="h-4 w-4" />
          Send coins
        </button>
      )}
    </div>
  )
}

function Staff({ rpc }) {
  const [email, setEmail] = useState('')
  return (
    <div className="ms-glass mx-auto max-w-lg space-y-4 p-5">
      <div>
        <h2 className="text-[17px] font-semibold text-black dark:text-white">Manage Employees</h2>
        <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">
          Grant or revoke employee console access by email
        </p>
      </div>
      <input
        className="field"
        type="email"
        placeholder="Employee email address"
        value={email}
        onChange={e => setEmail(e.target.value)}
      />
      <div className="grid gap-2.5 sm:grid-cols-2">
        <button className="btn" onClick={() => rpc('set_employee', { p_email: email, p_on: true })}>
          Make employee
        </button>
        <button
          className="btn-danger"
          onClick={() => rpc('set_employee', { p_email: email, p_on: false })}
        >
          Remove access
        </button>
      </div>
    </div>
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
    <div className="space-y-4">
      <div className="ms-glass grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="text-xs font-medium text-[#737373] dark:text-[#a8a8a8]">From</span>
          <input type="date" aria-label="From" className="field" value={from} onChange={e => setFrom(e.target.value)} />
        </label>
        <label className="space-y-1">
          <span className="text-xs font-medium text-[#737373] dark:text-[#a8a8a8]">To</span>
          <input type="date" aria-label="To" className="field" value={to} onChange={e => setTo(e.target.value)} />
        </label>
      </div>
      <div className="ms-glass divide-y divide-[#dbdbdb] dark:divide-[#262626]">
        {rows.length === 0 && (
          <div className="flex flex-col items-center gap-2 p-10 text-center">
            <div className="ms-empty-icon">
              <FileText className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-black dark:text-white">No payouts found</p>
            <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">
              Try adjusting the date range above
            </p>
          </div>
        )}
        {rows.map((r, i) => (
          <div key={i} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
            <span className="text-[#737373] dark:text-[#a8a8a8]">
              <b className="text-black dark:text-white">{r.staff}</b> sent{' '}
              <b className="font-mono text-amber-600 tabular-nums dark:text-amber-400">
                {Number(r.amount).toLocaleString('en-IN')}
              </b>{' '}
              to UID <span className="font-mono text-black tabular-nums dark:text-white">{r.target_uid}</span>
            </span>
            <span className="text-xs text-[#737373] dark:text-[#a8a8a8]">{when(r.at)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function Leaders({ rpc }) {
  const [v, set] = useState({})
  const month = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 7)
  return (
    <div className="ms-glass mx-auto max-w-lg space-y-4 p-5">
      <h2 className="text-[17px] font-semibold text-black dark:text-white">Monthly Leaders</h2>
      <div className="flex gap-2">
        <input
          className="field"
          placeholder="Month label"
          onChange={e => set({ ...v, label: e.target.value })}
        />
        <button
          className="btn-gold-sm min-h-[46px] shrink-0 px-4"
          onClick={() => rpc('set_setting', { p_key: `label:${month}`, p_value: v.label || '' })}
        >
          Save
        </button>
      </div>
      <div className="space-y-2.5 border-t border-[#dbdbdb] pt-3 dark:border-[#262626]">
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
              className="btn-sm min-h-[46px] shrink-0 px-4"
              onClick={() => rpc('set_leader', { p_cat: c, p_uid: v[c] ? +v[c] : null })}
            >
              Save
            </button>
          </div>
        ))}
      </div>
    </div>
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
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="ms-glass space-y-3 p-5">
        <div className="flex items-center gap-2">
          <Megaphone className="h-5 w-5 text-[#0095f6]" />
          <h2 className="text-[15px] font-semibold text-black dark:text-white">Broadcast Announcement</h2>
        </div>
        <input
          className="field"
          placeholder="Message to all users..."
          value={announcement}
          onChange={e => setAnnouncement(e.target.value)}
        />
        <button
          className="btn"
          disabled={!announcement.trim()}
          onClick={async () => {
            await rpc('announce', { p_text: announcement.trim() })
            setAnnouncement('')
          }}
        >
          Send announcement
        </button>
      </div>

      <div className="ms-glass space-y-3 p-5">
        <div className="flex items-center gap-2">
          <Upload className="h-5 w-5 text-[#0095f6]" />
          <h2 className="text-[15px] font-semibold text-black dark:text-white">App Theme Videos</h2>
        </div>
        <div className="space-y-2">
          {files.map(f => (
            <button
              key={f.name}
              className="btn-ghost w-full justify-between"
              onClick={() => rpc('set_setting', { p_key: 'theme', p_value: `themes/${f.name}` })}
            >
              <span className="truncate">{f.name}</span>
              <span className="text-xs font-semibold text-[#0095f6]">Apply</span>
            </button>
          ))}
        </div>
        <label className="ms-upload-zone">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0095f6]/12 text-[#0095f6]">
            <Upload className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-black dark:text-white">Upload new .mp4 theme</p>
            <p className="text-[11px] text-[#737373] dark:text-[#a8a8a8]">
              Applied globally when Theme FX is enabled
            </p>
          </div>
          <input
            type="file"
            accept="video/mp4"
            className="sr-only"
            onChange={e => e.target.files?.[0] && upload(e.target.files[0])}
          />
        </label>
      </div>
    </div>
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
  if (!rows) {
    return (
      <button className="btn-sm" onClick={get}>
        Review content
      </button>
    )
  }
  return (
    <div className="mt-2 w-full space-y-2 border-t border-[#dbdbdb] pt-3 dark:border-[#262626]">
      {rows.length === 0 && (
        <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">No content</p>
      )}
      {rows.map(r => (
        <div
          key={r.t + r.id}
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#dbdbdb] bg-[#fafafa] px-3 py-2 text-xs text-black dark:border-[#262626] dark:bg-[#1a1a1a] dark:text-white"
        >
          <div className="min-w-0 flex-1 space-y-1">
            {r.image && (
              <img
                src={r.image}
                alt=""
                className="max-w-32 rounded-lg border border-[#dbdbdb] dark:border-[#262626]"
              />
            )}
            <p className="break-words">
              <span className="font-mono font-semibold text-[#0095f6]">{r.t}:</span> {r.text}
            </p>
          </div>
          <button
            className="btn-danger min-h-[32px] shrink-0 px-2.5 py-1 text-xs"
            onClick={async () => {
              await db.from(r.t).delete().eq('id', r.id)
              get()
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      ))}
    </div>
  )
}
