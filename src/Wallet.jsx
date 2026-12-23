import React, { useEffect, useRef, useState } from 'react'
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
    <div className="relative">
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
        className="absolute bottom-[4%] left-[6%] h-[18%] w-[41%] bg-transparent"
      />
    </div>
  )
}

export default function Wallet({ me, done }) {
  const [tab, setTab] = useState('VIP')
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
      <button className="mr-3 underline" onClick={() => equip(kind, on ? null : id)}>
        {on ? 'Unequip' : 'Equip'} {label}
      </button>
    )
  }

  return (
    <section className="space-y-3">
      <p>{Number(me.coins).toLocaleString('en-IN')} Gold Coins</p>
      <button className="btn" onClick={() => rpc('claim', { p_what: 'daily' })}>
        Claim daily 500k
      </button>
      <div className="flex flex-wrap gap-2">
        {['VIP', 'Top-up', 'Partner', 'Assets', 'Help'].map(t => (
          <button
            key={t}
            className={`rounded-lg px-2 py-1 ${t === tab ? 'bg-white/25' : ''}`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === 'VIP' && (
        <>
          <div className="flex gap-4">
            {[
              ['vip_99', 'Weekly ₹99'],
              ['vip_399', 'Monthly ₹399'],
              ['vip_999', 'Yearly ₹999'],
            ].map(([p, l]) => (
              <button
                key={p}
                className={p === plan ? 'font-bold underline' : ''}
                onClick={() => setPlan(p)}
              >
                {l}
              </button>
            ))}
          </div>
          <VipVideo key={plan} plan={plan} pay={() => buy(plan, refresh, setMsg)} />
          {vips.some(v => v.plan === plan && new Date(v.expires_at).getTime() > now) && (
            <button className="btn" onClick={() => rpc('claim', { p_what: plan })}>
              Claim today’s VIP coins
            </button>
          )}
        </>
      )}
      {tab === 'Top-up' &&
        PACKS.map(([id, price, coins]) => (
          <button key={id} className="btn" onClick={() => buy(id, refresh, setMsg)}>
            {coins} Gold for {price}
          </button>
        ))}
      {tab === 'Partner' && (
        <>
          <p>Coin Seller partners get the discount rate: ₹20 instead of ₹99.</p>
          {partner ? (
            <p>Request status: {partner}</p>
          ) : (
            <button className="btn" onClick={() => rpc('apply_partner')}>
              Apply to Partner Program
            </button>
          )}
        </>
      )}
      {tab === 'Assets' && (
        <Assets>
          {{
            Frame: (
              <>
                {vips.map(v => (
                  <div key={v.plan}>
                    {v.plan.replace('vip_', 'VIP ₹')}: {left(v.expires_at)}
                    <br />
                    Expires {new Date(v.expires_at).toLocaleString('en-IN')}
                    <br />
                    {new Date(v.expires_at).getTime() > now && (
                      <>
                        <Item id={v.plan} kind="frame" label="frame" />
                        <Item id={v.plan} kind="entry" label="entry" />
                      </>
                    )}
                  </div>
                ))}
                {partner === 'approved' && (
                  <>
                    <Item id="partner" kind="frame" label="partner frame" />
                    <Item id="partner" kind="entry" label="partner entry" />
                  </>
                )}
                <Unlocks me={me} done={done} />
              </>
            ),
            Banner: <p>No banners yet</p>,
            Avatar: <p>No avatars yet</p>,
            Animation: <p>Entry animations are equipped from the Frame tab.</p>,
          }}
        </Assets>
      )}
      {tab === 'Help' && <Help me={me} />}
      <p role="alert">{msg}</p>
    </section>
  )
}

function Assets({ children }) {
  const [t, setT] = useState('Frame')
  return (
    <>
      <div className="flex gap-4">
        {Object.keys(children).map(k => (
          <button key={k} className={k === t ? 'underline' : ''} onClick={() => setT(k)}>
            {k}
          </button>
        ))}
      </div>
      {children[t]}
    </>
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
    <div className="space-y-2">
      <p>
        {agent
          ? `You are now connected with ${agent.name}`
          : 'We are connecting you to an agent...'}
      </p>
      {rows.map(r => (
        <div key={r.id}>
          <b>{r.name}:</b> {r.text}
          {r.src && <img src={r.src} alt="Attachment" className="max-w-48" />}
        </div>
      ))}
      <input
        className="field"
        placeholder="Describe the problem"
        value={text}
        onChange={e => setText(e.target.value)}
      />
      <input type="file" accept="image/*" onChange={e => setFile(e.target.files?.[0])} />
      <button className="btn" disabled={!text && !file} onClick={send}>
        Send
      </button>
      <p>{msg}</p>
    </div>
  )
}
