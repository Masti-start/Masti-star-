import React, { useEffect, useState } from 'react'
import { Country, State } from 'country-state-city'
import { db } from './supabase'
import { Frame } from './media'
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

  if (!p) return <p>Loading…</p>
  if (edit)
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

  const flag = Country.getCountryByCode(p.country || '')?.flag

  return (
    <div className="space-y-3">
      {close && <button onClick={close}>Back</button>}
      {p.banner && <img src={p.banner} alt="" className="h-28 w-full rounded-xl object-cover" />}
      <div className="relative h-20 w-20">
        <img
          src={p.avatar || '/logo.png'}
          alt=""
          className="h-20 w-20 rounded-full object-cover"
        />
        <Frame badge={p.frame} />
      </div>
      <h2 className="text-xl font-bold">
        {p.name}{' '}
        {own && (
          <button aria-label="Edit profile" onClick={() => setEdit(true)}>
            ✏️
          </button>
        )}
      </h2>
      <p>
        UID {p.uid}, Lv {p.level}
        {p.room_level ? `, Room Lv ${p.room_level}` : ''}
      </p>
      <button
        className="rounded-full bg-[#ffc52e] px-3 text-[#2a0a45]"
        disabled={!own}
        onClick={() => setBadges(!badges)}
      >
        {p.badge}
      </button>
      {badges && (
        <div className="flex flex-wrap gap-2">
          {[...BADGES.filter(([l]) => p.level >= l).map(b => b[1]), 'Partner'].map(b => (
            <button key={b} className="underline" onClick={() => run(db.rpc('equip_badge', { p: b }))}>
              {b}
            </button>
          ))}
        </div>
      )}
      {p.locked ? (
        <p>This account is private</p>
      ) : (
        <>
          <p>
            {flag} {p.state}
          </p>
          <p className="whitespace-pre-wrap">{p.bio}</p>
          {p.link && p.link.startsWith('https://') && (
            <a className="underline" href={p.link} target="_blank" rel="noopener noreferrer">
              {p.link}
            </a>
          )}
          <div className="flex gap-4">
            <span>{p.posts} posts</span>
            {['followers', 'following'].map(k => (
              <button
                key={k}
                disabled={!p.mutual}
                onClick={async () =>
                  setList(
                    (await db.rpc('follow_list', { p_id: id, p_following: k === 'following' })).data
                  )
                }
              >
                {p[k]} {k}
              </button>
            ))}
          </div>
          {list?.map(u => (
            <p key={u.id}>{u.name}</p>
          ))}
        </>
      )}
      {own ? (
        <>
          <button
            className="btn"
            onClick={() => {
              navigator.clipboard?.writeText(`${location.origin}/?ref=${p.uid}`)
              setMsg('Invite link copied')
            }}
          >
            Copy invite link
          </button>
          <button className="btn" onClick={() => db.auth.signOut()}>
            Sign out
          </button>
        </>
      ) : (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-4">
            <button
              className="underline"
              disabled={p.follow != null}
              onClick={() => run(db.from('follows').insert({ followee: id }))}
            >
              {p.follow == null ? 'Follow +' : p.follow ? 'Following' : 'Requested'}
            </button>
            {!p.locked && chat && (
              <button className="underline" onClick={() => chat(p)}>
                Message
              </button>
            )}
            <button className="underline" onClick={() => setReportOpen(v => !v)}>
              Report
            </button>
            <button className="underline" onClick={() => setBlockConfirm(v => !v)}>
              Block
            </button>
            <button
              className="underline"
              onClick={() => run(db.from('blocks').delete().eq('blocked', id))}
            >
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
                className="rounded-xl bg-white/20 px-4"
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
            <div className="flex items-center gap-3 rounded-xl bg-white/10 p-2 text-sm">
              <span>Block this user?</span>
              <button
                className="underline"
                onClick={async () => {
                  await run(db.from('blocks').insert({ blocked: id }))
                  setBlockConfirm(false)
                }}
              >
                Confirm
              </button>
              <button onClick={() => setBlockConfirm(false)}>Cancel</button>
            </div>
          )}
        </div>
      )}
      <p role="alert">{msg}</p>
      <div className="grid grid-cols-2 gap-2">
        {posts.map(x => {
          const liked = x.likes?.some(l => l.user_id === me.id)
          return (
            <article key={x.id}>
              <img
                src={x.image}
                alt={x.caption || 'Post'}
                loading="lazy"
                className="aspect-square w-full object-cover"
              />
              <p>{x.caption}</p>
              <button
                className="mr-3"
                onClick={() =>
                  run(
                    liked
                      ? db.from('likes').delete().match({ post_id: x.id, user_id: me.id })
                      : db.from('likes').insert({ post_id: x.id })
                  )
                }
              >
                {liked ? '♥' : '♡'} {x.likes?.length || 0}
              </button>
              <button onClick={() => setCommentPostId(commentPostId === x.id ? undefined : x.id)}>
                Comment
              </button>
              {!own && (
                <button
                  className="ml-3"
                  onClick={() => run(db.from('reports').insert({ target: id, reason: `Post ${x.id}` }))}
                >
                  Report
                </button>
              )}
              {commentPostId === x.id && (
                <div className="mt-1 flex gap-1">
                  <input
                    className="field py-1 text-xs"
                    placeholder="Comment"
                    maxLength={300}
                    value={commentText}
                    onChange={e => setCommentText(e.target.value)}
                  />
                  <button
                    className="rounded bg-white/20 px-2 text-xs"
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
              {x.comments?.map(c => (
                <p key={c.id} className="text-sm">
                  <b>{c.c?.name || 'User'}</b> {c.text}
                </p>
              ))}
            </article>
          )
        })}
      </div>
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
    <div className="space-y-3">
      <label className="block">
        Photo
        <input type="file" accept="image/*" onChange={pic('avatar_url')} />
      </label>
      <input {...bind('name')} aria-label="Name" />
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
      <textarea {...bind('bio')} aria-label="Bio" maxLength={150} />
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
      <label className="block">
        <input
          type="checkbox"
          checked={f.is_private}
          onChange={e => set({ ...f, is_private: e.target.checked })}
        />{' '}
        Private account
      </label>
      {isVip ? (
        <>
          <label className="block">
            Banner
            <input type="file" accept="image/*" onChange={pic('banner_url')} />
          </label>
          <input {...bind('link')} placeholder="https://your-link" />
        </>
      ) : (
        <p>Banner and link unlock with VIP</p>
      )}
      <button className="btn" onClick={save}>
        Save changes
      </button>
      <button onClick={close}>Cancel</button>
      <p role="alert">{msg}</p>
    </div>
  )
}
