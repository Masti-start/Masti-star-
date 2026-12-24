import React from 'react'

/* 3D Pastel Clay-Style Icons matching the playful Party BD / Masti Star game world */

export function Home3D({ active = false, className = 'h-7 w-7' }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="h-roof" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={active ? '#fda4af' : '#fbcfe8'} />
          <stop offset="100%" stopColor={active ? '#f472b6' : '#f9a8d4'} />
        </linearGradient>
        <linearGradient id="h-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ecfeff" />
          <stop offset="100%" stopColor={active ? '#99f6e4' : '#ccfbf1'} />
        </linearGradient>
      </defs>
      <path d="M9 22L24 9l15 13v16a5 5 0 0 1-5 5H14a5 5 0 0 1-5-5V22z" fill="url(#h-wall)" />
      <path d="M5 23L22.5 7.6a2.3 2.3 0 0 1 3 0L43 23a2.2 2.2 0 0 1-1.5 3.9H39L24 13.7 9 26.9H6.5A2.2 2.2 0 0 1 5 23z" fill="url(#h-roof)" />
      <rect x="19" y="29" width="10" height="14" rx="5" fill={active ? '#f472b6' : '#f9a8d4'} />
      <path d="M24 21.5c-.6-1.4-2.5-1.5-3.1-.1-.4.9.1 2 1 2.7L24 25.8l2.1-1.7c.9-.7 1.4-1.8 1-2.7-.6-1.4-2.5-1.3-3.1.1z" fill={active ? '#ec4899' : '#f472b6'} />
    </svg>
  )
}

export function Message3D({ active = false, className = 'h-7 w-7' }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="m-mint" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={active ? '#99f6e4' : '#ccfbf1'} />
          <stop offset="100%" stopColor={active ? '#2dd4bf' : '#7dd3c8'} />
        </linearGradient>
        <linearGradient id="m-pink" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fbcfe8" />
          <stop offset="100%" stopColor={active ? '#ec4899' : '#f472b6'} />
        </linearGradient>
      </defs>
      <path d="M20 11c9 0 16 5.4 16 12s-7 12-16 12c-2.6 0-5-.4-7.2-1.3L6 37l2.2-6C6.2 28.8 5 26 5 23c0-6.6 6.7-12 15-12z" fill="url(#m-mint)" />
      <circle cx="15" cy="23" r="2.2" fill="#fff" />
      <circle cx="21" cy="23" r="2.2" fill="#fff" />
      <circle cx="27" cy="23" r="2.2" fill="#fff" />
      <path d="M32 23c6 0 11 3.6 11 8.2 0 2-.9 3.8-2.4 5.2l1.2 4.1-4.2-2c-1.7.6-3.6.9-5.6.9-6 0-11-3.6-11-8.2S26 23 32 23z" fill="url(#m-pink)" opacity="0.95" />
    </svg>
  )
}

export function Games3D({ active = false, className = 'h-7 w-7' }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="g-body" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={active ? '#c4b5fd' : '#ddd6fe'} />
          <stop offset="100%" stopColor={active ? '#8b5cf6' : '#a78bfa'} />
        </linearGradient>
      </defs>
      <rect x="6" y="14" width="36" height="22" rx="11" fill="url(#g-body)" />
      <rect x="13" y="23" width="8" height="3.2" rx="1.6" fill="#fff" />
      <rect x="15.4" y="20.6" width="3.2" height="8" rx="1.6" fill="#fff" />
      <circle cx="31" cy="22" r="2.4" fill="#fde047" />
      <circle cx="35.5" cy="26.5" r="2.4" fill="#f9a8d4" />
      <circle cx="26.8" cy="26.5" r="2.4" fill="#6ee7b7" />
      <circle cx="24" cy="11" r="2.8" fill={active ? '#fbbf24' : '#fde68a'} />
    </svg>
  )
}

