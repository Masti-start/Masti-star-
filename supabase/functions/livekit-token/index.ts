import { createClient } from 'npm:@supabase/supabase-js@2'
import { AccessToken, RoomServiceClient } from 'npm:livekit-server-sdk@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const env = (k: string) => Deno.env.get(k) ?? ''

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const reply = (b: unknown, status = 200) => Response.json(b, { status, headers: cors })

  const supabaseUrl = env('SUPABASE_URL')
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY')
  const livekitUrl = env('LIVEKIT_URL')
  const apiKey = env('LIVEKIT_API_KEY')
  const apiSecret = env('LIVEKIT_API_SECRET')
  if (!supabaseUrl || !serviceKey) return reply({ error: 'Supabase environment not configured' }, 500)
  if (!livekitUrl || !apiKey || !apiSecret) return reply({ error: 'Voice is not set up' }, 503)

  const admin = createClient(supabaseUrl, serviceKey)
  const token = req.headers.get('Authorization')?.replace('Bearer ', '')
  if (!token) return reply({ error: 'Sign in first' }, 401)
  const {
    data: { user },
  } = await admin.auth.getUser(token)
  if (!user) return reply({ error: 'Sign in first' }, 401)

  let body: any
  try {
    body = await req.json()
  } catch {
    return reply({ error: 'Invalid JSON' }, 400)
  }

  const room = body?.room
  const target = body?.target
  if (!room) return reply({ error: 'Room ID required' }, 400)

  const id = target || user.id
  const { data: r } = await admin.from('rooms').select('owner').eq('id', room).maybeSingle()
  if (!r) return reply({ error: 'Room not found' }, 404)
  if (id !== user.id && r.owner !== user.id) return reply({ error: 'Not allowed' }, 403)

  const { data: m } = await admin
    .from('room_members')
    .select('seat,muted')
    .eq('room_id', room)
    .eq('user_id', id)
    .maybeSingle()

  const grant = { canPublish: !!m?.seat && !m.muted, canSubscribe: true }
  const svc = new RoomServiceClient(livekitUrl, apiKey, apiSecret)

  if (target) {
    try {
      if (m) await svc.updateParticipant(String(room), String(id), undefined, grant)
      else await svc.removeParticipant(String(room), String(id))
    } catch {
      /* participant may not be connected yet */
    }
    return reply({ ok: true })
  }

  if (!m) return reply({ error: 'Join the room first' }, 403)
  const t = new AccessToken(apiKey, apiSecret, { identity: id, ttl: '2h' })
  t.addGrant({ roomJoin: true, room: String(room), ...grant })
  return reply({ token: await t.toJwt(), url: livekitUrl })
})
