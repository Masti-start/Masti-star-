import React, { useEffect, useState } from 'react'
import {
  ArrowLeft,
  Award,
  Ban,
  Camera,
  Copy,
  ExternalLink,
  Flag,
  Heart,
  ImagePlus,
  Lock,
  LogOut,
  MessageSquare,
  Pencil,
  ShieldOff,
  Sparkles,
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
      <p className="font-display text-sm font-bold text-white ms-text-crisp">{title}</p>
      <div className="relative h-28 w-24 overflow-hidden rounded-2xl border border-white/15 bg-[#0e061e] shadow-lg">
        <video
          src={src}
          muted
          loop
          autoPlay
          playsInline
          preload="metadata"
          className="h-full w-full object-contain mix-blend-screen"
        />
        <span className="absolute inset-x-1.5 bottom-1.5 truncate rounded-full bg-black/60 px-1.5 py-0.5 text-center font-mono text-[9px] font-bold text-amber-200 backdrop-blur-sm">
          {badge}
        </span>
      </div>
    </div>
  )
}

export default function Profile({ me, id, close, chat, done }) {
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
      <div className="ms-glass space-y-4 p-5">
        <div className="ms-skeleton h-32 w-full rounded-2xl" />
        <div className="flex items-center gap-4">
          <div className="ms-skeleton h-20 w-20 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="ms-skeleton h-5 w-32" />
            <div className="ms-skeleton h-4 w-48" />
          </div>
        </div>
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
      {/* Banner + Avatar + Back/Edit Floating Bar (matching Screenshot 1) */}
      <div className="ms-glass overflow-visible">
        <div className="relative h-32 w-full overflow-hidden rounded-t-2xl">
          {p.banner ? (
            <img src={p.banner} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-[#6d28d9]/80 via-[#a21caf]/65 to-[#f59e0b]/45" />
          )}
          <div className="absolute inset-x-3 top-3 flex items-center justify-between">
            {close ? (
              <button
                aria-label="Back"
                onClick={close}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition-transform active:scale-90"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            ) : (
              <span />
            )}
            {own && (
              <button
                onClick={() => setEdit(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-black/45 px-3.5 py-1.5 font-display text-xs font-bold text-white backdrop-blur-md transition-transform hover:bg-black/60 active:scale-95"
              >
                <Pencil className="h-3.5 w-3.5 text-amber-300" />
                Edit
              </button>
            )}
          </div>
        </div>

        <div className="space-y-4 p-5 pt-0 overflow-visible">
          {/* Overlapping Big Avatar with Unclipped Giant Frame */}
          <div className="-mt-12 flex items-end justify-between gap-3 overflow-visible">
            <div className="relative h-24 w-24 shrink-0 overflow-visible">
              <img
                src={p.avatar || '/logo.png'}
                alt={p.name}
                className="relative z-0 h-24 w-24 rounded-full border-4 border-[#150b2b] object-cover ring-2 ring-amber-300/80 shadow-xl"
              />
              <Frame badge={frameBadge} scale="scale-[1.9]" />
            </div>
            <button
              className="btn-gold-sm mb-1 rounded-full"
              disabled={!own}
              onClick={() => setBadges(!badges)}
            >
              <Award className="h-3.5 w-3.5" />
              {p.badge}
            </button>
          </div>

          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-extrabold text-white ms-text-crisp">
              {p.name}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-2.5 py-0.5 font-display font-bold text-black">
                Lv.{p.level}
              </span>
              {p.room_level > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/35 px-2.5 py-0.5 font-mono font-bold text-violet-200">
                  Room Lv.{p.room_level}
                </span>
              )}
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(String(p.uid))
                  setMsg('UID copied')
                }}
                className="inline-flex cursor-pointer items-center gap-1 font-mono text-white/80 hover:text-amber-300"
              >
                ID: {p.uid}
                <Copy className="h-3 w-3" />
              </button>
              {flag && <span className="text-base leading-none">{flag}</span>}
            </div>
          </div>

          {badges && (
            <div className="flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-3 anim-fade-in">
              {[...BADGES.filter(([l]) => p.level >= l).map(b => b[1]), 'Partner'].map(b => (
                <button
                  key={b}
                  className="btn-sm rounded-full"
                  onClick={() => run(db.rpc('equip_badge', { p: b }))}
                >
                  {b}
                </button>
              ))}
            </div>
          )}

          {p.locked ? (
            <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.04] p-3 text-sm text-slate-300">
              <Lock className="h-4 w-4 text-amber-300" />
              This account is private
            </div>
          ) : (
            <div className="space-y-3">
              {p.bio && (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-white/90">
                  {p.bio}
                </p>
              )}
              {p.state && (
                <p className="text-xs font-medium text-white/65">
                  {flag} {p.state}
                </p>
              )}
              {p.link && p.link.startsWith('https://') && (
                <a
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:underline"
                  href={p.link}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {p.link}
                </a>
              )}

              {/* Inline Stats Row (Following · Followers · Posts) */}
              <div className="flex items-center gap-5 border-y border-white/10 py-3">
                {['following', 'followers'].map(k => (
                  <button
                    key={k}
                    disabled={!p.mutual}
                    className="flex cursor-pointer items-baseline gap-1.5 text-sm disabled:cursor-default"
                    onClick={async () =>
                      setList(
                        (await db.rpc('follow_list', { p_id: id, p_following: k === 'following' })).data
                      )
                    }
                  >
                    <span className="text-white/60 capitalize">{k}</span>
                    <span className="font-display text-base font-extrabold text-white tabular-nums">
                      {p[k]}
                    </span>
                  </button>
                ))}
                <div className="flex items-baseline gap-1.5 text-sm">
                  <span className="text-white/60">Posts</span>
                  <span className="font-display text-base font-extrabold text-white tabular-nums">
                    {p.posts}
                  </span>
                </div>
              </div>

              {list?.length > 0 && (
                <div className="space-y-1 rounded-xl border border-white/10 bg-white/[0.04] p-3">
                  {list.map(u => (
                    <p key={u.id} className="text-sm text-white">
                      {u.name}
                    </p>
                  ))}
                </div>
              )}

              {/* Equipped Entrance & Frame Live Video Preview Showcase (matching Screenshot 1) */}
              {(entryBadge || frameBadge) && (
                <div className="flex flex-wrap gap-4 pt-1">
                  {entryBadge && (
                    <ShowcaseTile title="Entrance" videoKey={`entry_${entryBadge}`} badge={entryBadge} />
                  )}
                  {frameBadge && (
                    <ShowcaseTile title="Frame" videoKey={`frame_${frameBadge}`} badge={frameBadge} />
                  )}
                </div>
              )}
            </div>
          )}

          {own ? (
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                className="btn rounded-full"
                onClick={() => {
                  navigator.clipboard?.writeText(`${location.origin}/?ref=${p.uid}`)
                  setMsg('Invite link copied')
                }}
              >
                <Copy className="h-4 w-4" />
                Copy Invite
              </button>
              <button className="btn-ghost rounded-full" onClick={() => db.auth.signOut()}>
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-2">
                <button
                  className={p.follow == null ? 'btn-gold-sm rounded-full' : 'btn-sm rounded-full'}
                  disabled={p.follow != null}
                  onClick={() => run(db.from('follows').insert({ followee: id }))}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  {p.follow == null ? 'Follow' : p.follow ? 'Following' : 'Requested'}
                </button>
                {!p.locked && chat && (
                  <button className="btn-sm rounded-full" onClick={() => chat(p)}>
                    <MessageSquare className="h-3.5 w-3.5" />
                    Message
                  </button>
                )}
                <button className="btn-sm rounded-full" onClick={() => setReportOpen(v => !v)}>
                  <Flag className="h-3.5 w-3.5" />
                  Report
                </button>
                <button className="btn-sm rounded-full" onClick={() => setBlockConfirm(v => !v)}>
                  <Ban className="h-3.5 w-3.5" />
                  Block
                </button>
                <button
                  className="btn-sm rounded-full"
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
                    className="btn-gold-sm min-h-[46px] shrink-0 px-4"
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
                <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-400/25 bg-rose-500/10 p-3 text-sm text-rose-100">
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
        </div>
      </div>

      <p
        role="alert"
        className={msg === 'Invite link copied' || msg === 'UID copied' ? 'ms-status' : 'ms-alert'}
      >
        {msg}
      </p>

      {/* Posts Grid */}
      {posts.length === 0 && !p.locked && (
        <div className="ms-empty anim-fade-in">
          <div className="ms-empty-icon">
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <p className="font-display text-sm font-bold text-white">No posts yet</p>
            <p className="mt-0.5 text-xs text-white/55">
              {own ? 'Share your first moment from the Home screen' : 'This profile has no posts yet'}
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
                <div className="space-y-2.5 p-3.5">
                  {x.caption && <p className="text-sm text-slate-100">{x.caption}</p>}
                  <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                    <button
                      className={`inline-flex cursor-pointer items-center gap-1 transition-transform active:scale-90 ${
                        liked ? 'text-rose-400' : 'text-slate-300 hover:text-white'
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
                      className="cursor-pointer text-slate-300 hover:text-white"
                      onClick={() => setCommentPostId(commentPostId === x.id ? undefined : x.id)}
                    >
                      Comment
                    </button>
                    {!own && (
                      <button
                        className="ml-auto cursor-pointer text-slate-400 hover:text-rose-300"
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
                    <div className="space-y-1 border-t border-white/[0.06] pt-2">
                      {x.comments.map(c => (
                        <p key={c.id} className="text-xs text-slate-200">
                          <span className="mr-1 font-bold text-amber-300">{c.c?.name || 'User'}</span>
                          {c.text}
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
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <h2 className="font-display text-lg font-bold text-white">Edit Profile</h2>
        <button className="btn-sm rounded-full" onClick={close}>
          Cancel
        </button>
      </div>
      <label className="group mx-auto flex w-fit cursor-pointer flex-col items-center gap-2 py-1">
        <span className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-amber-400/60 bg-[#0b071d]/80 shadow-lg shadow-amber-500/20 transition-transform duration-150 group-hover:scale-105 group-active:scale-95">
          <img
            src={f.avatar_url || '/logo.png'}
            alt="Profile avatar"
            className="h-full w-full object-cover"
          />
          <span className="absolute bottom-1 right-1 flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-amber-500 text-black shadow-md">
            <Camera className="h-3.5 w-3.5" />
          </span>
        </span>
        <span className="text-xs font-semibold text-amber-300">Change profile photo</span>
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
      <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white transition-colors hover:bg-white/[0.08]">
        <span className="flex items-center gap-2 font-medium">
          <Lock className="h-4 w-4 text-amber-400" />
          Private account
        </span>
        <input
          type="checkbox"
          checked={f.is_private}
          onChange={e => set({ ...f, is_private: e.target.checked })}
          className="h-4 w-4 accent-amber-400"
        />
      </label>
      {isVip ? (
        <div className="space-y-3">
          <label className="ms-upload-zone">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
              <ImagePlus className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-sm font-bold text-amber-200">VIP Profile Banner</p>
              <p className="truncate text-xs text-white/55">
                {f.banner_url ? 'Tap to replace banner image' : 'Tap to upload a wide cover photo'}
              </p>
            </div>
            <input type="file" accept="image/*" className="sr-only" onChange={pic('banner_url')} />
          </label>
          <input {...bind('link')} placeholder="https://your-link" />
        </div>
      ) : (
        <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-xs text-white/60">
          <Lock className="h-4 w-4 shrink-0 text-amber-400/80" />
          <span>Banner and custom link unlock with active VIP</span>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2.5">
        <button className="btn rounded-full" onClick={save}>
          Save changes
        </button>
        <button className="btn-ghost rounded-full" onClick={close}>
          Cancel
        </button>
      </div>
      <p role="alert" className="ms-alert">
        {msg}
      </p>
    </div>
  )
}