export function Profile3D({ active = false, className = 'h-7 w-7' }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="p-head" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fbcfe8" />
          <stop offset="100%" stopColor={active ? '#ec4899' : '#f472b6'} />
        </linearGradient>
        <linearGradient id="p-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={active ? '#99f6e4' : '#ccfbf1'} />
          <stop offset="100%" stopColor={active ? '#2dd4bf' : '#5eead4'} />
        </linearGradient>
      </defs>
      <circle cx="24" cy="15.5" r="8.5" fill="url(#p-head)" />
      <path d="M9 39c0-7.7 6.7-13 15-13s15 5.3 15 13a4 4 0 0 1-4 4H13a4 4 0 0 1-4-4z" fill="url(#p-body)" />
      <path d="M24 31.3l1.1 2.2 2.4.4-1.7 1.7.4 2.4L24 36.8 21.8 38l.4-2.4-1.7-1.7 2.4-.4L24 31.3z" fill="#fff" />
    </svg>
  )
}

export function Wallet3D({ className = 'h-11 w-11' }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden="true">
      <rect x="6" y="14" width="42" height="30" rx="10" fill="#f9a8d4" />
      <rect x="6" y="18" width="42" height="26" rx="10" fill="#f472b6" />
      <rect x="8" y="10" width="32" height="10" rx="5" fill="#fbcfe8" />
      <rect x="31" y="25" width="20" height="12" rx="6" fill="#fbcfe8" />
      <circle cx="38" cy="31" r="3.4" fill="#5eead4" />
    </svg>
  )
}

export function CoinSeller3D({ className = 'h-11 w-11' }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden="true">
      <path d="M12 22h32v18a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6V22z" fill="#f0fdf4" />
      <path d="M8 20l5-10h30l5 10c0 3.3-2.5 6-5.5 6s-5.5-2.7-5.5-6c0 3.3-2.5 6-5.5 6S26 23.3 26 20c0 3.3-2.5 6-5.5 6S15 23.3 15 20c0 3.3-2.5 6-5.5 6S8 23.3 8 20z" fill="#5eead4" />
      <circle cx="24" cy="35" r="7.5" fill="#f9a8d4" stroke="#ec4899" strokeWidth="1.5" />
      <circle cx="34" cy="38" r="7" fill="#fbcfe8" stroke="#ec4899" strokeWidth="1.5" />
      <circle cx="24" cy="35" r="2.6" fill="#fff" />
      <circle cx="34" cy="38" r="2.4" fill="#fff" />
    </svg>
  )
}

export function Invite3D({ className = 'h-11 w-11' }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden="true">
      <rect x="8" y="14" width="36" height="26" rx="7" fill="#e6fffa" stroke="#99f6e4" strokeWidth="1.5" />
      <path d="M10 17l16 13L42 17" fill="#5eead4" opacity="0.85" />
      <circle cx="42" cy="36" r="9" fill="#f472b6" />
      <path d="M42 31.5v9M37.5 36h9" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

export function Medal3D({ className = 'h-11 w-11' }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden="true">
      <path d="M18 8h8l4 16h-8L18 8z" fill="#5eead4" />
      <path d="M38 8h-8l-4 16h8L38 8z" fill="#2dd4bf" />
      <circle cx="28" cy="34" r="14" fill="#f9a8d4" stroke="#f472b6" strokeWidth="2.5" />
      <path d="M28 24.5l2.8 5.7 6.3.9-4.5 4.4 1.1 6.2L28 38.7l-5.7 3 1.1-6.2-4.5-4.4 6.3-.9L28 24.5z" fill="#fff" />
    </svg>
  )
}

export function Svip3D({ className = 'h-11 w-11' }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden="true">
      <polygon points="28,48 10,27 17,16 39,16 46,27" fill="#e9d5ff" />
      <polygon points="28,48 19,27 28,16 37,27" fill="#d8b4fe" />
      <polygon points="10,27 17,16 28,16 19,27" fill="#f5e6ff" />
      <path d="M19 15l3-7 6 4 6-4 3 7H19z" fill="#f472b6" />
      <circle cx="22" cy="7.5" r="2" fill="#f9a8d4" />
      <circle cx="28" cy="10" r="2" fill="#fde047" />
      <circle cx="34" cy="7.5" r="2" fill="#f9a8d4" />
    </svg>
  )
}

