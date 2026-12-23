# Masti Star: final checklist
## 1. SQL Editor, in this order, once each on a fresh project
supabase_schema.sql, part2_rooms.sql, part3_social.sql, part4_wallet.sql, part5_staff.sql, part6_social.sql, part7_final.sql

## 2. Web variables (.env and Cloudflare Pages)
VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_FIREBASE_VAPID_KEY (Firebase > Cloud Messaging > Web Push certificates)

## 3. Secrets (supabase secrets set NAME=value)
LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET, PUSH_SECRET, FIREBASE_SERVICE_ACCOUNT (service account JSON on one line; never commit it)

## 4. Functions
supabase functions deploy livekit-token --no-verify-jwt
supabase functions deploy razorpay --no-verify-jwt
supabase functions deploy push --no-verify-jwt
Database > Webhooks: on INSERT of notifications and of dms, POST to the push function with header x-push-secret.

## 5. Dashboard settings
Auth: Google on, {{ .Token }} in email templates, 6-digit OTP, site URL. Razorpay: auto-capture and order.paid webhook.
Storage: put videos in app-assets and set exact names in app_assets_config.
First admin: update profiles set role='admin' where uid=YOUR_UID;

## 6. Cloudflare Pages
Build: npm run build. Output: dist.

## 7. Android APK
npm install
npm install @capacitor/android@6
npm install -D @capacitor/cli@6
npx cap init "Masti Star" Mastistar.in --web-dir dist
npm run build
npx cap add android
(add Android app Mastistar.in in Firebase, put google-services.json in android/app)
(AndroidManifest.xml: RECORD_AUDIO, MODIFY_AUDIO_SETTINGS, POST_NOTIFICATIONS)
npx cap sync
npx cap open android   (Android Studio: Build > Build APK)
After web changes: npm run build, npx cap sync, rebuild the APK.
