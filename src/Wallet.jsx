import React, { useEffect, useRef, useState } from 'react'
import {
  ChevronRight,
  Coins,
  Crown,
  Film,
  Gift,
  Handshake,
  HelpCircle,
  Image,
  Paperclip,
  Send,
  Sparkles,
  UserRound,
} from 'lucide-react'
import { db } from './supabase'
import { url } from './media'
import { Unlocks } from './social'
import { PinkCoinStack3D, Wallet3D } from './GameIcons'
import { emitCoinAnim, fmtCoins } from './CoinFX'

const PACKS = [
  ['top_99', '₹99', '1.5M'],
  ['top_150', '₹150', '3M'],
  ['top_200', '₹200', '5M'],
  ['top_5000', '₹5,000', '5B'],
  ['top_10000', '₹10,000', '15B'],
]

async function buy(product, done, say) {
  try {
    if (!window.Razorpay) {
      await new Promise((ok, no) => {
        const s = document.createElement('script')
        s.src = 'https://checkout.razorpay.com/v1/checkout.js'
        s.onload = ok
        s.onerror = () => no(new Error('Could not load Razorpay checkout'))
        document.body.append(s)
      })
    }
    const { data, error } = await db.functions.invoke('razorpay', { body: { product } })
    if (error || !data?.order_id || !data?.key) {
      return say(data?.error || 'Payment could not start')
    }
    new window.Razorpay({
      ...data,
      name: 'Masti Star',
      handler: async r => {
        const v = await db.functions.invoke('razorpay', { body: r })
        say(v.error ? 'Payment received, confirmation pending' : 'Purchase added')
        done()
      },
    }).open()
  } catch (e) {
    say(e.message || 'Payment could not start')
  }
}

function VipVideo({ plan, pay }) {
  const v = useRef(null)
  useEffect(() => {
    v.current?.play().catch(() => {
      if (v.current) {
        v.current.muted = true
        v.current.play().catch(() => {})
      }
    })
  }, [])
  return (
    <div className="relative overflow-hidden rounded-2xl border border-amber-300/50 bg-black shadow-lg">
      <video
        ref={v}
        src={url(plan)}
        loop
        playsInline
        preload="metadata"
        className="block w-full"
        onClick={() => {
          if (v.current) {
            v.current.muted = false
            v.current.play().catch(() => {})
          }
        }}
      />
      <button
        aria-label={`Buy ${plan}`}
        onClick={pay}
        className="absolute bottom-[4%] left-[6%] h-[18%] w-[41%] cursor-pointer bg-transparent"
      />
    </div>
  )
}

