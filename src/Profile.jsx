import React, { useEffect, useState } from 'react'
import {
  ArrowLeft,
  Award,
  Ban,
  Camera,
  Copy,
  Crown,
  ExternalLink,
  Flag,
  Heart,
  ImagePlus,
  Lock,
  LogOut,
  MessageSquare,
  Moon,
  ShieldOff,
  Sparkles,
  Sun,
  UserPlus,
} from 'lucide-react'
import { Country, State } from 'country-state-city'
import { db } from './supabase'
import { Frame, url } from './media'
import { BADGES } from './assets'

export async function upload(file) {
  if (!file) throw new Error('Select an image first')
  const img = await createImageBitmap(file)
  const k = Math.min(1, 1080 / Math.max(img.width, img.height))
  const c = Object.assign(document.createElement('canvas'), {
    width: img.width * k,
    height: img.height * k,
  })
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.8))
  if (!blob) throw new Error('Could not process image')
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user) throw new Error('Please sign in again')
  const path = `avatars/${user.id}/${crypto.randomUUID()}.jpg`
  const { error } = await db.storage.from('app-assets').upload(path, blob)
  if (error) throw error
  return db.storage.from('app-assets').getPublicUrl(path).data.publicUrl
}

function ShowcaseTile({ title, videoKey, badge }) {
  const src = videoKey ? url(videoKey) : ''
  if (!src) return null
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold text-[#737373] dark:text-[#a8a8a8]">{title}</p>
      <div className="relative h-24 w-24 overflow-hidden rounded-2xl border border-[#dbdbdb] bg-black dark:border-[#262626]">
        <video
          src={src}
          muted
          loop
          autoPlay
          playsInline
          preload="metadata"
          className="h-full w-full object-contain mix-blend-screen"
        />
        <span className="absolute inset-x-1 bottom-1 truncate rounded-full bg-black/70 px-1.5 py-0.5 text-center font-mono text-[9px] font-semibold text-amber-300">
          {badge}
        </span>
      </div>
    </div>
  )
}

