-- Masti Star Part 9: Host-Only Seat 1, Reject Follow, Referrals (10M / 3M),
-- and Multiplayer Game Stake Pool + 70% Winner Payout (30% fee deducted).
-- Run this once in Supabase SQL Editor.

-- 1) Update room_action so Seat 1 (Host throne) is ALWAYS reserved for room owner
--    even when the owner leaves the room or is offline.
create or replace function room_action(
  p_room int,
  p_action text,
  p_seat int default null,
  p_target uuid default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  r rooms;
begin
  select * into r from rooms where id = p_room for update;
  if not exists(select 1 from room_members where user_id = auth.uid() and room_id = p_room) then
    raise exception 'Join the room first';
  end if;
  delete from room_members where room_id = p_room and user_id <> auth.uid() and seen_at < now() - interval '90 seconds';
  update room_members set seen_at = now() where user_id = auth.uid();

  if p_action = 'seat' then
    if p_seat = 1 and r.owner <> auth.uid() then
      raise exception 'Seat 1 is reserved for the room owner';
    end if;
    if p_seat < 1 or p_seat > (case when r.level >= 5 then 15 when r.level >= 4 then 13 else 10 end) then
      raise exception 'Seat is locked';
    end if;
    update room_members set seat = p_seat where user_id = auth.uid();
  elsif p_action = 'leave' then
    delete from room_members where user_id = auth.uid();
  elsif p_action in ('mute', 'kick', 'ban') then
    if r.owner <> auth.uid() or p_target = auth.uid() then
      raise exception 'Not allowed';
    end if;
    if p_action = 'mute' then
      update room_members set muted = not muted where user_id = p_target and room_id = p_room;
    else
      delete from room_members where user_id = p_target and room_id = p_room;
      if p_action = 'ban' then
        insert into room_bans values (p_room, p_target) on conflict do nothing;
      end if;
    end if;
  end if;
end $$;

-- 2) Allow users to reject a follow request cleanly
create or replace function reject_follow(p_from uuid) returns void
language sql
security definer
set search_path = public
as $$
  delete from follows where follower = p_from and followee = auth.uid();
$$;

revoke execute on function reject_follow(uuid) from public, anon;
grant execute on function reject_follow(uuid) to authenticated;

-- 3) Referrals table & updated 10M (inviter) / 3M (invitee) rewards
create table if not exists referrals (
  id bigint generated always as identity primary key,
  referrer_id uuid not null references profiles(id) on delete cascade,
  referred_id uuid not null unique references profiles(id) on delete cascade,
  code text not null,
  referrer_reward bigint not null default 10000000,
  referred_reward bigint not null default 3000000,
  created_at timestamptz not null default now()
);
alter table referrals enable row level security;
drop policy if exists r_ref on referrals;
create policy r_ref on referrals for select to authenticated
  using (referrer_id = auth.uid() or referred_id = auth.uid());

create or replace function complete_onboarding(p jsonb) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  n int;
  referrer_id uuid;
  referrer_name text;
  ref_code text := nullif(trim(coalesce(p->>'ref', '')), '');
  signup_bonus bigint := 500000;
  invitee_ref_bonus bigint := 3000000;
  inviter_ref_bonus bigint := 10000000;
begin
  if me is null then raise exception 'Sign in first'; end if;
  loop
    n := floor(random() * 900000 + 100000);
    exit when not exists(select 1 from profiles where uid = n);
  end loop;

  if ref_code is not null then
    select id, name into referrer_id, referrer_name
    from profiles where uid::text = ref_code;
  end if;

  insert into profiles(id, uid, name, gender, bio, country, state, avatar_url, is_private, coins)
  values(
    me, n, p->>'name', p->>'gender', p->>'bio', p->>'country', p->>'state',
    p->>'avatar', coalesce((p->>'private')::boolean, false),
    signup_bonus + case when referrer_id is not null then invitee_ref_bonus else 0 end
  );
  insert into profile_private values(me, (p->>'dob')::date);
  insert into transactions(user_id, amount, reason) values(me, signup_bonus, 'signup');

  if referrer_id is not null then
    insert into transactions(user_id, amount, reason)
    values(me, invitee_ref_bonus, 'referral bonus from ' || coalesce(referrer_name, ref_code));
    update profiles set coins = coins + inviter_ref_bonus where id = referrer_id;
    insert into transactions(user_id, amount, reason)
    values(referrer_id, inviter_ref_bonus, 'referral reward: ' || coalesce(p->>'name', 'Friend'));
    insert into referrals(referrer_id, referred_id, code, referrer_reward, referred_reward)
    values(referrer_id, me, ref_code, inviter_ref_bonus, invitee_ref_bonus)
    on conflict (referred_id) do nothing;
    insert into notifications(user_id, actor, kind, text)
    values(referrer_id, me, 'info', coalesce(p->>'name', 'A friend') || ' joined with your referral code! +10M coins');
  end if;