export function Level3D({ className = 'h-11 w-11' }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden="true">
      <rect x="8" y="32" width="11" height="16" rx="5.5" fill="#5eead4" />
      <rect x="22" y="24" width="11" height="24" rx="5.5" fill="#c4b5fd" />
      <rect x="36" y="16" width="11" height="32" rx="5.5" fill="#f9a8d4" />
      <path d="M41.5 6l2 4.1 4.5.6-3.2 3.2.8 4.4-4-2.1-4 2.1.8-4.4-3.3-3.2 4.5-.6 2-4.1z" fill="#fef08a" stroke="#f59e0b" strokeWidth="1" />
    </svg>
  )
}

export function Store3D({ className = 'h-11 w-11' }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden="true">
      <rect x="10" y="24" width="36" height="24" rx="8" fill="#fef9c3" />
      <path d="M7 22l4-12h34l4 12a5.5 5.5 0 0 1-10.5 2 5.5 5.5 0 0 1-10.5 0 5.5 5.5 0 0 1-10.5 0A5.5 5.5 0 0 1 7 22z" fill="#f9a8d4" />
      <rect x="22" y="32" width="12" height="16" rx="6" fill="#5eead4" />
      <circle cx="30" cy="40" r="1.8" fill="#fff" />
    </svg>
  )
}

export function Backpack3D({ className = 'h-11 w-11' }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden="true">
      <path d="M21 15a7 7 0 0 1 14 0" fill="none" stroke="#14b8a6" strokeWidth="4.5" strokeLinecap="round" />
      <rect x="11" y="16" width="34" height="32" rx="12" fill="#5eead4" />
      <rect x="15" y="30" width="26" height="14" rx="7" fill="#99f6e4" />
      <path d="M28 33.5c-1-2.2-4.2-2.2-5 0-.6 1.5.2 3.2 1.7 4.2L28 40l3.3-2.3c1.5-1 2.3-2.7 1.7-4.2-.8-2.2-4-2.2-5 0z" fill="#f472b6" />
    </svg>
  )
}

export function Hearts3D({ className = 'h-11 w-11' }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden="true">
      <path d="M36 16c-2.5-4.5-9.5-4-11.2 1-1.7-5-8.7-5.5-11.2-1-2.5 4.6-.2 10.6 5.2 14.5L24.8 35l6-4.5c5.4-3.9 7.7-9.9 5.2-14.5z" fill="#c084fc" opacity="0.85" />
      <path d="M28 24c-2-3.8-8-3.3-9.5.8-1.4-4.1-7.4-4.6-9.4-.8-2.1 3.9-.2 9 4.4 12.4l5 3.8 5-3.8c4.6-3.4 6.5-8.5 4.5-12.4z" fill="#f472b6" />
      <path d="M46 27c-2-3.8-8-3.3-9.5.8-1.4-4.1-7.4-4.6-9.4-.8-2.1 3.9-.2 9 4.4 12.4l5 3.8 5-3.8c4.6-3.4 6.5-8.5 4.5-12.4z" fill="#2dd4bf" />
    </svg>
  )
}

export function ShieldHeart3D({ className = 'h-11 w-11' }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden="true">
      <path d="M28 7l18 7v14c0 11.5-8 19-18 22C18 47 10 39.5 10 28V14l18-7z" fill="#fef3f8" stroke="#f9a8d4" strokeWidth="3" />
      <circle cx="22" cy="24" r="5" fill="#f472b6" />
      <circle cx="34" cy="24" r="5" fill="#f9a8d4" />
      <circle cx="28" cy="34" r="5.5" fill="#5eead4" />
    </svg>
  )
}

