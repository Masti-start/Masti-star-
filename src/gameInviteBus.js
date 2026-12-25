import { db } from './supabase'

// Singleton channel manager for `ms-game-invites` so opening/closing GameArena
// never destroys LivePopups' global invite listener.
const CHANNEL_NAME = 'ms-game-invites'
const listeners = new Set()
let channel = null
let subscribed = false
let subPromise = null

function ensureChannel() {
  if (channel) return { channel, ready: subPromise || Promise.resolve(subscribed) }

  channel = db.channel(CHANNEL_NAME, {
    config: { broadcast: { self: false, ack: false } },
  })

  channel.on('broadcast', { event: 'invite' }, ({ payload }) => {
    if (!payload) return
    listeners.forEach(fn => {
      try {
        fn(payload)
      } catch (e) {
        console.warn('gameInvite listener error', e)
      }
    })
  })

  subPromise = new Promise(resolve => {
    channel.subscribe(status => {
      if (status === 'SUBSCRIBED') {
        subscribed = true
        resolve(true)
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        subscribed = false
        resolve(false)
      }
    })
    window.setTimeout(() => resolve(subscribed), 3500)
  })

  return { channel, ready: subPromise }
}

export function subscribeGameInvites(handler) {
  listeners.add(handler)
  ensureChannel()
  return () => {
    listeners.delete(handler)
  }
}

export async function broadcastGameInvite(payload) {
  const { channel: ch, ready } = ensureChannel()
  await ready
  try {
    const status = await ch.send({
      type: 'broadcast',
      event: 'invite',
      payload,
    })
    return status === 'ok'
  } catch (e) {
    console.warn('gameInvite send error', e)
    return false
  }
}