end $$;

-- One-time referral claim for existing users who haven't claimed a referral code yet
create or replace function claim_referral(p_code text) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  my_name text;
  ref_rec record;
  clean text := trim(coalesce(p_code, ''));
begin
  if me is null then raise exception 'Sign in first'; end if;
  if clean = '' then raise exception 'Enter a referral code'; end if;
  if exists(select 1 from referrals where referred_id = me) then
    raise exception 'Referral code already claimed';
  end if;
  select name into my_name from profiles where id = me;
  select id, name, uid into ref_rec from profiles where uid::text = clean;
  if ref_rec.id is null then raise exception 'Invalid referral code'; end if;
  if ref_rec.id = me then raise exception 'You cannot use your own referral code'; end if;

  insert into referrals(referrer_id, referred_id, code, referrer_reward, referred_reward)
  values(ref_rec.id, me, clean, 10000000, 3000000);

  update profiles set coins = coins + 3000000 where id = me;
  insert into transactions(user_id, amount, reason)
  values(me, 3000000, 'referral bonus from ' || ref_rec.name);

  update profiles set coins = coins + 10000000 where id = ref_rec.id;
  insert into transactions(user_id, amount, reason)
  values(ref_rec.id, 10000000, 'referral reward: ' || coalesce(my_name, 'Friend'));

  insert into notifications(user_id, actor, kind, text)
  values(ref_rec.id, me, 'info', coalesce(my_name, 'A friend') || ' used your referral code! +10M coins');
end $$;

revoke execute on function claim_referral(text) from public, anon;
grant execute on function claim_referral(text) to authenticated;

-- 4) Enrich gift transaction reasons with sender/receiver names so Wallet History shows who sent/received
create or replace function send_gift(p_room int, p_to uuid, p_amount bigint) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  r rooms;
  me uuid := auth.uid();
  from_name text;
  to_name text;
  total bigint;
  need bigint;
  reward bigint;
begin
  if p_amount not in (5000, 100000, 1000000, 10000000, 15000000, 50000000, 100000000) or p_to = me then
    raise exception 'Invalid gift';
  end if;
  select * into r from rooms where id = p_room for update;
  if (select count(*) from room_members where room_id = p_room and user_id in (me, p_to)) < 2 then
    raise exception 'Both users must be in the room';
  end if;
  select name into from_name from profiles where id = me;
  select name into to_name from profiles where id = p_to;

  update profiles set coins = coins - p_amount, spent = spent + p_amount where id = me and coins >= p_amount;
  if not found then raise exception 'Not enough coins'; end if;
  update profiles set coins = coins + p_amount / 2 where id = p_to;

  insert into transactions(user_id, amount, reason) values
    (me, -p_amount, 'gift to ' || coalesce(to_name, 'User')),
    (p_to, p_amount / 2, 'gift received from ' || coalesce(from_name, 'User'));
  insert into room_events(room_id, kind, data)
    values (p_room, 'gift', jsonb_build_object('amount', p_amount, 'from', from_name, 'to', to_name));

  if r.rocket_ends is null or r.rocket_ends < now() then
    r.rocket_level := 1; r.rocket_spend := 0; r.rocket_ends := now() + interval '59 minutes 59 seconds';
  end if;
  total := r.rocket_spend + p_amount;
  need := (array[1, 3, 4, 5, 6])[r.rocket_level] * 1000000;
  if total >= need then
    reward := (array[100000, 200000, 300000, 500000, 5000000])[r.rocket_level];
    reward := reward / greatest(1, (select count(*) from room_members where room_id = p_room and seat is not null and seen_at > now() - interval '90 seconds'));
    with paid as (
      update profiles set coins = coins + reward where id in (
        select user_id from room_members where room_id = p_room and seat is not null and seen_at > now() - interval '90 seconds'
      ) returning id
    )
    insert into transactions(user_id, amount, reason) select id, reward, 'rocket' from paid;
    insert into room_events(room_id, kind, data) values (p_room, 'rocket', jsonb_build_object('level', r.rocket_level));
    r.level := r.level + 1; total := 0;
    if r.rocket_level = 5 then r.rocket_level := 1; r.rocket_ends := null; else r.rocket_level := r.rocket_level + 1; end if;
  end if;
  update rooms set level = r.level, rocket_level = r.rocket_level, rocket_spend = total, rocket_ends = r.rocket_ends where id = p_room;
