import React, { useEffect, useState } from 'react'
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Coins,
  FileText,
  Handshake,
  Hash,
  Headphones,
  LogOut,
  Megaphone,
  Palette,
  Paperclip,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Trophy,
  Upload,
  UserCog,
  Users as UsersIcon,
} from 'lucide-react'
import { db } from './supabase'
import { BADGES } from './assets'
import { GAME_ASSETS } from './gameAssets'

const CATS = [...BADGES.map(b => b[1]), 'Top 1', 'Coin Sellers', 'vip_99', 'vip_399', 'vip_999', 'Partner requests']
const when = d => new Date(d).toLocaleString('en-IN')

export default function Panel({ me }) {
  const admin = me.role === 'admin'
  const tabs = ['Users', 'Support', 'Reports', 'Pay', ...(admin ? ['UIDs', 'Staff', 'Log', 'Partners', 'Leaders', 'Theme'] : [])]
  const [tab, setTab] = useState('Users')
  const [msg, setMsg] = useState('')

  const rpc = async (name, args) => {
    const { data, error } = await db.rpc(name, args)
    setMsg(error ? error.message : data ? '' : 'Done')
    return data
  }
  const View = { Users, Support, Reports, Pay, UIDs: CustomUids, Staff, Log, Partners, Leaders, Theme }[tab]

  return (
    <div className="ms-stage">
      <div className="pointer-events-none fixed inset-x-0 top-0 z-0 h-56 overflow-hidden">
        <img src={GAME_ASSETS.pastelCloudBg} alt="" className="h-full w-full object-cover object-top" />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[#faf7ff]" />
      </div>

      <div className="relative z-10 flex min-h-dvh flex-col">
        <header className="sticky top-0 z-30 border-b border-white/70 bg-white/80 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-3 px-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#f472b6] to-[#ec4899] text-white shadow">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate font-display text-base font-bold text-[#2b1f3d]">
                  {admin ? 'Admin Console' : 'Employee Console'}
                </h1>
                <p className="truncate text-xs text-[#6e6082]">
                  Masti Star · {me.name}
                </p>
              </div>
            </div>
            <button className="btn-ghost min-h-[36px] shrink-0 px-3.5 py-1.5 text-xs" onClick={() => db.auth.signOut()}>
              <LogOut className="h-4 w-4 text-[#ec4899]" />
              Logout
            </button>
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
                UIDs: Hash,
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

          <p
            role="status"
            className={
              /^(Done|Uploaded|Sent!|Deducted!|UID updated)/.test(msg)
                ? 'ms-status'
                : 'ms-alert'
            }
          >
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
            <p className="font-display text-sm font-bold text-[#2b1f3d]">No users in {cat}</p>
            <p className="mt-0.5 text-xs text-[#6e6082]">Try selecting a different category above</p>
          </div>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {rows.map(r => (
          <div key={r.id} className="ms-glass flex flex-col justify-between gap-3 p-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate font-display text-base font-bold text-[#2b1f3d]">{r.name}</p>
                <span className="rounded-full bg-[#f4ecfc] px-2.5 py-0.5 font-mono text-xs font-bold text-[#6e6082] tabular-nums">
                  Lv {r.level}
                </span>
              </div>
              <p className="font-mono text-xs text-[#8c7ba3] tabular-nums">UID {r.uid}</p>
              <p className="flex items-center gap-1.5 text-sm font-bold text-amber-600 tabular-nums">
                <Coins className="h-3.5 w-3.5" />
                {Number(r.coins).toLocaleString('en-IN')} coins
              </p>
              {r.approved_by && (
                <p className="text-xs text-[#6e6082]">Approved by {r.approved_by}</p>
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
          <span className="text-xs font-bold text-[#6e6082]">Filter category</span>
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
        <h2 className="font-display text-sm font-bold text-[#2b1f3d]">Support Inbox</h2>
        {chats.length === 0 && (
          <div className="py-8 text-center">
            <div className="ms-empty-icon mx-auto mb-2 h-11 w-11">
              <Headphones className="h-5 w-5" />
            </div>
            <p className="text-xs text-[#6e6082]">No support tickets yet</p>
          </div>
        )}
        {chats.map(c => (
          <button
            key={c.user_id}
            className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-left text-sm transition-colors ${
              who === c.user_id
                ? 'border-[#f472b6] bg-[#fdf2f8] text-[#2b1f3d]'
                : 'border-[#efe5fa] bg-white text-[#2b1f3d] hover:bg-[#faf5ff]'
            }`}
            onClick={() => setWho(c.user_id)}
          >
            <div className="min-w-0">
              <p className="truncate font-bold">{c.owner?.name || 'User'}</p>
              <p className="font-mono text-[11px] text-[#8c7ba3] tabular-nums">
                UID {c.owner?.uid ?? '—'}
              </p>
            </div>
            {c.sender === c.user_id && (
              <span className="shrink-0 text-[11px] font-bold text-[#ec4899]">Waiting</span>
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
                    className="rounded-2xl border border-[#efe5fa] bg-[#faf5ff] px-3.5 py-2.5 text-sm text-[#2b1f3d]"
                  >
                    <span className="font-bold text-[#db2777]">{r.name}:</span> {r.text}
                    {r.src && (
                      <img
                        src={r.src}
                        alt="Attachment"
                        className="mt-2 max-w-56 rounded-xl border border-[#e6d8f7]"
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
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#fce7f3] text-[#db2777]">
                <Paperclip className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1 truncate text-xs font-semibold text-[#6e6082]">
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
            <p className="font-display text-sm font-bold text-[#2b1f3d]">No ticket selected</p>
            <p className="mt-0.5 text-xs text-[#6e6082]">Select a conversation to reply</p>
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
    await rpc('staff_ban', { p_uid: String(uid).trim(), p_until: pending.until })
    setPending(null)
  }

  return (
    <div className="space-y-3 border-t border-[#efe5fa] pt-3">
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
          className="btn-danger min-h-[36px] rounded-full px-3 py-1.5 text-xs"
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
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-700">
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
        <h2 className="font-display text-base font-bold text-[#2b1f3d]">Account Moderation</h2>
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
              <p className="font-display text-sm font-bold text-[#2b1f3d]">No active reports</p>
              <p className="mt-0.5 text-xs text-[#6e6082]">Reported users and content appear here</p>
            </div>
          </div>
        )}
        {rows.map(r => (
          <div key={r.id} className="ms-glass space-y-2.5 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-[#2b1f3d]">
                {r.p?.name || 'User'}{' '}
                <span className="font-mono text-xs font-normal text-[#8c7ba3] tabular-nums">
                  · UID {r.p?.uid ?? '—'}
                </span>
              </p>
              <span className="text-[11px] text-[#8c7ba3]">{when(r.created_at)}</span>
            </div>
            <p className="rounded-2xl border border-[#efe5fa] bg-[#faf5ff] px-3 py-2 text-sm text-[#2b1f3d]">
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

function Pay({ me, rpc, say }) {
  const isAdmin = me.role === 'admin'
  const [mode, setMode] = useState('send')
  const [uid, setUid] = useState('')
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [found, setFound] = useState()
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const loadUser = async rawUid => {
    const cleanUid = String(rawUid || '').trim()
    if (!cleanUid) {
      setFound(undefined)
      return
    }
    if (isAdmin) {
      const { data, error } = await db.rpc('admin_user_balance', { p_uid: cleanUid }).maybeSingle()
      if (!error) {
        setFound(data ? { ...data, coins: Number(data.coins) } : null)
        return
      }
    }
    const { data } = await db.from('profiles').select('uid,name,role').ilike('uid', cleanUid).maybeSingle()
    setFound(data || null)
  }

  useEffect(() => {
    setFound(undefined)
    setConfirming(false)
    const clean = uid.trim()
    if (!clean) return
    const timer = window.setTimeout(() => {
      loadUser(clean)
    }, 280)
    return () => window.clearTimeout(timer)
  }, [uid, isAdmin])

  const numAmount = Number(amount || 0)
  const hasBalance = found?.coins !== undefined && found?.coins !== null && Number.isFinite(Number(found.coins))
  const curCoins = hasBalance ? Number(found.coins) : 0
  const overBalance = mode === 'deduct' && hasBalance && numAmount > curCoins

  const submit = async () => {
    const clean = (found?.uid ? String(found.uid) : uid).trim()
    setBusy(true)
    if (mode === 'deduct') {
      const { data, error } = await db.rpc('admin_deduct', {
        p_uid: clean,
        p_amount: numAmount,
        p_reason: reason.trim() || 'admin deduct',
      })
      if (error) {
        say(error.message)
      } else {
        const nextCoins = Number(data)
        say(
          Number.isFinite(nextCoins)
            ? `Deducted! New balance: ${nextCoins.toLocaleString('en-IN')} coins`
            : 'Done'
        )
        setFound(prev => (prev && Number.isFinite(nextCoins) ? { ...prev, coins: nextCoins } : prev))
        setReason('')
        setAmount('')
      }
    } else {
      const { data, error } = await db.rpc('staff_pay', { p_uid: clean, p_amount: numAmount })
      if (error) {
        say(error.message)
      } else {
        const nextCoins = data !== null && data !== undefined ? Number(data) : NaN
        say(
          Number.isFinite(nextCoins)
            ? `Sent! Recipient balance: ${nextCoins.toLocaleString('en-IN')} coins`
            : 'Done'
        )
        setAmount('')
        if (Number.isFinite(nextCoins)) {
          setFound(prev => (prev ? { ...prev, coins: nextCoins } : prev))
        } else if (isAdmin) {
          await loadUser(clean)
        }
      }
    }
    setBusy(false)
    setConfirming(false)
  }

  const pickFraction = pct => {
    if (!hasBalance || found.coins <= 0) return
    setAmount(String(pct === 1 ? found.coins : Math.floor(found.coins * pct)))
  }

  return (
    <div className="ms-glass mx-auto max-w-lg space-y-4 p-5">
      <div className="space-y-1">
        <h2 className="font-display text-lg font-bold text-[#2b1f3d]">
          {mode === 'deduct' ? 'Deduct Gold Coins' : 'Send Gold Coins'}
        </h2>
        <p className="text-xs text-[#6e6082]">
          {mode === 'deduct'
            ? 'Take back coins from any user wallet (logged in history)'
            : isAdmin
              ? 'Admin unlimited balance'
              : 'Paid from your own coin balance'}
        </p>
      </div>

      {isAdmin && (
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#f5ecff] p-1">
          <button
            type="button"
            className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
              mode === 'send'
                ? 'bg-white text-[#2b1f3d] shadow-sm'
                : 'text-[#6e6082] hover:text-[#2b1f3d]'
            }`}
            onClick={() => {
              setMode('send')
              setConfirming(false)
            }}
          >
            <ArrowUp className="h-3.5 w-3.5 text-emerald-600" />
            Send Coins
          </button>
          <button
            type="button"
            className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
              mode === 'deduct'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'text-[#6e6082] hover:text-[#2b1f3d]'
            }`}
            onClick={() => {
              setMode('deduct')
              setConfirming(false)
            }}
          >
            <ArrowDown className="h-3.5 w-3.5" />
            Deduct Coins
          </button>
        </div>
      )}

      <input
        className="field font-mono tracking-wider"
        maxLength={24}
        placeholder="User UID (number or custom text)"
        value={uid}
        onChange={e => setUid(e.target.value)}
      />

      {found && (
        <div className="space-y-1.5 rounded-2xl border border-[#f9a8d4] bg-[#fdf2f8] px-4 py-3 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-[#2b1f3d]">{found.name}</span>
            <span className="capitalize font-semibold text-[#db2777]">{found.role}</span>
          </div>
          {found.uid && (
            <p className="font-mono text-xs text-[#6e6082]">UID: {found.uid}</p>
          )}
          {hasBalance && (
            <div className="flex items-center justify-between text-xs text-[#6e6082]">
              <span>Current Balance</span>
              <span className="font-mono font-bold text-amber-700 tabular-nums">
                {Number(found.coins).toLocaleString('en-IN')} coins
              </span>
            </div>
          )}
        </div>
      )}
      {found === null && uid.trim().length > 0 && (
        <p className="text-xs font-semibold text-rose-600">No user found with UID {uid.trim()}</p>
      )}

      <input
        className="field font-mono tabular-nums"
        inputMode="numeric"
        placeholder={mode === 'deduct' ? 'Amount to deduct' : 'Coin amount'}
        value={amount}
        onChange={e => setAmount(e.target.value.replace(/\D/g, ''))}
      />

      {mode === 'deduct' && hasBalance && found.coins > 0 && (
        <div className="flex flex-wrap gap-2">
          {[
            [0.25, '25%'],
            [0.5, '50%'],
            [1, 'All'],
          ].map(([pct, label]) => (
            <button
              key={label}
              type="button"
              className="btn-ghost min-h-[32px] px-3 py-1 text-xs"
              onClick={() => pickFraction(pct)}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {mode === 'deduct' && (
        <input
          className="field"
          maxLength={80}
          placeholder="Reason (optional, e.g. Refund / Mistake payout)"
          value={reason}
          onChange={e => setReason(e.target.value)}
        />
      )}

      {overBalance && (
        <p className="text-xs font-semibold text-rose-600">
          Amount exceeds user&apos;s balance ({Number(found.coins).toLocaleString('en-IN')} coins).
        </p>
      )}

      {confirming ? (
        <div
          className={`space-y-3 rounded-2xl border p-4 text-sm ${
            mode === 'deduct'
              ? 'border-rose-300 bg-rose-50 text-rose-900'
              : 'border-amber-300 bg-amber-50 text-amber-900'
          }`}
        >
          <p>
            {mode === 'deduct' ? (
              <>
                Deduct <b>{numAmount.toLocaleString('en-IN')}</b> coins from{' '}
                <b>{found?.name}</b> (UID {uid})?
              </>
            ) : (
              <>
                Send <b>{numAmount.toLocaleString('en-IN')}</b> coins to <b>{found?.name}</b> (UID{' '}
                {uid})?
              </>
            )}
          </p>
          {hasBalance && (
            <p className="font-mono text-xs tabular-nums opacity-85">
              {Number(found.coins).toLocaleString('en-IN')} →{' '}
              {(mode === 'deduct'
                ? found.coins - numAmount
                : found.coins + numAmount
              ).toLocaleString('en-IN')}{' '}
              coins
            </p>
          )}
          <div className="flex gap-2">
            <button
              className={`${mode === 'deduct' ? 'btn-danger' : 'btn'} flex-1`}
              disabled={busy}
              onClick={submit}
            >
              {mode === 'deduct' ? 'Confirm deduct' : 'Confirm transfer'}
            </button>
            <button className="btn-ghost" onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          className={mode === 'deduct' ? 'btn-danger w-full' : 'btn'}
          disabled={busy || !found || !numAmount || overBalance}
          onClick={() => setConfirming(true)}
        >
          <Coins className="h-4 w-4" />
          {mode === 'deduct' ? 'Deduct coins' : 'Send coins'}
        </button>
      )}
    </div>
  )
}

function CustomUids({ say }) {
  const [query, setQuery] = useState('')
  const [rows, setRows] = useState([])
  const [selected, setSelected] = useState(null)
  const [newUid, setNewUid] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(false)

  const search = async (raw = query) => {
    setLoading(true)
    const { data, error } = await db.rpc('admin_find_user', { p_query: raw.trim() })
    if (error) {
      const safe = raw.trim().replace(/[,()]/g, '')
      let q = db.from('profiles').select('id, uid, name, role, level, avatar_url').limit(20)
      if (safe) q = q.or(`uid.ilike.%${safe}%,name.ilike.%${safe}%`)
      const fb = await q
      if (fb.error) say(error.message)
      else setRows(fb.data || [])
    } else {
      setRows(data || [])
    }
    setLoading(false)
  }

  useEffect(() => {
    search('')
  }, [])

  const saveUid = async () => {
    if (!selected) return
    const clean = newUid.trim()
    if (!clean) return say('Enter a custom UID')
    setBusy(true)
    const { data, error } = await db.rpc('admin_set_uid', {
      p_user_id: selected.id,
      p_new_uid: clean,
    })
    setBusy(false)
    if (error) {
      say(error.message)
    } else {
      const updated = data || clean
      say(`UID updated to "${updated}"`)
      setRows(prev => prev.map(r => (r.id === selected.id ? { ...r, uid: updated } : r)))
      setSelected(prev => (prev ? { ...prev, uid: updated } : prev))
      setNewUid(updated)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="ms-glass space-y-3 p-5">
        <div>
          <h2 className="font-display text-lg font-bold text-[#2b1f3d]">Custom User UID</h2>
          <p className="text-xs text-[#6e6082]">
            Search any user and change their UID to any custom text (e.g. KING, VIP_1, STAR777).
          </p>
        </div>

        <form
          onSubmit={e => {
            e.preventDefault()
            search(query)
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9c8cb3]" />
            <input
              className="field pl-10"
              placeholder="Search by name or current UID"
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
          </div>
          <button className="btn-sm shrink-0" type="submit" disabled={loading}>
            Search
          </button>
        </form>

        {selected && (
          <div className="space-y-3 rounded-2xl border border-[#f9a8d4] bg-[#fdf2f8] p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-bold text-[#2b1f3d]">
                  {selected.name}
                </p>
                <p className="font-mono text-xs text-[#db2777]">Current UID: {selected.uid}</p>
              </div>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold capitalize text-[#6e6082]">
                {selected.role}
              </span>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                className="field flex-1 font-mono"
                maxLength={24}
                placeholder="Enter new custom UID text (1–24 chars)"
                value={newUid}
                onChange={e => setNewUid(e.target.value)}
              />
              <button
                className="btn shrink-0 sm:w-auto"
                disabled={busy || !newUid.trim() || newUid.trim() === String(selected.uid)}
                onClick={saveUid}
              >
                <Hash className="h-4 w-4" />
                {busy ? 'Saving…' : 'Save UID'}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="ms-glass divide-y divide-[#f2e8fc]">
        {loading && <p className="p-6 text-center text-xs text-[#6e6082]">Loading users…</p>}
        {!loading && rows.length === 0 && (
          <p className="p-8 text-center text-xs text-[#6e6082]">No users found</p>
        )}
        {!loading &&
          rows.map(u => {
            const active = selected?.id === u.id
            return (
              <button
                key={u.id}
                type="button"
                onClick={() => {
                  setSelected(u)
                  setNewUid(String(u.uid ?? ''))
                  say('')
                }}
                className={`flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition ${
                  active ? 'bg-[#fdf2f8]' : 'hover:bg-[#faf5ff]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={u.avatar_url || '/logo.png'}
                    alt=""
                    className="h-9 w-9 shrink-0 rounded-full object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#2b1f3d]">{u.name}</p>
                    <p className="font-mono text-xs text-[#6e6082]">
                      UID: <span className="font-bold text-[#db2777]">{u.uid}</span> · Lv.{u.level || 1}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-xs font-bold text-[#ec4899]">
                  {active ? 'Editing' : 'Edit'}
                </span>
              </button>
            )
          })}
      </div>
    </div>
  )
}

function Staff({ rpc }) {
  const [email, setEmail] = useState('')
  return (
    <div className="ms-glass mx-auto max-w-lg space-y-4 p-5">
      <div>
        <h2 className="font-display text-lg font-bold text-[#2b1f3d]">Manage Employees</h2>
        <p className="text-xs text-[#6e6082]">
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
  const [scope, setScope] = useState('all')
  const [rows, setRows] = useState([])
  useEffect(() => {
    const fn = scope === 'all' ? 'admin_coin_log' : 'pay_log'
    rpc(fn, { p_from: from || null, p_to: to || null }).then(d => setRows(d || []))
  }, [from, to, scope])
  return (
    <div className="space-y-4">
      <div className="ms-glass space-y-3 p-4">
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#f5ecff] p-1">
          <button
            type="button"
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              scope === 'all' ? 'bg-white text-[#2b1f3d] shadow-sm' : 'text-[#6e6082]'
            }`}
            onClick={() => setScope('all')}
          >
            All Pay &amp; Deduct
          </button>
          <button
            type="button"
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              scope === 'employee' ? 'bg-white text-[#2b1f3d] shadow-sm' : 'text-[#6e6082]'
            }`}
            onClick={() => setScope('employee')}
          >
            Employee Payouts
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="text-xs font-bold text-[#6e6082]">From</span>
            <input type="date" aria-label="From" className="field" value={from} onChange={e => setFrom(e.target.value)} />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-bold text-[#6e6082]">To</span>
            <input type="date" aria-label="To" className="field" value={to} onChange={e => setTo(e.target.value)} />
          </label>
        </div>
      </div>
      <div className="ms-glass divide-y divide-[#f2e8fc]">
        {rows.length === 0 && (
          <div className="flex flex-col items-center gap-2 p-10 text-center">
            <div className="ms-empty-icon">
              <FileText className="h-6 w-6" />
            </div>
            <p className="font-display text-sm font-bold text-[#2b1f3d]">No records found</p>
            <p className="text-xs text-[#6e6082]">Try adjusting the date range above</p>
          </div>
        )}
        {rows.map((r, i) => {
          const isDeduct = r.action === 'deduct'
          return (
            <div key={i} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <span className="text-[#6e6082]">
                <b className="text-[#2b1f3d]">{r.staff}</b>{' '}
                {isDeduct ? 'deducted' : 'sent'}{' '}
                <b
                  className={`font-mono tabular-nums ${
                    isDeduct ? 'text-rose-600' : 'text-amber-600'
                  }`}
                >
                  {isDeduct ? '-' : '+'}
                  {Number(r.amount).toLocaleString('en-IN')}
                </b>{' '}
                {isDeduct ? 'from' : 'to'}{' '}
                {r.target_name ? <b className="text-[#2b1f3d]">{r.target_name} </b> : null}
                (UID <span className="font-mono text-[#2b1f3d] tabular-nums">{r.target_uid}</span>)
              </span>
              <span className="text-xs text-[#8c7ba3]">{when(r.at)}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Leaders({ rpc, say }) {
  const cats = [
    ['gifter', 'Gifter'],
    ['charm', 'Charm'],
    ['room', 'Room'],
    ['gamer', 'Gamer'],
    ['recharger', 'Recharger'],
  ]
  const [cat, setCat] = useState('gifter')
  const [period, setPeriod] = useState('weekly')
  const [label, setLabel] = useState('')
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [searchQ, setSearchQ] = useState('')
  const [results, setResults] = useState([])
  const [picked, setPicked] = useState(null)
  const [rankInput, setRankInput] = useState('1')
  const [scoreInput, setScoreInput] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)

  const month = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 7)
  const boardKey = `board:${cat}:${period}`

  const loadBoard = async () => {
    setLoading(true)
    const [{ data: boardRow }, { data: lblRow }] = await Promise.all([
      db.from('app_settings').select('value').eq('key', boardKey).maybeSingle(),
      db.from('app_settings').select('value').eq('key', `label:${month}`).maybeSingle(),
    ])
    setLabel(lblRow?.value || '')
    try {
      const parsed = boardRow?.value ? JSON.parse(boardRow.value) : []
      setEntries(Array.isArray(parsed) ? parsed : [])
    } catch {
      setEntries([])
    }
    setLoading(false)
  }

  useEffect(() => {
    setConfirmClear(false)
    setPicked(null)
    setResults([])
    setSearchQ('')
    loadBoard()
  }, [cat, period])

  const doSearch = async e => {
    e?.preventDefault()
    const q = searchQ.trim()
    if (!q) return
    const isNum = /^\d+$/.test(q)
    if (cat === 'room') {
      let query = db.from('rooms').select('id, name, level, host:profiles!rooms_owner_fkey(avatar_url)').limit(8)
      query = isNum ? query.eq('id', +q) : query.ilike('name', `%${q}%`)
      const { data, error } = await query
      if (error) return say(error.message)
      setResults(
        (data || []).map(r => ({
          id: String(r.id),
          uid: r.id,
          name: r.name,
          avatar_url: r.host?.avatar_url || '',
          level: r.level || 1,
        }))
      )
    } else {
      const rpcRes = await db.rpc('admin_find_user', { p_query: q.trim() })
      if (!rpcRes.error && rpcRes.data) {
        setResults(
          rpcRes.data.slice(0, 8).map(p => ({
            id: p.id,
            uid: p.uid,
            name: p.name,
            avatar_url: p.avatar_url || '',
            level: p.level || 1,
            coins: p.coins || 0,
          }))
        )
        return
      }
      const safe = q.trim().replace(/[,()]/g, '')
      const { data, error } = await db
        .from('profiles')
        .select('id, uid, name, avatar_url, level')
        .or(`uid.ilike.%${safe}%,name.ilike.%${safe}%`)
        .limit(8)
      if (error) return say(error.message)
      setResults(
        (data || []).map(p => ({
          id: p.id,
          uid: p.uid,
          name: p.name,
          avatar_url: p.avatar_url || '',
          level: p.level || 1,
          coins: 0,
        }))
      )
    }
  }

  const saveEntries = async nextEntries => {
    setSaving(true)
    const clean = nextEntries
      .slice(0, 20)
      .map((item, idx) => ({ ...item, rank: idx + 1 }))
    await rpc('set_setting', { p_key: boardKey, p_value: JSON.stringify(clean) })
    // Also sync legacy monthly_leaders RPC for Rank #1 monthly badges
    if (period === 'monthly' && ['gifter', 'charm', 'recharger'].includes(cat)) {
      const legacyCat = cat === 'recharger' ? 'seller' : cat === 'charm' ? 'vip' : 'gifter'
      const topUid = clean[0]?.uid ? String(clean[0].uid) : null
      await db.rpc('set_leader', { p_cat: legacyCat, p_uid: topUid })
    }
    setEntries(clean)
    setSaving(false)
    say('Done')
  }

  const placePicked = async () => {
    if (!picked) return
    const targetIdx = Math.max(0, Math.min(19, (parseInt(rankInput, 10) || 1) - 1))
    const newItem = {
      id: picked.id,
      uid: picked.uid,
      name: picked.name,
      avatar_url: picked.avatar_url || '',
      level: picked.level || 1,
      score: scoreInput.trim() || `Lv.${picked.level || 1}`,
    }
    const filtered = entries.filter(e => String(e.uid) !== String(picked.uid))
    filtered.splice(Math.min(targetIdx, filtered.length), 0, newItem)
    await saveEntries(filtered)
    setPicked(null)
    setScoreInput('')
    setRankInput(String(Math.min(20, filtered.length + 1)))
  }

  const moveEntry = async (idx, dir) => {
    const swap = idx + dir
    if (swap < 0 || swap >= entries.length) return
    const next = [...entries]
    const tmp = next[idx]
    next[idx] = next[swap]
    next[swap] = tmp
    await saveEntries(next)
  }

  const removeEntry = async idx => {
    const next = entries.filter((_, i) => i !== idx)
    await saveEntries(next)
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="ms-glass space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-[#f59e0b]" />
            <h2 className="font-display text-lg font-bold text-[#2b1f3d]">
              Leaderboard Control Studio
            </h2>
          </div>
          <div className="flex items-center gap-1 rounded-full bg-[#f4ecfc] p-1">
            {['weekly', 'monthly'].map(p => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`cursor-pointer rounded-full px-3.5 py-1 text-xs font-bold capitalize transition-all ${
                  period === p ? 'bg-[#ec4899] text-white shadow' : 'text-[#6e6082]'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Category Selector */}
        <div className="flex flex-wrap gap-1.5">
          {cats.map(([k, l]) => (
            <button
              key={k}
              onClick={() => setCat(k)}
              className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all ${
                cat === k
                  ? 'border-[#f59e0b] bg-gradient-to-r from-[#fef08a] to-[#f59e0b] text-[#311600] shadow-sm'
                  : 'border-[#eadbf9] bg-white text-[#6e6082] hover:border-[#f9a8d4]'
              }`}
            >
              {l}
            </button>
          ))}
        </div>

        {/* Season / Month Label */}
        <div className="flex gap-2 border-t border-[#efe5fa] pt-3">
          <input
            className="field"
            placeholder="Season / Month label (e.g. December Royal Cup)"
            value={label}
            onChange={e => setLabel(e.target.value)}
          />
          <button
            className="btn-gold-sm min-h-[44px] shrink-0 px-4"
            onClick={() => rpc('set_setting', { p_key: `label:${month}`, p_value: label.trim() })}
          >
            Save Label
          </button>
        </div>
      </div>

      {/* Add / Place Anyone on the Leaderboard */}
      <div className="ms-glass space-y-3.5 p-5">
        <h3 className="font-display text-base font-bold text-[#2b1f3d]">
          Place {cat === 'room' ? 'Room' : 'User'} on {period.toUpperCase()} · {cat.toUpperCase()}
        </h3>
        <form onSubmit={doSearch} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9c8cb3]" />
            <input
              className="field pl-10"
              placeholder={cat === 'room' ? 'Search room ID or name...' : 'Search user UID or name...'}
              value={searchQ}
              onChange={e => setSearchQ(e.target.value)}
            />
          </div>
          <button type="submit" className="btn-sm min-h-[44px] shrink-0 px-4">
            Find
          </button>
        </form>

        {results.length > 0 && (
          <div className="grid gap-2 sm:grid-cols-2">
            {results.map(r => {
              const active = picked && String(picked.uid) === String(r.uid)
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setPicked(r)
                    setScoreInput(`Lv.${r.level || 1}`)
                  }}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-2xl border p-2.5 text-left transition-all ${
                    active
                      ? 'border-[#ec4899] bg-[#fdf2f8] shadow-sm'
                      : 'border-[#efe5fa] bg-white hover:border-[#f9a8d4]'
                  }`}
                >
                  <img
                    src={r.avatar_url || '/logo.png'}
                    alt={r.name}
                    className="h-10 w-10 shrink-0 rounded-full object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-sm font-bold text-[#2b1f3d]">{r.name}</p>
                    <p className="font-mono text-[11px] text-[#6e6082]">
                      ID: {r.uid} · Lv.{r.level || 1}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>
        )}

        {picked && (
          <div className="space-y-2.5 rounded-2xl border border-[#f9a8d4] bg-[#fdf2f8] p-3.5">
            <p className="text-xs font-bold text-[#be185d]">
              Selected: {picked.name} (ID: {picked.uid})
            </p>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[11px] font-bold text-[#6e6082]">Rank (#1 – #20)</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  className="field bg-white font-mono"
                  value={rankInput}
                  onChange={e => setRankInput(e.target.value)}
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-bold text-[#6e6082]">Display Score</span>
                <input
                  className="field bg-white"
                  placeholder="e.g. 50M or Lv.90"
                  value={scoreInput}
                  onChange={e => setScoreInput(e.target.value)}
                />
              </label>
            </div>
            <button className="btn" disabled={saving} onClick={placePicked}>
              <Plus className="h-4 w-4" />
              {saving ? 'Saving…' : `Place at Rank #${rankInput || 1}`}
            </button>
          </div>
        )}
      </div>

      {/* Pinned Leaderboard Entries List */}
      <div className="ms-glass space-y-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-[#2b1f3d]">
            Admin Pinned Order ({entries.length})
          </h3>
          {entries.length > 0 && !confirmClear && (
            <button
              className="btn-danger min-h-[34px] px-3 py-1 text-xs"
              onClick={() => setConfirmClear(true)}
            >
              Clear All
            </button>
          )}
          {confirmClear && (
            <div className="flex items-center gap-1.5">
              <button className="btn-sm min-h-[32px]" onClick={() => setConfirmClear(false)}>
                Cancel
              </button>
              <button
                className="inline-flex min-h-[32px] cursor-pointer items-center rounded-full bg-rose-600 px-3 text-xs font-bold text-white"
                onClick={async () => {
                  setConfirmClear(false)
                  await saveEntries([])
                }}
              >
                Confirm Clear
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="ms-skeleton h-20 w-full" />
        ) : entries.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[#dcc9f2] bg-[#faf5ff] p-4 text-center text-xs font-medium text-[#6e6082]">
            No custom rankings pinned yet — Leaderboard is showing live automatic rankings.
          </p>
        ) : (
          <div className="space-y-2">
            {entries.map((item, idx) => (
              <div
                key={`${item.uid}-${idx}`}
                className="flex items-center gap-2.5 rounded-2xl border border-[#efe5fa] bg-white p-2.5 shadow-sm"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#fef08a] to-[#f59e0b] font-mono text-xs font-extrabold text-[#311600]">
                  #{idx + 1}
                </span>
                <img
                  src={item.avatar_url || '/logo.png'}
                  alt={item.name}
                  className="h-10 w-10 shrink-0 rounded-full object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-sm font-bold text-[#2b1f3d]">{item.name}</p>
                  <p className="truncate font-mono text-[11px] text-[#6e6082]">
                    ID: {item.uid} · <span className="font-bold text-[#db2777]">{item.score}</span>
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    aria-label="Move up"
                    disabled={idx === 0 || saving}
                    onClick={() => moveEntry(idx, -1)}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#f4ecfc] text-[#3f2c5c] disabled:opacity-35"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    aria-label="Move down"
                    disabled={idx === entries.length - 1 || saving}
                    onClick={() => moveEntry(idx, 1)}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#f4ecfc] text-[#3f2c5c] disabled:opacity-35"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    aria-label="Remove from leaderboard"
                    disabled={saving}
                    onClick={() => removeEntry(idx)}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-rose-50 text-rose-600 disabled:opacity-35"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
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
          <Megaphone className="h-5 w-5 text-[#ec4899]" />
          <h2 className="font-display text-base font-bold text-[#2b1f3d]">Broadcast Announcement</h2>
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
          <Upload className="h-5 w-5 text-[#ec4899]" />
          <h2 className="font-display text-base font-bold text-[#2b1f3d]">App Theme Videos</h2>
        </div>
        <div className="space-y-2">
          {files.map(f => (
            <button
              key={f.name}
              className="btn-ghost w-full justify-between"
              onClick={() => rpc('set_setting', { p_key: 'theme', p_value: `themes/${f.name}` })}
            >
              <span className="truncate">{f.name}</span>
              <span className="text-xs font-bold text-[#ec4899]">Apply</span>
            </button>
          ))}
        </div>
        <label className="ms-upload-zone">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#fce7f3] text-[#db2777]">
            <Upload className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-[#2b1f3d]">Upload new .mp4 theme</p>
            <p className="text-[11px] text-[#6e6082]">Plays in voice rooms when Room FX is enabled</p>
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
    <div className="mt-2 w-full space-y-2 border-t border-[#efe5fa] pt-3">
      {rows.length === 0 && <p className="text-xs text-[#8c7ba3]">No content</p>}
      {rows.map(r => (
        <div
          key={r.t + r.id}
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#efe5fa] bg-[#faf5ff] px-3 py-2 text-xs text-[#2b1f3d]"
        >
          <div className="min-w-0 flex-1 space-y-1">
            {r.image && (
              <img src={r.image} alt="" className="max-w-32 rounded-lg border border-[#e6d8f7]" />
            )}
            <p className="break-words">
              <span className="font-mono font-bold text-[#db2777]">{r.t}:</span> {r.text}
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
