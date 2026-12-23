import { Capacitor } from '@capacitor/core'
import { PushNotifications } from '@capacitor/push-notifications'
import { getApp, getApps, initializeApp } from 'firebase/app'
import { getMessaging, getToken, isSupported } from 'firebase/messaging'
import { db } from './supabase'

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
}

const save = p => db.rpc('save_token', { p })

export async function enablePush() {
  if (Capacitor.isNativePlatform()) {
    PushNotifications.addListener('registration', t => save(t.value))
    if ((await PushNotifications.requestPermissions()).receive === 'granted') {
      await PushNotifications.register()
    }
    return
  }
  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY
  if (!config.apiKey || !config.projectId || !config.messagingSenderId || !config.appId || !vapidKey) {
    console.warn('Web push skipped: set VITE_FIREBASE_* and VITE_FIREBASE_VAPID_KEY in .env')
    return
  }
  if (!(await isSupported()) || (await Notification.requestPermission()) !== 'granted') return
  const serviceWorkerRegistration = await navigator.serviceWorker.register('/firebase-messaging-sw.js')
  const app = getApps().length ? getApp() : initializeApp(config)
  const token = await getToken(getMessaging(app), { vapidKey, serviceWorkerRegistration })
  if (token) await save(token)
}
