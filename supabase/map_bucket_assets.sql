-- Masti Star: Auto-map exact filenames from Supabase Storage bucket `app-assets`
-- into `app_assets_config` (safe to re-run anytime).
-- Run this in Supabase Dashboard -> SQL Editor.

with mapped as (
  select
    case
      -- Theme
      when lower(name) like 'themes/%.mp4' then 'theme'

      -- Gifts (check longer numbers before shorter ones)
      when lower(name) like 'gifts/100 million%' or lower(name) like 'gifts/100m%' then 'gift_100000000'
      when lower(name) like 'gifts/50 million%' or lower(name) like 'gifts/50m%' then 'gift_50000000'
      when lower(name) like 'gifts/15 million%' or lower(name) like 'gifts/15m%' then 'gift_15000000'
      when lower(name) like 'gifts/10 million%' or lower(name) like 'gifts/10m%' then 'gift_10000000'
      when lower(name) like 'gifts/1 million%' or lower(name) like 'gifts/1m%' then 'gift_1000000'
      when lower(name) like 'gifts/100k%' then 'gift_100000'
      when lower(name) like 'gifts/5k%' then 'gift_5000'

      -- Rockets (works for both `rocket/` and `Rocket/`)
      when lower(name) like 'vip-cards/rocket/level 1%' then 'rocket_1'
      when lower(name) like 'vip-cards/rocket/level 2%' then 'rocket_2'
      when lower(name) like 'vip-cards/rocket/level 3%' then 'rocket_3'
      when lower(name) like 'vip-cards/rocket/level 4%' then 'rocket_4'
      when lower(name) like 'vip-cards/rocket/level 5%' then 'rocket_5'

      -- VIP Card preview videos (check 999 & 399 before 99)
      when lower(name) like 'vip-cards/999%' then 'vip_999'
      when lower(name) like 'vip-cards/399%' then 'vip_399'
      when lower(name) like 'vip-cards/99%' then 'vip_99'

      -- Entry videos (handles typos like `Daimond` & `Grand master`)
      when lower(name) like 'entries/999%' then 'entry_vip_999'
      when lower(name) like 'entries/399%' then 'entry_vip_399'
      when lower(name) like 'entries/99%' then 'entry_vip_99'
      when lower(name) like 'entries/top 1%' then 'entry_top_1'
      when lower(name) like 'entries/supreme diamond%' then 'entry_Supreme Diamond'
      when lower(name) like 'entries/elite diamond%' or lower(name) like 'entries/elite daimond%' then 'entry_Elite Diamond'
      when lower(name) like 'entries/master diamond%' then 'entry_Master Diamond'
      when lower(name) like 'entries/diamond%' then 'entry_Diamond'
      when lower(name) like 'entries/supreme heroic%' then 'entry_Supreme Heroic'
      when lower(name) like 'entries/heroic%' then 'entry_Heroic'
      when lower(name) like 'entries/grand%master%' then 'entry_Grandmaster'
      when lower(name) like 'entries/master%' then 'entry_Master'
      when lower(name) like 'entries/platinum%' then 'entry_Platinum'
      when lower(name) like 'entries/gold%' then 'entry_Gold'
      when lower(name) like 'entries/bronze%' then 'entry_Bronze'
      when lower(name) like 'entries/partner%' or lower(name) like 'entries/coin seller%' then 'entry_partner'

      -- Frame videos (handles typos like `Cercle` & duplicates)
      when lower(name) like 'frames/999%' then 'frame_vip_999'
      when lower(name) like 'frames/399%' then 'frame_vip_399'
      when lower(name) like 'frames/99%' then 'frame_vip_99'
      when lower(name) like 'frames/top 1%' then 'frame_top_1'
      when lower(name) like 'frames/supreme diamond%' then 'frame_Supreme Diamond'
      when lower(name) like 'frames/elite diamond%' or lower(name) like 'frames/elite daimond%' then 'frame_Elite Diamond'
      when lower(name) like 'frames/master diamond%' then 'frame_Master Diamond'
      when lower(name) like 'frames/diamond%' then 'frame_Diamond'
      when lower(name) like 'frames/supreme heroic%' then 'frame_Supreme Heroic'
      when lower(name) like 'frames/heroic%' then 'frame_Heroic'
      when lower(name) like 'frames/grand%master%' then 'frame_Grandmaster'
      when lower(name) like 'frames/master%' then 'frame_Master'
      when lower(name) like 'frames/platinum%' then 'frame_Platinum'
      when lower(name) like 'frames/gold%' then 'frame_Gold'
      when lower(name) like 'frames/bronze%' then 'frame_Bronze'
      when lower(name) like 'frames/partner%' or lower(name) like 'frames/coin seller%' then 'frame_partner'
    end as key,
    name as path
  from storage.objects
  where bucket_id = 'app-assets'
    and lower(name) like '%.mp4'
),
picked as (
  -- If duplicates exist (e.g. Supreme diamond frame), prefer the compressed file
  select distinct on (key) key, path
  from mapped
  where key is not null
  order by key, (lower(path) like '%compressed%') desc, path
)
insert into app_assets_config(key, path)
select key, path from picked
on conflict (key) do update set path = excluded.path;

-- Show all mapped keys and paths so you can verify immediately:
select key, path from app_assets_config order by key;