export function Trophy3D({ className = 'h-11 w-11' }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden="true">
      <path d="M16 12h24v12c0 8-5.4 14-12 14s-12-6-12-14V12z" fill="#fbbf24" />
      <path d="M16 15H9c0 8 3 12 7 12M40 15h7c0 8-3 12-7 12" fill="none" stroke="#f59e0b" strokeWidth="4" strokeLinecap="round" />
      <rect x="24" y="37" width="8" height="7" fill="#d97706" />
      <rect x="17" y="43" width="22" height="5" rx="2.5" fill="#b45309" />
      <path d="M28 17l1.8 3.6 4 .6-2.9 2.8.7 4L28 26l-3.6 2 .7-4-2.9-2.8 4-.6L28 17z" fill="#fff7ed" />
    </svg>
  )
}

export function GlobeChat3D({ className = 'h-11 w-11' }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden="true">
      <circle cx="26" cy="26" r="17" fill="#ccfbf1" stroke="#5eead4" strokeWidth="2.5" />
      <ellipse cx="26" cy="26" rx="8" ry="17" fill="none" stroke="#5eead4" strokeWidth="2" />
      <path d="M9 26h34M12 17h28M12 35h28" stroke="#5eead4" strokeWidth="1.8" />
      <rect x="26" y="29" width="22" height="15" rx="7.5" fill="#f472b6" />
      <circle cx="33" cy="36.5" r="2" fill="#fff" />
      <circle cx="37" cy="36.5" r="2" fill="#fff" />
      <circle cx="41" cy="36.5" r="2" fill="#fff" />
    </svg>
  )
}

export function Feedback3D({ className = 'h-11 w-11' }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden="true">
      <path d="M10 17a9 9 0 0 1 9-9h18a9 9 0 0 1 9 9v13a9 9 0 0 1-9 9H24l-9 8v-8h4a9 9 0 0 1-9-9V17z" fill="#fbcfe8" />
      <circle cx="21" cy="23.5" r="2.4" fill="#f472b6" />
      <circle cx="28" cy="23.5" r="2.4" fill="#f472b6" />
      <circle cx="35" cy="23.5" r="2.4" fill="#f472b6" />
      <path d="M36 33l9-9 4 4-9 9-5 1 1-5z" fill="#5eead4" />
    </svg>
  )
}

export function Settings3D({ className = 'h-11 w-11' }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden="true">
      <circle cx="28" cy="28" r="15" fill="#5eead4" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map(a => (
        <rect key={a} x="24" y="6" width="8" height="9" rx="3" fill="#5eead4" transform={`rotate(${a} 28 28)`} />
      ))}
      <circle cx="28" cy="28" r="11" fill="#ecfeff" />
      <path d="M28 24.3c-1-2.2-4.2-2.2-5 0-.6 1.5.2 3.2 1.7 4.2L28 31l3.3-2.5c1.5-1 2.3-2.7 1.7-4.2-.8-2.2-4-2.2-5 0z" fill="#f472b6" />
    </svg>
  )
}

/* Message Hub 4-col icons */
export function Support3D({ className = 'h-12 w-12' }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden="true">
      <circle cx="28" cy="28" r="24" fill="#ccfbf1" />
      <path d="M16 30v-3a12 12 0 0 1 24 0v3" fill="none" stroke="#14b8a6" strokeWidth="4.5" strokeLinecap="round" />
      <rect x="13" y="27" width="7" height="12" rx="3.5" fill="#2dd4bf" />
      <rect x="36" y="27" width="7" height="12" rx="3.5" fill="#2dd4bf" />
      <path d="M28 27.3c-1-2-4-2-4.7 0-.5 1.4.2 3 1.5 3.9L28 33.4l3.2-2.2c1.3-.9 2-2.5 1.5-3.9-.7-2-3.7-2-4.7 0z" fill="#f472b6" />
    </svg>
  )
}