end $$;

-- 5) Multiplayer Game Lobbies, Stake Pool & 30% Fee Payout
create table if not exists game_lobbies (
  id text primary key,
  kind text not null,
  host uuid not null references profiles(id) on delete cascade,
  room_id int,
  stake bigint not null default 0,
  pool bigint not null default 0,
  status text not null default 'lobby' check (status in ('lobby', 'countdown', 'playing', 'ending', 'done')),
  winner_id uuid references profiles(id),
  payout bigint not null default 0,
  started_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists game_lobby_players (
  lobby_id text not null references game_lobbies(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  paid bigint not null default 0,
  score int not null default 0,
  accepted boolean not null default false,
  primary key (lobby_id, user_id)
);

alter table game_lobbies enable row level security;
alter table game_lobby_players enable row level security;
drop policy if exists r_gl on game_lobbies;
create policy r_gl on game_lobbies for select to authenticated using (true);
drop policy if exists r_glp on game_lobby_players;
create policy r_glp on game_lobby_players for select to authenticated using (true);

create or replace function game_create_lobby(p_id text, p_kind text, p_stake bigint, p_room int default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first'; end if;
  if p_stake not in (0, 5000, 100000, 1000000, 10000000, 100000000, 1000000000, 10000000000, 100000000000) then
    raise exception 'Invalid stake amount';
  end if;
  insert into game_lobbies(id, kind, host, room_id, stake, pool, status)
  values(p_id, p_kind, me, p_room, p_stake, 0, 'lobby')
  on conflict (id) do update set stake = excluded.stake;
end $$;

create or replace function game_stake_join(p_lobby text)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  l game_lobbies;
  already boolean;
begin
  if me is null then raise exception 'Sign in first'; end if;
  select * into l from game_lobbies where id = p_lobby for update;
  if l.id is null then raise exception 'Game lobby not found'; end if;
  select exists(select 1 from game_lobby_players where lobby_id = p_lobby and user_id = me and accepted) into already;
  if already then return l.pool; end if;

  if l.stake > 0 then
    update profiles set coins = coins - l.stake where id = me and coins >= l.stake;
    if not found then raise exception 'Not enough coins for this game stake'; end if;
    insert into transactions(user_id, amount, reason)
    values(me, -l.stake, 'game stake: ' || l.kind);
    update game_lobbies set pool = pool + l.stake where id = p_lobby returning * into l;
  end if;

  insert into game_lobby_players(lobby_id, user_id, paid, score, accepted)
  values(p_lobby, me, l.stake, 0, true)
  on conflict (lobby_id, user_id) do update set accepted = true, paid = excluded.paid;

  return l.pool;
end $$;

create or replace function game_payout(p_lobby text, p_winner uuid)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  l game_lobbies;
  prize bigint;
begin
  select * into l from game_lobbies where id = p_lobby for update;
  if l.id is null then raise exception 'Game not found'; end if;
  if l.status = 'done' then return l.payout; end if;
  if auth.uid() <> l.host and auth.uid() <> p_winner then
    raise exception 'Not allowed';
  end if;
  prize := floor(l.pool * 0.70)::bigint; -- 30% house fee deducted
  if prize > 0 and p_winner is not null then
    update profiles set coins = coins + prize where id = p_winner;
    insert into transactions(user_id, amount, reason)
    values(p_winner, prize, 'game win (' || l.kind || ', 30% fee)');
  end if;
  update game_lobbies set status = 'done', winner_id = p_winner, payout = prize where id = p_lobby;
  return prize;
end $$;

revoke execute on function game_create_lobby(text, text, bigint, int), game_stake_join(text), game_payout(text, uuid) from public, anon;
grant execute on function game_create_lobby(text, text, bigint, int), game_stake_join(text), game_payout(text, uuid) to authenticated;

alter publication supabase_realtime add table game_lobbies, game_lobby_players, referrals;
