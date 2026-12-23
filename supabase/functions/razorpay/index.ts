import { createClient } from 'npm:@supabase/supabase-js@2'

const env = (k: string) => Deno.env.get(k) ?? ''
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const hmac = async (text: string, secret: string) => {
  const e = new TextEncoder()
  const k = await crypto.subtle.importKey(
    'raw',
    e.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, e.encode(text)))]
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
}

const safeEqual = (a: string, b: string) => {
  if (!a || !b || a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const reply = (b: unknown, status = 200) => Response.json(b, { status, headers: cors })

  const supabaseUrl = env('SUPABASE_URL')
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY')
  const id = env('RAZORPAY_KEY_ID')
  const secret = env('RAZORPAY_KEY_SECRET')
  if (!supabaseUrl || !serviceKey) return reply({ error: 'Supabase environment not configured' }, 500)
  if (!id || !secret) return reply({ error: 'Payment is not set up' }, 503)

  const db = createClient(supabaseUrl, serviceKey)
  const raw = await req.text()

  const fulfil = async (o: string, p: string) => {
    const { error } = await db.rpc('fulfil', { p_order: o, p_payment: p })
    return error ? reply({ error: error.message }, 500) : reply({ ok: true })
  }

  // Webhook path: x-razorpay-signature header
  const hook = req.headers.get('x-razorpay-signature')
  if (hook) {
    const key = env('RAZORPAY_WEBHOOK_SECRET')
    if (!key || !safeEqual(hook, await hmac(raw, key))) return reply({ error: 'Unauthorized' }, 401)
    let body: any
    try {
      body = JSON.parse(raw)
    } catch {
      return reply({ error: 'Invalid JSON' }, 400)
    }
    const p = body?.payload?.payment?.entity
    if (body?.event === 'order.paid') {
      if (!p?.order_id || !p?.id) return reply({ error: 'Invalid webhook payload' }, 400)
      return fulfil(String(p.order_id), String(p.id))
    }
    return reply({ ok: true })
  }

  // Authenticated client path
  const token = req.headers.get('Authorization')?.replace('Bearer ', '')
  if (!token) return reply({ error: 'Sign in first' }, 401)
  const {
    data: { user },
  } = await db.auth.getUser(token)
  if (!user) return reply({ error: 'Sign in first' }, 401)

  let b: any
  try {
    b = JSON.parse(raw)
  } catch {
    return reply({ error: 'Invalid JSON' }, 400)
  }

  const auth = {
    Authorization: 'Basic ' + btoa(`${id}:${secret}`),
    'Content-Type': 'application/json',
  }

  // Create Razorpay order
  if (b?.product) {
    const { data: x } = await db.from('products').select('*').eq('id', String(b.product)).single()
    if (!x) return reply({ error: 'Unknown product' }, 400)
    const oRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ amount: x.paise, currency: 'INR' }),
    })
    const o = await oRes.json()
    if (!oRes.ok || !o?.id) return reply({ error: 'Payment is not set up' }, 502)
    const { error } = await db.from('payments').insert({
      order_id: o.id,
      user_id: user.id,
      product: x.id,
    })
    return error
      ? reply({ error: error.message }, 500)
      : reply({ key: id, order_id: o.id, amount: x.paise })
  }

  // Verify Razorpay payment signature
  const orderId = typeof b?.razorpay_order_id === 'string' ? b.razorpay_order_id : ''
  const paymentId = typeof b?.razorpay_payment_id === 'string' ? b.razorpay_payment_id : ''
  const signature = typeof b?.razorpay_signature === 'string' ? b.razorpay_signature : ''
  if (!orderId || !paymentId || !signature) return reply({ error: 'Missing payment fields' }, 400)

  if (!safeEqual(signature, await hmac(`${orderId}|${paymentId}`, secret))) {
    return reply({ error: 'Bad signature' }, 400)
  }

  const { data: orderRow } = await db
    .from('payments')
    .select('order_id, user_id')
    .eq('order_id', orderId)
    .maybeSingle()
  if (!orderRow || orderRow.user_id !== user.id) {
    return reply({ error: 'Order not found' }, 403)
  }

  const pRes = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: auth,
  })
  const p = await pRes.json()
  if (!pRes.ok || p?.order_id !== orderId) return reply({ error: 'Payment mismatch' }, 400)
  if (p.status !== 'captured') return reply({ error: 'Payment is still processing' }, 409)
  return fulfil(orderId, paymentId)
})