export default function Wallet({ me, done, initialTab = 'VIP', onOpenDaily }) {
  const [tab, setTab] = useState(initialTab)
  useEffect(() => {
    if (initialTab) setTab(initialTab)
  }, [initialTab])
  const [plan, setPlan] = useState('vip_99')
  const [vips, setVips] = useState([])
  const [partner, setPartner] = useState()
  const [msg, setMsg] = useState('')
  const [now, setNow] = useState(Date.now())

  const refresh = async () => {
    done()
    const a = await db.from('vip').select('*')
    setVips(a.data || [])
    const b = await db
      .from('partner_requests')
      .select('status')
      .eq('user_id', me.id)
      .maybeSingle()
    setPartner(b.data?.status)
  }

  useEffect(() => {
    refresh()
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  const expired = vips.filter(v => new Date(v.expires_at).getTime() < now).length
  useEffect(() => {
    if (expired) {
      const t = setTimeout(done, 61000)
      done()
      return () => clearTimeout(t)
    }
  }, [expired])

  const rpc = async (name, args) => {
    const { error } = await db.rpc(name, args)
    setMsg(error?.message || 'Done')
    if (!error && name === 'claim') {
      emitCoinAnim({ delta: args?.p_what === 'daily' ? 500000 : 100000, label: 'Claimed!' })
    }
    refresh()
  }

  const left = d => {
    const s = Math.max(0, Math.floor((new Date(d).getTime() - now) / 1000))
    return s
      ? `${Math.floor(s / 86400)}d : ${Math.floor(s / 3600) % 24}h : ${Math.floor(s / 60) % 60}m : ${s % 60}s`
      : 'Expired'
  }

  const equip = (p_kind, p_badge) => rpc('equip', { p_kind, p_badge })
  const Item = ({ id, kind, label }) => {
    const on = me[`equipped_${kind}`] === id
    return (
      <button className={on ? 'btn-gold-sm' : 'btn-sm'} onClick={() => equip(kind, on ? null : id)}>
        {on ? 'Unequip' : 'Equip'} {label}
      </button>
    )
  }

  return (
    <section className="space-y-4 anim-fade-up">
      {/* Coin Balance Hero Card */}
      <div className="ms-glass space-y-3 bg-gradient-to-br from-[#fff5fa] via-white to-[#f0fdfa] p-5 text-center">
        <div className="flex items-center justify-center gap-2.5">
          <Wallet3D className="h-11 w-11" />
          <div className="text-left">
            <p className="text-xs font-semibold text-[#6e6082]">Your Coin Balance</p>
            <p className="font-display text-3xl font-bold tracking-tight text-[#2b1f3d] tabular-nums">
              {Number(me.coins).toLocaleString('en-IN')}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button className="btn" onClick={() => setTab('Top-up')}>
            <Coins className="h-4 w-4" />
            Recharge
          </button>
          <button
            className="btn-mint-sm min-h-[46px] text-sm"
            onClick={() => (onOpenDaily ? onOpenDaily() : rpc('claim', { p_what: 'daily' }))}
          >
            <Gift className="h-4 w-4" />
            Daily 500k
          </button>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="ms-tabs">
        {['VIP', 'Top-up', 'History', 'Partner', 'Assets', 'Help'].map(t => (
          <button
            key={t}
            className={`ms-tab ${tab === t ? 'ms-tab-active' : ''}`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Royal SVIP Card */}
      {tab === 'VIP' && (
        <div className="ms-gold-card space-y-4 p-5 anim-fade-in">
          <div className="text-center">
            <Crown className="mx-auto mb-1.5 h-8 w-8 fill-[#facc15] text-[#fef08a]" />
            <h3 className="font-display text-xl font-bold text-[#fef08a]">SVIP Royal Plans</h3>
            <p className="mt-0.5 text-xs text-amber-100/80">
              Unlock royal frames, entry animations, profile banners & daily coins
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              ['vip_99', 'Weekly ₹99'],
              ['vip_399', 'Monthly ₹399'],
              ['vip_999', 'Yearly ₹999'],
            ].map(([p, l]) => (
              <button
                key={p}
                onClick={() => setPlan(p)}
                className={`min-h-[42px] cursor-pointer rounded-2xl border px-2 py-2 text-xs font-bold transition-all active:scale-95 ${
                  p === plan
                    ? 'border-[#fde047] bg-gradient-to-b from-[#fef08a] to-[#f59e0b] text-[#311600]'
                    : 'border-white/20 bg-white/10 text-white'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
          <VipVideo key={plan} plan={plan} pay={() => buy(plan, refresh, setMsg)} />
          <button className="btn-gold-sm min-h-[48px] w-full text-sm" onClick={() => buy(plan, refresh, setMsg)}>
            Upgrade to VIP
          </button>
          {vips.some(v => v.plan === plan && new Date(v.expires_at).getTime() > now) && (
            <button className="btn-mint-sm min-h-[44px] w-full text-sm" onClick={() => rpc('claim', { p_what: plan })}>
              <Crown className="h-4 w-4" />
              Claim today’s VIP coins
            </button>
          )}
        </div>
      )}

      {tab === 'Top-up' && (
        <div className="space-y-2.5 anim-fade-in">
          {PACKS.map(([id, price, coins]) => (
            <button
              key={id}
              onClick={() => buy(id, refresh, setMsg)}
              className="ms-card-interactive flex w-full cursor-pointer items-center gap-3 p-3.5 text-left"
            >
              <PinkCoinStack3D className="h-12 w-14 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg font-bold text-[#2b1f3d] tabular-nums">{coins}</p>
                <p className="text-xs font-medium text-[#6e6082]">Masti Star Coins</p>
              </div>
              <span className="btn-gold-sm shrink-0">{price}</span>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#9c8cb3]" />
            </button>
          ))}
        </div>
      )}

      {tab === 'Partner' && (
        <div className="ms-glass space-y-4 p-5 anim-fade-in">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#fce7f3] to-[#ccfbf1] text-[#db2777]">
              <Handshake className="h-6 w-6" />
            </span>
            <div>
              <h3 className="font-display text-lg font-bold text-[#2b1f3d]">Coin Seller Partner</h3>
              <p className="text-xs text-[#6e6082]">
                Special discount rate: ₹20 instead of ₹99.
              </p>
            </div>
          </div>
          {partner ? (
            <div className="rounded-2xl border border-[#f9a8d4] bg-[#fdf2f8] px-4 py-3 text-sm font-bold capitalize text-[#be185d]">
              Request status: {partner}
            </div>
          ) : (
            <button className="btn" onClick={() => rpc('apply_partner')}>
              <Sparkles className="h-4 w-4" />
              Apply to Partner Program
            </button>
          )}
        </div>
      )}

      {tab === 'Assets' && (
        <div className="ms-glass space-y-4 p-4 anim-fade-in">
          <Assets>
            {{
              Frame: (
                <div className="space-y-3">
                  {vips.map(v => (
                    <div
                      key={v.plan}
                      className="space-y-2 rounded-2xl border border-[#efe5fa] bg-[#faf5ff] p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-[#2b1f3d]">
                          {v.plan.replace('vip_', 'VIP ₹')}
                        </span>
                        <span className="font-mono text-xs font-bold text-[#ec4899] tabular-nums">
                          {left(v.expires_at)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#6e6082]">
                        Expires {new Date(v.expires_at).toLocaleString('en-IN')}
                      </p>
                      {new Date(v.expires_at).getTime() > now && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          <Item id={v.plan} kind="frame" label="frame" />
                          <Item id={v.plan} kind="entry" label="entry" />
                        </div>
                      )}
                    </div>
                  ))}
                  {partner === 'approved' && (
                    <div className="space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-3.5">
                      <p className="font-display text-sm font-bold text-[#2b1f3d]">Partner Cosmetics</p>
                      <div className="flex flex-wrap gap-2">
                        <Item id="partner" kind="frame" label="partner frame" />
                        <Item id="partner" kind="entry" label="partner entry" />
                      </div>
                    </div>
                  )}
                  <Unlocks me={me} done={done} />
                </div>
              ),
              Banner: (
                <div className="ms-empty">
                  <div className="ms-empty-icon">
                    <Image className="h-6 w-6" />
                  </div>
                  <p className="font-display text-sm font-bold text-[#2b1f3d]">No banners yet</p>
                  <p className="text-xs text-[#6e6082]">VIP banners unlock with active plans</p>
                </div>
              ),
              Avatar: (
                <div className="ms-empty">
                  <div className="ms-empty-icon">
                    <UserRound className="h-6 w-6" />
                  </div>
                  <p className="font-display text-sm font-bold text-[#2b1f3d]">No avatars yet</p>
                  <p className="text-xs text-[#6e6082]">Custom avatar packs appear here</p>
                </div>
              ),
              Animation: (
                <div className="ms-empty">
                  <div className="ms-empty-icon">
                    <Film className="h-6 w-6" />
                  </div>
                  <p className="font-display text-sm font-bold text-[#2b1f3d]">Entry Animations</p>
                  <p className="text-xs text-[#6e6082]">Equip your entry effects from Frame tab</p>
                </div>
              ),
            }}
          </Assets>
        </div>
      )}

      {tab === 'History' && <TxHistory me={me} />}
      {tab === 'Help' && <Help me={me} />}
      <p role="alert" className={msg === 'Done' ? 'ms-status' : 'ms-alert'}>
        {msg}
      </p>
    </section>
  )
}

function TxHistory({ me }) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    db.from('transactions')
      .select('*')
      .eq('user_id', me.id)
      .order('id', { ascending: false })
      .limit(80)
      .then(({ data }) => {
        setRows(data || [])
        setLoading(false)
      })
  }, [me.id, me.coins])

  const received = rows.filter(r => Number(r.amount) > 0).reduce((s, r) => s + Number(r.amount), 0)
  const spent = rows.filter(r => Number(r.amount) < 0).reduce((s, r) => s + Math.abs(Number(r.amount)), 0)

  return (
    <div className="ms-glass space-y-3 p-4 anim-fade-in">
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-center">
          <p className="text-[11px] font-semibold text-emerald-700">Received</p>
          <p className="font-display text-lg font-bold text-emerald-800 tabular-nums">
            +{fmtCoins(received)}
          </p>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-center">
          <p className="text-[11px] font-semibold text-rose-700">Spent</p>
          <p className="font-display text-lg font-bold text-rose-800 tabular-nums">
            -{fmtCoins(spent)}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="space-y-2 py-4">
          <div className="ms-skeleton h-12 w-full" />
          <div className="ms-skeleton h-12 w-full" />
        </div>
      ) : rows.length === 0 ? (
        <p className="py-8 text-center text-xs font-semibold text-[#8c7ba3]">
          No coin transactions yet. Send a gift, claim daily coins, or play a game!
        </p>
      ) : (
        <div className="max-h-[52dvh] divide-y divide-[#f2e8fc] overflow-y-auto pr-1 no-scrollbar">
          {rows.map(tx => {
            const amt = Number(tx.amount || 0)
            const gain = amt >= 0
            return (
              <div key={tx.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                      gain ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    <Coins className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold capitalize text-[#2b1f3d]">
                      {tx.reason}
                    </p>
                    <p className="text-[10px] font-medium text-[#8c7ba3]">
                      {tx.created_at ? new Date(tx.created_at).toLocaleString('en-IN') : ''}
                    </p>
                  </div>
                </div>
                <span
                  className={`shrink-0 font-mono text-sm font-extrabold tabular-nums ${
                    gain ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {gain ? '+' : ''}
                  {fmtCoins(amt)}
                </span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function Assets({ children }) {
  const [t, setT] = useState('Frame')
  return (
    <div className="space-y-3">
      <div className="ms-tabs">
        {Object.keys(children).map(k => (
          <button
            key={k}
            className={`ms-tab ${k === t ? 'ms-tab-active' : ''}`}
            onClick={() => setT(k)}
          >
            {k}
          </button>
        ))}
      </div>
      {children[t]}
    </div>
  )
}

function Help({ me }) {
  const [rows, setRows] = useState([])
  const [text, setText] = useState('')
  const [file, setFile] = useState()
  const [msg, setMsg] = useState('')

  const get = async () => {
    const { data } = await db
      .from('support_messages')
      .select('*')
      .eq('user_id', me.id)
      .order('id')
    if (data) {
      setRows(
        await Promise.all(
          data.map(async r =>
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
  }

  useEffect(() => {
    get()
    const ch = db
      .channel('help')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'support_messages' }, get)
      .subscribe()
    return () => {
      db.removeChannel(ch)
    }
  }, [])

  const send = async () => {
    let image = null
    if (file) {
      image = `${me.id}/${Date.now()}`
      const { error } = await db.storage.from('support').upload(image, file)
      if (error) return setMsg(error.message)
    }
    const { error } = await db
      .from('support_messages')
      .insert({ user_id: me.id, name: me.name, text, image })
    setMsg(error?.message || '')
    if (!error) {
      setText('')
      setFile(undefined)
      get()
    }
  }

  const agent = rows.filter(r => r.sender !== me.id).pop()

  return (
    <div className="ms-glass space-y-3 p-4 anim-fade-in">
      <div className="flex items-center gap-2 border-b border-[#f0e6fb] pb-3 text-sm font-bold text-[#2b1f3d]">
        <HelpCircle className="h-4 w-4 text-[#ec4899]" />
        <span>
          {agent
            ? `Connected with ${agent.name}`
            : 'Customer Support Team'}
        </span>
      </div>
      <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
        {rows.length === 0 && (
          <p className="py-6 text-center text-xs text-[#6e6082]">
            Send a message below to reach our support team
          </p>
        )}
        {rows.map(r => (
          <div
            key={r.id}
            className="rounded-2xl border border-[#efe5fa] bg-[#faf5ff] px-3.5 py-2.5 text-sm text-[#2b1f3d]"
          >
            <span className="font-bold text-[#db2777]">{r.name}:</span> {r.text}
            {r.src && (
              <img
                src={r.src}
                alt="Attachment"
                className="mt-2 max-w-48 rounded-xl border border-[#e6d8f7]"
              />
            )}
          </div>
        ))}
      </div>
      <input
        className="field"
        placeholder="Describe your issue"
        value={text}
        onChange={e => setText(e.target.value)}
      />
      <label className="ms-upload-zone">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#fce7f3] text-[#db2777]">
          <Paperclip className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1 truncate text-xs font-semibold text-[#6e6082]">
          {file ? file.name : 'Attach screenshot (optional)'}
        </span>
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={e => setFile(e.target.files?.[0])}
        />
      </label>
      <button className="btn" disabled={!text && !file} onClick={send}>
        <Send className="h-4 w-4" />
        Send Message
      </button>
      <p className="ms-alert">{msg}</p>
    </div>
  )
}
