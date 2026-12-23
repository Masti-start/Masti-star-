export const BADGES: [number, string][] = [
  [1, 'Bronze'],
  [10, 'Gold'],
  [20, 'Platinum'],
  [30, 'Diamond'],
  [40, 'Master Diamond'],
  [50, 'Elite Diamond'],
  [60, 'Supreme Diamond'],
  [70, 'Heroic'],
  [80, 'Supreme Heroic'],
  [90, 'Master'],
  [100, 'Grandmaster'],
]

export const badgeFor = (level: number) =>
  BADGES.filter(([l]) => level >= l).pop()?.[1] ?? 'Bronze'

// Fallbacks only: rows in app_assets_config override these.
export const PATHS: Record<string, string> = {
  theme: 'themes/2027 new year them.mp4',
  ...Object.fromEntries(
    Object.entries({
      5000: '5k',
      100000: '100k',
      1000000: '1M',
      10000000: '10M',
      15000000: '15M',
      50000000: '50M',
      100000000: '100M',
    }).map(([v, n]) => [`gift_${v}`, `gifts/${n}.mp4`])
  ),
  ...Object.fromEntries(
    [1, 2, 3, 4, 5].map(n => [`rocket_${n}`, `vip-cards/Rocket/Level ${n} Rocket.mp4`])
  ),
  ...Object.fromEntries(
    BADGES.flatMap(([, b]) => [
      [`frame_${b}`, `frames/${b}.mp4`],
      [`entry_${b}`, `entries/${b}.mp4`],
    ])
  ),
  ...Object.fromEntries(
    ['vip_99', 'vip_399', 'vip_999', 'partner'].flatMap(k => [
      [`frame_${k}`, `frames/${k}.mp4`],
      [`entry_${k}`, `entries/${k}.mp4`],
    ])
  ),
  vip_99: 'vip-cards/99.mp4',
  vip_399: 'vip-cards/399.mp4',
  vip_999: 'vip-cards/999.mp4',
}
