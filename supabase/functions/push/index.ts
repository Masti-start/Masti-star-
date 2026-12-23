import { createClient } from 'npm:@supabase/supabase-js@2'
import { JWT } from 'npm:google-auth-library@9'

const env = (k: string) => Deno.env.get(k) ?? ''

const safeEqual = (a: string, b: string) => {
  if (!a || !b || a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

Deno.serve(async req => {
  const secret = env('PUSH_SECRET')
  const provided = req.headers.get('x-push-secret') ?? ''
  if (!secret || !safeEqual(provided, secret)) return new Response('no', { status: 401 })

  const supabaseUrl = env('SUPABASE_URL')
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY')
  const serviceAccountRaw = env('FIREBASE_SERVICE_ACCOUNT')
  if (!supabaseUrl || !serviceKey || !serviceAccountRaw) {
    return new Response('Push is not configured', { status: 503 })
  }

  let payload: any
  try {
    payload = await req.json()
  } catch {
    return new Response('Invalid JSON', { status: 400 })
  }

  const { table, record } = payload ?? {}
  if (!record || (table !== 'dms' && table !== 'notifications')) return new Response('ok')

  const recipientId = table === 'dms' ? record.receiver : record.user_id
  if (!recipientId) return new Response('ok')

  const db = createClient(supabaseUrl, serviceKey)
  const { data } = await db.from('push_tokens').select('token').eq('user_id', recipientId)
  if (!data?.length) return new Response('ok')

  const sa = JSON.parse(serviceAccountRaw)
  const { access_token } = await new JWT({
    email: sa.client_email,
    key: sa.private_key,
    scopes: ['https://www.googleapis.com/auth/firebase.messaging'],
  }).authorize()

  const bodyText = table === 'dms' ? 'You have a new message' : String(record.text || '')
  await Promise.all(
    data.map(({ token }) =>
      fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: { token, notification: { title: 'Masti Star', body: bodyText } },
        }),
      })
    )
  )
  return new Response('ok')
})