export function Assistant3D({ className = 'h-12 w-12' }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden="true">
      <circle cx="28" cy="28" r="24" fill="#fce7f3" />
      <path d="M15 26l19-9v19L15 29v-3z" fill="#f472b6" />
      <ellipse cx="34" cy="26.5" rx="3.5" ry="9.5" fill="#fbcfe8" />
      <rect x="18" y="30" width="5" height="9" rx="2.5" fill="#ec4899" />
    </svg>
  )
}

export function ChatHeart3D({ className = 'h-12 w-12' }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden="true">
      <circle cx="28" cy="28" r="24" fill="#fbcfe8" />
      <path d="M28 14c8.8 0 15 5.4 15 12s-6.2 12-15 12c-2.2 0-4.3-.3-6.2-1l-5.8 3.2 1.7-5.4C14.8 32.6 13 29.5 13 26c0-6.6 6.2-12 15-12z" fill="#fff" />
      <path d="M28 24.5c-1-2.2-4.2-2.2-5 0-.6 1.5.2 3.2 1.7 4.2L28 31l3.3-2.3c1.5-1 2.3-2.7 1.7-4.2-.8-2.2-4-2.2-5 0z" fill="#2dd4bf" />
    </svg>
  )
}

export function Greeting3D({ className = 'h-12 w-12' }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden="true">
      <circle cx="28" cy="28" r="24" fill="#ccfbf1" />
      <path d="M22 39c-5-2-9-8-10-15-.3-2 2.4-2.8 3.2-1l3.3 7V17a2 2 0 1 1 4 0v9V15a2 2 0 1 1 4 0v11V17a2 2 0 1 1 4 0v11V22a2 2 0 1 1 4 0v11c0 5.5-5.5 9-12.5 6z" fill="#fff" />
      <rect x="21" y="37" width="13" height="5" rx="2.5" fill="#f9a8d4" />
    </svg>
  )
}

/* Daily Reward Calendar + Gift Illustration */
export function DailyCal3D({ className = 'h-20 w-20' }) {
  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden="true">
      <rect x="14" y="22" width="58" height="54" rx="14" fill="#fce7f3" stroke="#f9a8d4" strokeWidth="3" />
      <rect x="14" y="22" width="58" height="17" rx="12" fill="#f472b6" />
      <rect x="25" y="13" width="8" height="16" rx="4" fill="#fff" stroke="#f472b6" strokeWidth="2.5" />
      <rect x="52" y="13" width="8" height="16" rx="4" fill="#fff" stroke="#f472b6" strokeWidth="2.5" />
      <path d="M29 54l9 9 20-18" fill="none" stroke="#14b8a6" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="54" y="54" width="30" height="26" rx="6" fill="#2dd4bf" />
      <rect x="52" y="48" width="34" height="10" rx="4" fill="#5eead4" />
      <rect x="66" y="48" width="6" height="32" fill="#f472b6" />
      <rect x="54" y="61" width="30" height="5" fill="#f472b6" />
      <path d="M69 48c-5-8-14-4-8 1h8zm0 0c5-8 14-4 8 1h-8z" fill="#f472b6" />
    </svg>
  )
}

export function PinkCoinStack3D({ className = 'h-12 w-12' }) {
  return (
    <svg viewBox="0 0 56 44" className={className} aria-hidden="true">
      {[
        [16, 30], [28, 32], [40, 30],
        [22, 22], [34, 22],
        [28, 14],
      ].map(([x, y], i) => (
        <g key={i}>
          <ellipse cx={x} cy={y + 3} rx="9" ry="5.5" fill="#db2777" />
          <ellipse cx={x} cy={y} rx="9" ry="5.5" fill="#fbcfe8" stroke="#f472b6" strokeWidth="1" />
          <path d={`M${x} ${y - 1.5}c-.6-1.3-2.5-1.3-3 0-.3.9.2 1.8 1 2.4l2 1.2 2-1.2c.8-.6 1.3-1.5 1-2.4-.5-1.3-2.4-1.3-3 0z`} fill="#f472b6" />
        </g>
      ))}
    </svg>
  )
}

