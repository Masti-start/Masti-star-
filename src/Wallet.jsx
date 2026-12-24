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
    <div className="relative overflow-hidden rounded-2xl border border-[#dbdbdb] bg-black dark:border-[#262626]">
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
      <button className={on ? 'btn-gold-sm' : 'btn-sm'} onClick={() => equip(kind, on ? null : id)}>
        {on ? 'Unequip' : 'Equip'} {label}
      </button>
    )
  }

  return (
    <section className="space-y-4 anim-fade-up">
      {/* Clean Balance Hero Card (exact spec: Gold coin + balance + #0095F6 Recharge Coins) */}
      <div className="ms-glass space-y-4 p-6 text-center">
        <div className="flex items-center justify-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-400 text-black">
            <Coins className="h-4 w-4" />
          </span>
          <p className="text-3xl font-bold tracking-tight text-black tabular-nums dark:text-white">
            {Number(me.coins).toLocaleString('en-IN')}
          </p>
        </div>
        <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">Your Coin Balance</p>
        <button className="btn" onClick={() => setTab('Top-up')}>
          Recharge Coins
        </button>
        <button className="btn-ghost w-full" onClick={() => rpc('claim', { p_what: 'daily' })}>
          <Gift className="h-4 w-4 text-amber-500" />
          Claim daily 500k
        </button>
      </div>

      {/* Quick Instagram List Rows (VIP / Partner / Assets / Help) */}
      <div className="ms-glass divide-y divide-[#efefef] overflow-hidden dark:divide-[#262626]">
        {[
          { id: 'Top-up', label: 'Coin Packages', desc: 'Top up balance via Razorpay', Icon: Coins },
          { id: 'VIP', label: 'VIP Membership', desc: 'Unlock premium badges & benefits', Icon: Crown },
          { id: 'Partner', label: 'Partner Program', desc: 'Coin seller discount rate', Icon: Handshake },
          { id: 'Assets', label: 'My Items', desc: 'Equip frames, entries & unlocks', Icon: Film },
          { id: 'Help', label: 'Help & Support', desc: 'Chat with support team', Icon: HelpCircle },
        ].map(({ id, label, desc, Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`ms-row ${tab === id ? 'bg-[#0095f6]/8 dark:bg-[#0095f6]/12' : ''}`}
          >
            <Icon className="h-5 w-5 shrink-0 text-[#0095f6]" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-black dark:text-white">{label}</p>
              <p className="truncate text-xs text-[#737373] dark:text-[#a8a8a8]">{desc}</p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#737373] dark:text-[#a8a8a8]" />
          </button>
        ))}
      </div>

      {/* Highlighted VIP CTA Card (matches warm cream light / charcoal dark card in spec) */}
      {tab === 'VIP' && (
        <div className="ms-gold-card space-y-4 p-5 anim-fade-in">
          <div className="text-center">
            <Crown className="mx-auto mb-1.5 h-7 w-7 text-amber-500" />
            <h3 className="text-base font-bold text-black dark:text-white">Become a VIP</h3>
            <p className="mt-0.5 text-xs text-[#737373] dark:text-[#a8a8a8]">
              Get a badge, special frames, banners, and daily coin rewards.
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
                className={`min-h-[40px] cursor-pointer rounded-xl border px-2 py-2 text-xs font-semibold transition-all active:scale-95 ${
                  p === plan
                    ? 'border-[#0095f6] bg-[#0095f6] text-white'
                    : 'border-[#dbdbdb] bg-white text-black dark:border-[#262626] dark:bg-[#1a1a1a] dark:text-white'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
          <VipVideo key={plan} plan={plan} pay={() => buy(plan, refresh, setMsg)} />
          <button className="btn" onClick={() => buy(plan, refresh, setMsg)}>
            Upgrade to VIP
          </button>
          {vips.some(v => v.plan === plan && new Date(v.expires_at).getTime() > now) && (
            <button className="btn-ghost w-full" onClick={() => rpc('claim', { p_what: plan })}>
              <Crown className="h-4 w-4 text-amber-500" />
              Claim today’s VIP coins
            </button>
          )}
        </div>
      )}

      {tab === 'Top-up' && (
        <div className="ms-glass divide-y divide-[#efefef] overflow-hidden dark:divide-[#262626] anim-fade-in">
          {PACKS.map(([id, price, coins]) => (
            <button key={id} className="ms-row" onClick={() => buy(id, refresh, setMsg)}>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-500">
                <Sparkles className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-base font-bold text-black tabular-nums dark:text-white">{coins}</p>
                <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">Gold Coins</p>
              </div>
              <span className="btn-gold-sm shrink-0">{price}</span>
            </button>
          ))}
        </div>
      )}

      {tab === 'Partner' && (
        <div className="ms-glass space-y-4 p-5 anim-fade-in">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0095f6]/12 text-[#0095f6]">
              <Handshake className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-base font-semibold text-black dark:text-white">Coin Seller Partner</h3>
              <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">
                Get the discount rate: ₹20 instead of ₹99.
              </p>
            </div>
          </div>
          {partner ? (
            <div className="rounded-xl border border-[#0095f6]/30 bg-[#0095f6]/10 px-4 py-3 text-sm font-medium capitalize text-black dark:text-white">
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
                      className="space-y-2 rounded-xl border border-[#dbdbdb] bg-[#fafafa] p-3.5 dark:border-[#262626] dark:bg-[#1a1a1a]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-black dark:text-white">
                          {v.plan.replace('vip_', 'VIP ₹')}
                        </span>
                        <span className="font-mono text-xs text-[#737373] tabular-nums dark:text-[#a8a8a8]">
                          {left(v.expires_at)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#737373] dark:text-[#a8a8a8]">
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
                    <div className="space-y-2 rounded-xl border border-[#0095f6]/30 bg-[#0095f6]/8 p-3.5">
                      <p className="text-sm font-semibold text-black dark:text-white">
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
                  <p className="text-sm font-semibold text-black dark:text-white">No banners yet</p>
                  <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">
                    VIP banners unlock with active plans
                  </p>
                </div>
              ),
              Avatar: (
                <div className="ms-empty">
                  <div className="ms-empty-icon">
                    <UserRound className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-semibold text-black dark:text-white">No avatars yet</p>
                  <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">
                    Custom avatar packs appear here
                  </p>
                </div>
              ),
              Animation: (
                <div className="ms-empty">
                  <div className="ms-empty-icon">
                    <Film className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-semibold text-black dark:text-white">Entry Animations</p>
                  <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">
                    Equip your entry effects from the Frame tab
                  </p>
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
      <div className="flex items-center gap-2 border-b border-[#efefef] pb-3 text-sm font-medium text-black dark:border-[#262626] dark:text-white">
        <HelpCircle className="h-4 w-4 text-[#0095f6]" />
        <span>
          {agent
            ? `You are now connected with ${agent.name}`
            : 'We are connecting you to an agent...'}
        </span>
      </div>
      <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
        {rows.length === 0 && (
          <p className="py-6 text-center text-xs text-[#737373] dark:text-[#a8a8a8]">
            Send a message below to reach support
          </p>
        )}
        {rows.map(r => (
          <div
            key={r.id}
            className="rounded-xl border border-[#efefef] bg-[#fafafa] px-3.5 py-2.5 text-sm text-black dark:border-[#262626] dark:bg-[#1a1a1a] dark:text-white"
          >
            <span className="font-semibold text-[#0095f6]">{r.name}:</span> {r.text}
            {r.src && (
              <img
                src={r.src}
                alt="Attachment"
                className="mt-2 max-w-48 rounded-xl border border-[#dbdbdb] dark:border-[#262626]"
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
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0095f6]/12 text-[#0095f6]">
          <Paperclip className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1 truncate text-xs font-medium text-[#737373] dark:text-[#a8a8a8]">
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
