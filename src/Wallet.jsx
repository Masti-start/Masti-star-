import React, { useEffect, useRef, useState } from 'react'
import { Coins, Crown, Film, Gift, Handshake, HelpCircle, Image, Paperclip, Send, Sparkles, UserRound } from 'lucide-react'
import { db } from './supabase'
import { url } from './media'
import { Unlocks } from './social'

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
    <div className="relative overflow-hidden rounded-2xl border border-[#ffc52e]/30 bg-black/50 shadow-[0_14px_38px_-12px_rgba(245,158,11,0.35)]">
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

export default function Wallet({ me, done, initialTab = 'VIP' }) {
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
      <button
        className={on ? 'btn-gold-sm' : 'btn-sm'}
        onClick={() => equip(kind, on ? null : id)}
      >
        {on ? 'Unequip' : 'Equip'} {label}
      </button>
    )
  }

  return (
    <section className="space-y-4 anim-fade-up">
      {/* Luxury Balance Hero Card */}
      <div className="ms-gold-card space-y-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-amber-200/80">Total Balance</p>
            <p className="ms-gold-text mt-1 font-display text-3xl font-extrabold tabular-nums">
              {Number(me.coins).toLocaleString('en-IN')}
            </p>
            <p className="mt-0.5 text-xs text-slate-300">Gold Coins</p>
          </div>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ffd452] to-[#d97706] text-[#1f0738] shadow-[0_8px_22px_-6px_rgba(255,197,46,0.65)]">
            <Coins className="h-6 w-6" />
          </div>
        </div>
        <button className="btn" onClick={() => rpc('claim', { p_what: 'daily' })}>
          <Gift className="h-4 w-4" />
          Claim daily 500k
        </button>
      </div>

      {/* Wallet Segmented Tabs */}
      <div className="ms-tabs">
        {['VIP', 'Top-up', 'Partner', 'Assets', 'Help'].map(t => (
          <button
            key={t}
            className={`ms-tab ${t === tab ? 'ms-tab-active' : ''}`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'VIP' && (
        <div className="ms-glass space-y-4 p-4 anim-fade-in">
          <div className="grid grid-cols-3 gap-2">
            {[
              ['vip_99', 'Weekly ₹99'],
              ['vip_399', 'Monthly ₹399'],
              ['vip_999', 'Yearly ₹999'],
            ].map(([p, l]) => (
              <button
                key={p}
                onClick={() => setPlan(p)}
                className={`min-h-[42px] cursor-pointer rounded-xl border px-2 py-2 font-display text-xs font-bold transition-all duration-150 active:scale-95 ${
                  p === plan
                    ? 'border-[#ffc52e]/60 bg-gradient-to-b from-[#ffc52e]/25 to-[#f59e0b]/15 text-[#ffd452] shadow-[0_6px_18px_-6px_rgba(255,197,46,0.45)]'
                    : 'border-white/[0.08] bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
          <VipVideo key={plan} plan={plan} pay={() => buy(plan, refresh, setMsg)} />
          {vips.some(v => v.plan === plan && new Date(v.expires_at).getTime() > now) && (
            <button className="btn" onClick={() => rpc('claim', { p_what: plan })}>
              <Crown className="h-4 w-4" />
              Claim today’s VIP coins
            </button>
          )}
        </div>
      )}

      {tab === 'Top-up' && (
        <div className="grid gap-2.5 sm:grid-cols-2 anim-fade-in">
          {PACKS.map(([id, price, coins]) => (
            <button
              key={id}
              className="ms-card-interactive flex cursor-pointer items-center justify-between gap-3 p-4 text-left"
              onClick={() => buy(id, refresh, setMsg)}
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ffc52e]/15 text-[#ffd452]">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-display text-lg font-extrabold text-white tabular-nums">
                    {coins}
                  </p>
                  <p className="text-xs text-slate-400">Gold Coins</p>
                </div>
              </div>
              <span className="btn-gold-sm">{price}</span>
            </button>
          ))}
        </div>
      )}

      {tab === 'Partner' && (
        <div className="ms-glass space-y-4 p-5 anim-fade-in">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-violet-500/20 text-violet-300">
              <Handshake className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-white">Coin Seller Partner</h3>
              <p className="text-xs text-slate-300">
                Get the discount rate: ₹20 instead of ₹99.
              </p>
            </div>
          </div>
          {partner ? (
            <div className="rounded-xl border border-[#ffc52e]/30 bg-[#ffc52e]/10 px-4 py-3 text-sm font-medium capitalize text-amber-100">
              Request status: {partner}
            </div>
          ) : (
            <button className="btn" onClick={() => rpc('apply_partner')}>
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
                      className="rounded-xl border border-[#ffc52e]/25 bg-white/[0.05] p-3.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-[#ffd452]">
                          {v.plan.replace('vip_', 'VIP ₹')}
                        </span>
                        <span className="font-mono text-xs text-slate-200 tabular-nums">
                          {left(v.expires_at)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">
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
                    <div className="rounded-xl border border-violet-400/25 bg-violet-500/10 p-3.5 space-y-2">
                      <p className="font-display text-sm font-bold text-violet-200">
                        Partner Cosmetics
                      </p>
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
                  <div>
                    <p className="font-display text-sm font-bold text-white">No banners yet</p>
                    <p className="mt-0.5 text-xs text-white/55">VIP banners unlock with active plans</p>
                  </div>
                </div>
              ),
              Avatar: (
                <div className="ms-empty">
                  <div className="ms-empty-icon">
                    <UserRound className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="font-display text-sm font-bold text-white">No avatars yet</p>
                    <p className="mt-0.5 text-xs text-white/55">Custom avatar packs appear here</p>
                  </div>
                </div>
              ),
              Animation: (
                <div className="ms-empty">
                  <div className="ms-empty-icon">
                    <Film className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="font-display text-sm font-bold text-white">Entry Animations</p>
                    <p className="mt-0.5 text-xs text-white/55">
                      Equip your entry effects from the Frame tab
                    </p>
                  </div>
                </div>
              ),
            }}
          </Assets>
        </div>
      )}

      {tab === 'Help' && <Help me={me} />}
      <p role="alert" className={msg === 'Done' ? 'ms-status' : 'ms-alert'}>
        {msg}
      </p>
    </section>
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
      <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3 text-sm font-medium text-slate-200">
        <HelpCircle className="h-4 w-4 text-[#ffd452]" />
        <span>
          {agent
            ? `You are now connected with ${agent.name}`
            : 'We are connecting you to an agent...'}
        </span>
      </div>
      <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
        {rows.length === 0 && (
          <div className="py-8 text-center">
            <div className="ms-empty-icon mx-auto mb-2 h-11 w-11">
              <HelpCircle className="h-5 w-5" />
            </div>
            <p className="text-xs text-white/60">Send a message below to reach support</p>
          </div>
        )}
        {rows.map(r => (
          <div
            key={r.id}
            className="rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2.5 text-sm text-white"
          >
            <span className="font-display font-bold text-amber-300">{r.name}:</span> {r.text}
            {r.src && (
              <img
                src={r.src}
                alt="Attachment"
                className="mt-2 max-w-48 rounded-xl border border-white/10"
              />
            )}
          </div>
        ))}
      </div>
      <input
        className="field"
        placeholder="Describe the problem"
        value={text}
        onChange={e => setText(e.target.value)}
      />
      <label className="ms-upload-zone">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.07] text-amber-300">
          <Paperclip className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1 truncate text-xs font-medium text-white/75">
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
        Send
      </button>
      <p className="ms-alert">{msg}</p>
    </div>
  )
}