/* Metallic Level Shield Badge matching Voice Room & Profile screenshots */
export function LevelBadge({ level = 1, size = 'sm' }) {
  const lv = Number(level) || 1
  const tone =
    lv >= 70
      ? { bg: 'from-rose-500 to-amber-500', shield: '#facc15', text: 'text-white' }
      : lv >= 30
        ? { bg: 'from-sky-500 to-indigo-600', shield: '#93c5fd', text: 'text-white' }
        : lv >= 10
          ? { bg: 'from-amber-400 to-yellow-600', shield: '#fef08a', text: 'text-[#311800]' }
          : { bg: 'from-[#b87b55] to-[#875031]', shield: '#fde68a', text: 'text-white' }

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full bg-gradient-to-r ${tone.bg} ${
        size === 'xs' ? 'px-1.5 py-[1px] text-[10px]' : 'px-2 py-0.5 text-[11px]'
      } font-bold ${tone.text} shadow-sm tabular-nums`}
    >
      <svg viewBox="0 0 16 16" className={size === 'xs' ? 'h-3 w-3' : 'h-3.5 w-3.5'} aria-hidden="true">
        <path d="M8 1.5l5.5 2.2v4c0 3.7-2.5 5.9-5.5 6.8C5 13.6 2.5 11.4 2.5 7.7v-4L8 1.5z" fill={tone.shield} />
        <path d="M8 4.8l2 3-2 3-2-3 2-3z" fill="currentColor" opacity="0.55" />
      </svg>
      Lv.{lv}
    </span>
  )
}

/* Cute 3D Gift Box Icon for Floating Room Dock */
export function RoomGift3D({ className = 'h-7 w-7' }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <rect x="8" y="20" width="32" height="22" rx="6" fill="#f9a8d4" />
      <rect x="6" y="14" width="36" height="9" rx="4" fill="#fbcfe8" />
      <rect x="21" y="14" width="6" height="28" fill="#ffffff" opacity="0.9" />
      <path d="M24 14c-4-7-12-4-8 1h8zm0 0c4-7 12-4 8 1h-8z" fill="#f472b6" />
      <circle cx="38" cy="10" r="2.2" fill="#fde047" />
    </svg>
  )
}

/* Golden Rank Crown Crest for Top 1 / 2 / 3 Room Cards & Leaderboard Podium */
export function RankMedallion({ rank, size = 'md' }) {
  const palette =
    rank === 1
      ? { ring: 'from-[#fff3b0] via-[#facc15] to-[#b45309]', inner: 'bg-gradient-to-b from-[#dc2626] to-[#7f1d1d]', text: 'text-[#fef08a]' }
      : rank === 2
        ? { ring: 'from-[#e0f2fe] via-[#7dd3fc] to-[#0369a1]', inner: 'bg-gradient-to-b from-[#0284c7] to-[#0c4a6e]', text: 'text-white' }
        : rank === 3
          ? { ring: 'from-[#ffedd5] via-[#fb923c] to-[#9a3412]', inner: 'bg-gradient-to-b from-[#c2410c] to-[#7c2d12]', text: 'text-[#ffedd5]' }
          : { ring: 'from-[#fde68a] via-[#eab308] to-[#a16207]', inner: 'bg-gradient-to-b from-[#991b1b] to-[#450a0a]', text: 'text-[#fef08a]' }

  const dim = size === 'sm' ? 'h-7 w-7 text-xs' : size === 'lg' ? 'h-10 w-10 text-base' : 'h-8 w-8 text-sm'
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-b p-[2.5px] shadow-[0_3px_10px_rgba(0,0,0,0.45)] ${palette.ring}`}
    >
      <span className={`flex ${dim} items-center justify-center rounded-full font-display font-bold tabular-nums ${palette.inner} ${palette.text}`}>
        {rank}
      </span>
    </span>
  )
}