export default function Profile({
  me,
  id,
  close,
  chat,
  done,
  theme,
  toggleTheme,
  themeFx,
  toggleThemeFx,
}) {
  const [p, setP] = useState()
  const [posts, setPosts] = useState([])
  const [list, setList] = useState()
  const [edit, setEdit] = useState(false)
  const [badges, setBadges] = useState(false)
  const [msg, setMsg] = useState('')
  const [reportOpen, setReportOpen] = useState(false)
  const [reportText, setReportText] = useState('')
  const [blockConfirm, setBlockConfirm] = useState(false)
  const [commentPostId, setCommentPostId] = useState()
  const [commentText, setCommentText] = useState('')

  const own = me.id === id

  const get = async () => {
    const pv = await db.rpc('profile_view', { p_id: id })
    setP(pv.data)
    const ps = await db
      .from('posts')
      .select('*, likes(user_id), comments(id,text,c:profiles(name))')
      .eq('user_id', id)
      .eq('story', false)
      .order('id', { ascending: false })
    setPosts(ps.data || [])
  }

  useEffect(() => {
    get()
  }, [id])

  const run = async q => {
    const { error } = await q
    setMsg(error?.message || '')
    await get()
    done?.()
  }

  if (!p) {
    return (
      <div className="ms-glass space-y-4 p-6">
        <div className="ms-skeleton mx-auto h-24 w-24 rounded-full" />
        <div className="ms-skeleton mx-auto h-5 w-36" />
        <div className="ms-skeleton h-10 w-full" />
      </div>
    )
  }

  if (edit) {
    return (
      <Edit
        me={me}
        close={() => {
          setEdit(false)
          get()
          done?.()
        }}
      />
    )
  }

  const flag = Country.getCountryByCode(p.country || '')?.flag
  const entryBadge = own ? me.equipped_entry : p.entry
  const frameBadge = p.frame || (own ? me.equipped_frame : null)

  return (
    <div className="space-y-4 anim-fade-up">
      {close && (
        <button className="btn-sm" onClick={close}>
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>
      )}

      {/* Centered Instagram-style Profile Card */}
      <div className="ms-glass space-y-4 p-5 text-center overflow-visible">
        {p.banner && (
          <img
            src={p.banner}
            alt="Profile banner"
            className="h-28 w-full rounded-xl border border-[#dbdbdb] object-cover dark:border-[#262626]"
          />
        )}

        {/* Centered Avatar with Frame Animation */}
        <div className="relative mx-auto h-24 w-24 overflow-visible">
          <img
            src={p.avatar || '/logo.png'}
            alt={p.name}
            className="relative z-0 h-24 w-24 rounded-full border-2 border-[#dbdbdb] object-cover dark:border-[#262626]"
          />
          <Frame badge={frameBadge} scale="scale-[1.7]" />
        </div>

        <div className="space-y-1">
          <button
            onClick={() => {
              navigator.clipboard?.writeText(String(p.uid))
              setMsg('UID copied')
            }}
            className="inline-flex cursor-pointer items-center gap-1 font-mono text-xs text-[#737373] hover:text-[#0095f6] dark:text-[#a8a8a8]"
          >
            @{p.uid}
            <Copy className="h-3 w-3" />
          </button>
          <h2 className="text-xl font-bold text-black dark:text-white">{p.name}</h2>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5 text-xs">
            <button
              disabled={!own}
              onClick={() => setBadges(!badges)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 font-semibold text-amber-700 disabled:cursor-default dark:text-amber-300"
            >
              <Crown className="h-3 w-3" />
              {p.badge} · Lv.{p.level}
            </button>
            {p.room_level > 0 && (
              <span className="text-[#737373] dark:text-[#a8a8a8]">Room Lv.{p.room_level}</span>
            )}
          </div>
        </div>

        {badges && (
          <div className="flex flex-wrap justify-center gap-2 rounded-xl border border-[#dbdbdb] bg-[#fafafa] p-3 text-left dark:border-[#262626] dark:bg-[#1a1a1a] anim-fade-in">
            {[...BADGES.filter(([l]) => p.level >= l).map(b => b[1]), 'Partner'].map(b => (
              <button
                key={b}
                className="btn-sm"
                onClick={() => run(db.rpc('equip_badge', { p: b }))}
              >
                <Award className="h-3.5 w-3.5 text-amber-500" />
                {b}
              </button>
            ))}
          </div>
        )}

        {/* 3-Column Stats (Posts / Followers / Following) */}
        <div className="grid grid-cols-3 gap-2 border-y border-[#efefef] py-3 dark:border-[#262626]">
          <div>
            <p className="text-lg font-bold text-black tabular-nums dark:text-white">{p.posts}</p>
            <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">Posts</p>
          </div>
          {['followers', 'following'].map(k => (
            <button
              key={k}
              disabled={!p.mutual}
              className="cursor-pointer disabled:cursor-default"
              onClick={async () =>
                setList(
                  (await db.rpc('follow_list', { p_id: id, p_following: k === 'following' })).data
                )
              }
            >
              <p className="text-lg font-bold text-black tabular-nums dark:text-white">{p[k]}</p>
              <p className="text-xs capitalize text-[#737373] dark:text-[#a8a8a8]">{k}</p>
            </button>
          ))}
        </div>

        {list?.length > 0 && (
          <div className="space-y-1 rounded-xl border border-[#dbdbdb] bg-[#fafafa] p-3 text-left dark:border-[#262626] dark:bg-[#1a1a1a]">
            {list.map(u => (
              <p key={u.id} className="text-sm text-black dark:text-white">
                {u.name}
              </p>
            ))}
          </div>
        )}

        {/* Primary Action Buttons */}
        {own ? (
          <div className="space-y-2">
            <button className="btn-ghost w-full" onClick={() => setEdit(true)}>
              Edit Profile
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                className="btn-sm min-h-[40px]"
                onClick={() => {
                  navigator.clipboard?.writeText(`${location.origin}/?ref=${p.uid}`)
                  setMsg('Invite link copied')
                }}
              >
                <Copy className="h-3.5 w-3.5" />
                Copy Invite
              </button>
              <button
                className="btn-danger min-h-[40px] py-1.5 text-xs"
                onClick={() => db.auth.signOut()}
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5 text-left">
            <div className="flex flex-wrap justify-center gap-2">
              <button
                className={p.follow == null ? 'btn-gold-sm' : 'btn-sm'}
                disabled={p.follow != null}
                onClick={() => run(db.from('follows').insert({ followee: id }))}
              >
                <UserPlus className="h-3.5 w-3.5" />
                {p.follow == null ? 'Follow' : p.follow ? 'Following' : 'Requested'}
              </button>
              {!p.locked && chat && (
                <button className="btn-sm" onClick={() => chat(p)}>
                  <MessageSquare className="h-3.5 w-3.5" />
                  Message
                </button>
              )}
              <button className="btn-sm" onClick={() => setReportOpen(v => !v)}>
                <Flag className="h-3.5 w-3.5" />
                Report
              </button>
              <button className="btn-sm" onClick={() => setBlockConfirm(v => !v)}>
                <Ban className="h-3.5 w-3.5" />
                Block
              </button>
              <button
                className="btn-sm"
                onClick={() => run(db.from('blocks').delete().eq('blocked', id))}
              >
                <ShieldOff className="h-3.5 w-3.5" />
                Unblock
              </button>
            </div>
            {reportOpen && (
              <div className="flex gap-2">
                <input
                  className="field"
                  placeholder="What happened?"
                  value={reportText}
                  onChange={e => setReportText(e.target.value)}
                />
                <button
                  className="btn-gold-sm min-h-[44px] shrink-0 px-4"
                  disabled={!reportText.trim()}
                  onClick={async () => {
                    await run(db.from('reports').insert({ target: id, reason: reportText.trim() }))
                    setReportText('')
                    setReportOpen(false)
                  }}
                >
                  Send
                </button>
              </div>
            )}
            {blockConfirm && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-700 dark:text-rose-200">
                <span>Block this user?</span>
                <div className="flex gap-2">
                  <button
                    className="btn-danger min-h-[34px] px-3 py-1 text-xs"
                    onClick={async () => {
                      await run(db.from('blocks').insert({ blocked: id }))
                      setBlockConfirm(false)
                    }}
                  >
                    Confirm
                  </button>
                  <button className="btn-sm" onClick={() => setBlockConfirm(false)}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Bio & Location */}
        {p.locked ? (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-[#dbdbdb] bg-[#fafafa] p-3 text-sm text-[#737373] dark:border-[#262626] dark:bg-[#1a1a1a] dark:text-[#a8a8a8]">
            <Lock className="h-4 w-4" />
            This account is private
          </div>
        ) : (
          <div className="space-y-1.5 text-left text-sm">
            {p.bio && (
              <p className="whitespace-pre-wrap leading-relaxed text-black dark:text-white">
                {p.bio}
              </p>
            )}
            {(flag || p.state) && (
              <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">
                {flag} {p.state}
              </p>
            )}
            {p.link && p.link.startsWith('https://') && (
              <a
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0095f6] hover:underline"
                href={p.link}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {p.link}
              </a>
            )}
          </div>
        )}

        {/* Equipped Entrance & Frame Video Preview */}
        {!p.locked && (entryBadge || frameBadge) && (
          <div className="flex flex-wrap gap-4 border-t border-[#efefef] pt-4 text-left dark:border-[#262626]">
            {entryBadge && (
              <ShowcaseTile title="Entrance" videoKey={`entry_${entryBadge}`} badge={entryBadge} />
            )}
            {frameBadge && (
              <ShowcaseTile title="Frame" videoKey={`frame_${frameBadge}`} badge={frameBadge} />
            )}
          </div>
        )}

        {/* Clean Appearance Settings (Dark/Light Mode + Theme Video FX) */}
        {own && toggleTheme && (
          <div className="grid grid-cols-2 gap-2 border-t border-[#efefef] pt-4 dark:border-[#262626]">
            <button className="btn-sm min-h-[40px]" onClick={toggleTheme}>
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            </button>
            {toggleThemeFx && (
              <button className="btn-sm min-h-[40px]" onClick={toggleThemeFx}>
                <Sparkles className="h-3.5 w-3.5 text-[#0095f6]" />
                {themeFx ? 'Theme FX: ON' : 'Theme FX: OFF'}
              </button>
            )}
          </div>
        )}
      </div>

      <p
        role="alert"
        className={msg === 'Invite link copied' || msg === 'UID copied' ? 'ms-status' : 'ms-alert'}
      >
        {msg}
      </p>

      {/* Posts Grid */}
      {posts.length === 0 && !p.locked && (
        <div className="ms-empty">
          <div className="ms-empty-icon">
            <ImagePlus className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm font-semibold text-black dark:text-white">No posts yet</p>
            <p className="mt-0.5 text-xs text-[#737373] dark:text-[#a8a8a8]">
              {own ? 'Tap + below to share your first post' : 'No photos shared yet'}
            </p>
          </div>
        </div>
      )}
      {posts.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {posts.map(x => {
            const liked = x.likes?.some(l => l.user_id === me.id)
            return (
              <article key={x.id} className="ms-glass overflow-hidden">
                <img
                  src={x.image}
                  alt={x.caption || 'Post'}
                  loading="lazy"
                  className="aspect-square w-full object-cover"
                />
                <div className="space-y-2 p-3.5">
                  {x.caption && <p className="text-sm text-black dark:text-white">{x.caption}</p>}
                  <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                    <button
                      className={`inline-flex cursor-pointer items-center gap-1 transition-transform active:scale-90 ${
                        liked ? 'text-rose-500' : 'text-[#737373] hover:text-black dark:text-[#a8a8a8] dark:hover:text-white'
                      }`}
                      onClick={() =>
                        run(
                          liked
                            ? db.from('likes').delete().match({ post_id: x.id, user_id: me.id })
                            : db.from('likes').insert({ post_id: x.id })
                        )
                      }
                    >
                      <Heart className={`h-4 w-4 ${liked ? 'fill-current' : ''}`} />
                      <span className="tabular-nums">{x.likes?.length || 0}</span>
                    </button>
                    <button
                      className="cursor-pointer text-[#737373] hover:text-black dark:text-[#a8a8a8] dark:hover:text-white"
                      onClick={() => setCommentPostId(commentPostId === x.id ? undefined : x.id)}
                    >
                      Comment
                    </button>
                    {!own && (
                      <button
                        className="ml-auto cursor-pointer text-[#737373] hover:text-rose-500 dark:text-[#a8a8a8]"
                        onClick={() => run(db.from('reports').insert({ target: id, reason: `Post ${x.id}` }))}
                      >
                        Report
                      </button>
                    )}
                  </div>
                  {commentPostId === x.id && (
                    <div className="flex gap-1.5">
                      <input
                        className="field min-h-[38px] py-1.5 text-xs"
                        placeholder="Write a comment..."
                        maxLength={300}
                        value={commentText}
                        onChange={e => setCommentText(e.target.value)}
                      />
                      <button
                        className="btn-gold-sm shrink-0"
                        disabled={!commentText.trim()}
                        onClick={async () => {
                          await run(db.from('comments').insert({ post_id: x.id, text: commentText.trim() }))
                          setCommentText('')
                          setCommentPostId(undefined)
                        }}
                      >
                        Post
                      </button>
                    </div>
                  )}
                  {x.comments?.length > 0 && (
                    <div className="space-y-1 border-t border-[#efefef] pt-2 dark:border-[#262626]">
                      {x.comments.map(c => (
                        <p key={c.id} className="text-xs text-black dark:text-white">
                          <span className="mr-1 font-semibold">{c.c?.name || 'User'}</span>
                          <span className="text-[#737373] dark:text-[#a8a8a8]">{c.text}</span>
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

function Edit({ me, close }) {
  const [f, set] = useState({
    name: me.name,
    gender: me.gender,
    bio: me.bio || '',
    country: me.country || 'IN',
    state: me.state || '',
    is_private: me.is_private,
    avatar_url: me.avatar_url,
    banner_url: me.banner_url,
    link: me.link || '',
  })
  const [dob, setDob] = useState('')
  const [isVip, setVip] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    db.from('profile_private')
      .select('dob')
      .single()
      .then(({ data }) => setDob(data?.dob || ''))
    db.from('vip')
      .select('plan')
      .gt('expires_at', new Date().toISOString())
      .then(({ data }) => setVip(!!data?.length))
  }, [])

  const bind = k => ({
    className: 'field',
    value: f[k] || '',
    onChange: e => set({ ...f, [k]: e.target.value }),
  })

  const pic = k => async e => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const u = await upload(file)
      set(v => ({ ...v, [k]: u }))
    } catch (x) {
      setMsg(x.message)
    }
  }

  const save = async () => {
    const body = { ...f, link: f.link || null }
    if (!isVip) {
      delete body.link
      delete body.banner_url
    }
    const { error } = await db.from('profiles').update(body).eq('id', me.id)
    if (error) return setMsg(error.message)
    if (dob) await db.from('profile_private').update({ dob }).eq('id', me.id)
    close()
  }

  return (
    <div className="ms-glass space-y-4 p-5 anim-fade-up">
      <div className="flex items-center justify-between border-b border-[#dbdbdb] pb-3 dark:border-[#262626]">
        <h2 className="text-base font-semibold text-black dark:text-white">Edit Profile</h2>
        <button className="btn-sm" onClick={close}>
          Cancel
        </button>
      </div>
      <label className="group mx-auto flex w-fit cursor-pointer flex-col items-center gap-2 py-1">
        <span className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-[#dbdbdb] bg-[#efefef] dark:border-[#262626] dark:bg-[#1a1a1a]">
          <img
            src={f.avatar_url || '/logo.png'}
            alt="Profile avatar"
            className="h-full w-full object-cover"
          />
          <span className="absolute bottom-1 right-1 flex h-8 w-8 items-center justify-center rounded-full bg-[#0095f6] text-white shadow">
            <Camera className="h-3.5 w-3.5" />
          </span>
        </span>
        <span className="text-xs font-semibold text-[#0095f6]">Change profile photo</span>
        <input type="file" accept="image/*" className="sr-only" onChange={pic('avatar_url')} />
      </label>
      <input {...bind('name')} aria-label="Name" placeholder="Display name" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <select {...bind('gender')} aria-label="Gender">
          <option value="male">Male</option>
          <option value="female">Female</option>
          <option value="none">None</option>
        </select>
        <input
          type="date"
          aria-label="Date of birth"
          className="field"
          value={dob}
          onChange={e => setDob(e.target.value)}
        />
      </div>
      <textarea {...bind('bio')} aria-label="Bio" placeholder="Bio" maxLength={150} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <select
          {...bind('country')}
          aria-label="Country"
          onChange={e => set({ ...f, country: e.target.value, state: '' })}
        >
          {Country.getAllCountries().map(c => (
            <option key={c.isoCode} value={c.isoCode}>
              {c.flag} {c.name}
            </option>
          ))}
        </select>
        <select {...bind('state')} aria-label="State">
          <option value="">Select state</option>
          {State.getStatesOfCountry(f.country).map(s => (
            <option key={s.isoCode}>{s.name}</option>
          ))}
        </select>
      </div>
      <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#dbdbdb] bg-[#fafafa] px-4 py-3 text-sm text-black dark:border-[#262626] dark:bg-[#1a1a1a] dark:text-white">
        <span className="flex items-center gap-2 font-medium">
          <Lock className="h-4 w-4 text-[#0095f6]" />
          Private account
        </span>
        <input
          type="checkbox"
          checked={f.is_private}
          onChange={e => set({ ...f, is_private: e.target.checked })}
          className="h-4 w-4 accent-[#0095f6]"
        />
      </label>
      {isVip ? (
        <div className="space-y-3">
          <label className="ms-upload-zone">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0095f6]/12 text-[#0095f6]">
              <ImagePlus className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-black dark:text-white">VIP Profile Banner</p>
              <p className="truncate text-xs text-[#737373] dark:text-[#a8a8a8]">
                {f.banner_url ? 'Tap to replace banner image' : 'Tap to upload a wide cover photo'}
              </p>
            </div>
            <input type="file" accept="image/*" className="sr-only" onChange={pic('banner_url')} />
          </label>
          <input {...bind('link')} placeholder="https://your-link" />
        </div>
      ) : (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#dbdbdb] bg-[#fafafa] px-4 py-3 text-xs text-[#737373] dark:border-[#262626] dark:bg-[#1a1a1a] dark:text-[#a8a8a8]">
          <Lock className="h-4 w-4 shrink-0" />
          <span>Banner and custom link unlock with active VIP</span>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button className="btn" onClick={save}>
          Save Changes
        </button>
        <button className="btn-ghost" onClick={close}>
          Cancel
        </button>
      </div>
      <p role="alert" className="ms-alert">
        {msg}
      </p>
    </div>
  )
}
