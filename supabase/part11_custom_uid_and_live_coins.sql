-- Masti Star: Part 11 — Custom Text UIDs, Verified Admin Coin Send/Deduct, & Live Wallet Realtime
-- Run this ONCE in Supabase SQL Editor.

-- 1) Ensure transactions table broadcasts realtime inserts so recipient wallets update live!
do $$
begin
  alter publication supabase_realtime add table public.transactions;
exception when duplicate_object then
  null;
end $$;

-- 2) Convert profiles.uid from int to text so Admin can assign ANY custom text UID (e.g. KING, STAR77, VIP_1)
do $$
declare
  col_type text;
begin
  select data_type into col_type
  from information_schema.columns
  where table_schema = 'public' and table_name = 'profiles' and column_name = 'uid';

  if col_type is distinct from 'text' then
    alter table public.profiles alter column uid type text using uid::text;
  end if;
end $$;

create unique index if not exists profiles_uid_lower_idx
  on public.profiles (lower(uid));

-- 3) Drop old int-signature RPC overloads to avoid PostgREST ambiguity
drop function if exists public.staff_pay(int, bigint);
drop function if exists public.staff_ban(int, timestamptz);
drop function if exists public.set_leader(text, int);
drop function if exists public.admin_user_balance(int);
drop function if exists public.admin_deduct(int, bigint, text);
drop function if exists public.staff_users(text);
drop function if exists public.pay_log(date, date);
drop function if exists public.admin_coin_log(date, date);

-- 4) Onboarding & Referral RPCs updated for text UID (new users still get a random 6-digit text UID)
create or replace function public.complete_onboarding(p jsonb) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  n text;
  referrer_id uuid;
  referrer_name text;
  ref_code text := nullif(trim(coalesce(p->>'ref', '')), '');
  signup_bonus bigint := 500000;
  invitee_ref_bonus bigint := 3000000;
  inviter_ref_bonus bigint := 10000000;
begin
  if me is null then raise exception 'Sign in first'; end if;
  loop
    n := floor(random() * 900000 + 100000)::int::text;
    exit when not exists(select 1 from profiles where lower(uid) = lower(n));
  end loop;

  if ref_code is not null then
    select id, name into referrer_id, referrer_name
    from profiles where lower(uid) = lower(ref_code);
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

create or replace function public.claim_referral(p_code text) returns void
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
  select id, name, uid into ref_rec from profiles where lower(uid) = lower(clean);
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

-- 5) Verified staff_pay: accepts text UID, updates wallet, logs notification, returns NEW BALANCE
create or replace function public.staff_pay(p_uid text, p_amount bigint)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  r text := need();
  t profiles;
  clean_uid text := trim(coalesce(p_uid, ''));
  v_new bigint;
begin
  if clean_uid = '' or coalesce(p_amount, 0) <= 0 then
    raise exception 'Check the UID and amount';
  end if;

  select * into t
  from profiles
  where lower(uid) = lower(clean_uid)
  for update;

  if t.id is null then
    raise exception 'No user found with UID %', clean_uid;
  end if;
  if t.id = auth.uid() then
    raise exception 'Cannot send coins to your own account';
  end if;

  if r = 'employee' then
    update profiles set coins = coins - p_amount
    where id = auth.uid() and coins >= p_amount;
    if not found then
      raise exception 'Not enough balance';
    end if;
    insert into transactions(user_id, amount, reason)
    values (auth.uid(), -p_amount, 'staff pay');
  end if;

  update profiles
  set coins = coins + p_amount
  where id = t.id
  returning coins into v_new;

  insert into transactions(user_id, amount, reason)
  values (t.id, p_amount, 'from staff');

  insert into staff_log(actor, action, target, amount)
  values (auth.uid(), 'pay', t.id, p_amount);

  insert into notifications(user_id, actor, kind, text)
  values (t.id, auth.uid(), 'info', 'You received ' || to_char(p_amount, 'FM999,999,999,999') || ' coins from ' || case when r = 'admin' then 'Admin' else 'Staff' end || '!');

  return v_new;
end $$;

-- 6) Admin balance lookup, deduct, and custom UID editor
create or replace function public.admin_user_balance(p_uid text)
returns table(id uuid, uid text, name text, role text, coins bigint)
language plpgsql
security definer
set search_path = public
as $$
begin
  perform need(true);
  return query
  select p.id, p.uid, p.name, p.role, p.coins
  from profiles p
  where lower(p.uid) = lower(trim(coalesce(p_uid, '')));
end $$;

create or replace function public.admin_find_user(p_query text)
returns table(id uuid, uid text, name text, role text, level int, coins bigint, avatar_url text)
language plpgsql
security definer
set search_path = public
as $$
declare
  q text := trim(coalesce(p_query, ''));
begin
  perform need(true);
  return query
  select p.id, p.uid, p.name, p.role, p.level, p.coins, p.avatar_url
  from profiles p
  where q = ''
     or lower(p.uid) like '%' || lower(q) || '%'
     or lower(p.name) like '%' || lower(q) || '%'
  order by p.level desc, p.name asc
  limit 25;
end $$;

create or replace function public.admin_set_uid(p_user_id uuid, p_new_uid text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := trim(coalesce(p_new_uid, ''));
begin
  perform need(true);
  if length(v_uid) < 1 or length(v_uid) > 24 then
    raise exception 'UID must be between 1 and 24 characters';
  end if;
  if exists(
    select 1 from profiles
    where lower(uid) = lower(v_uid) and id <> p_user_id
  ) then
    raise exception 'UID "%" is already taken by another user', v_uid;
  end if;

  update profiles
  set uid = v_uid
  where id = p_user_id;

  if not found then
    raise exception 'User not found';
  end if;

  insert into staff_log(actor, action, target)
  values (auth.uid(), 'set_uid', p_user_id);

  insert into notifications(user_id, actor, kind, text)
  values (p_user_id, auth.uid(), 'info', 'Admin updated your ID to: ' || v_uid);

  return v_uid;
end $$;

create or replace function public.admin_deduct(
  p_uid text,
  p_amount bigint,
  p_reason text default 'admin deduct'
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  t profiles;
  clean_uid text := trim(coalesce(p_uid, ''));
  v_reason text := left(coalesce(nullif(trim(p_reason), ''), 'admin deduct'), 80);
  v_new bigint;
begin
  perform need(true);
  if clean_uid = '' or coalesce(p_amount, 0) <= 0 then
    raise exception 'Enter a valid UID and amount greater than 0';
  end if;

  select * into t
  from profiles
  where lower(uid) = lower(clean_uid)
  for update;

  if t.id is null then
    raise exception 'No user found with UID %', clean_uid;
  end if;
  if t.coins < p_amount then
    raise exception 'User only has % coins', t.coins;
  end if;

  update profiles
  set coins = coins - p_amount
  where id = t.id
  returning coins into v_new;

  insert into transactions(user_id, amount, reason)
  values (t.id, -p_amount, v_reason);

  insert into staff_log(actor, action, target, amount)
  values (auth.uid(), 'deduct', t.id, p_amount);

  insert into notifications(user_id, actor, kind, text)
  values (t.id, auth.uid(), 'info', to_char(p_amount, 'FM999,999,999,999') || ' coins deducted by Admin (' || v_reason || ').');

  return v_new;
end $$;

-- 7) Other staff/admin RPCs updated to accept/return text UID
create or replace function public.staff_ban(p_uid text, p_until timestamptz)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  r text := need();
  t profiles;
begin
  select * into t from profiles where lower(uid) = lower(trim(coalesce(p_uid, '')));
  if t.id is null or t.id = auth.uid() or t.role = 'admin' or (r = 'employee' and t.role <> 'user') then
    raise exception 'Not allowed for this account';
  end if;
  update profiles set banned_until = p_until where id = t.id;
  if p_until > now() then delete from room_members where user_id = t.id; end if;
  insert into staff_log(actor, action, target)
  values (auth.uid(), case when p_until is null then 'unban' else 'ban' end, t.id);
end $$;

create or replace function public.staff_users(p_cat text)
returns table(id uuid, uid text, name text, level int, coins bigint, approved_by text)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  l int[] := array[1,10,20,30,40,50,60,70,80,90,100,101];
  i int := array_position(array['Bronze','Gold','Platinum','Diamond','Master Diamond','Elite Diamond','Supreme Diamond','Heroic','Supreme Heroic','Master','Grandmaster'], p_cat);
begin
  perform need();
  return query
  select p.id, p.uid, p.name, p.level, p.coins, a.name
  from profiles p
  left join partner_requests q on q.user_id = p.id
  left join profiles a on a.id = q.decided_by
  where case
    when i is not null then p.level >= l[i] and p.level < l[i+1]
    when p_cat = 'Top 1' then p.id in (select m.user_id from monthly_leaders() m)
    when p_cat = 'Coin Sellers' then q.status = 'approved'
    when p_cat = 'Partner requests' then q.status = 'pending'
    else exists(select 1 from vip v where v.user_id = p.id and v.plan = p_cat and v.expires_at > now())
  end
  order by p.level desc
  limit 200;
end $$;

create or replace function public.pay_log(p_from date, p_to date)
returns table(at timestamptz, staff text, amount bigint, target_uid text)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
begin
  perform need(true);
  return query
  select s.at, a.name, s.amount, t.uid
  from staff_log s
  join profiles a on a.id = s.actor
  join profiles t on t.id = s.target
  where s.action = 'pay' and a.role = 'employee'
    and (p_from is null or (s.at at time zone 'Asia/Kolkata')::date >= p_from)
    and (p_to is null or (s.at at time zone 'Asia/Kolkata')::date <= p_to)
  order by s.at desc;
end $$;

create or replace function public.admin_coin_log(p_from date, p_to date)
returns table(at timestamptz, staff text, action text, amount bigint, target_uid text, target_name text)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
begin
  perform need(true);
  return query
  select s.at, a.name, s.action, s.amount, t.uid, t.name
  from staff_log s
  join profiles a on a.id = s.actor
  join profiles t on t.id = s.target
  where s.action in ('pay', 'deduct')
    and (p_from is null or (s.at at time zone 'Asia/Kolkata')::date >= p_from)
    and (p_to is null or (s.at at time zone 'Asia/Kolkata')::date <= p_to)
  order by s.at desc
  limit 200;
end $$;

create or replace function public.set_leader(p_cat text, p_uid text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare m date := date_trunc('month', now() at time zone 'Asia/Kolkata');
begin
  perform need(true);
  if p_cat not in ('gifter', 'seller', 'vip') then
    raise exception 'Unknown category';
  end if;
  delete from leaderboard where month = m and category = p_cat;
  if nullif(trim(coalesce(p_uid, '')), '') is not null then
    insert into leaderboard select m, p_cat, id from profiles where lower(uid) = lower(trim(p_uid));
    if not found then raise exception 'No user with that UID'; end if;
  end if;
end $$;

-- 8) Permissions
revoke execute on function
  public.staff_pay(text, bigint),
  public.staff_ban(text, timestamptz),
  public.staff_users(text),
  public.pay_log(date, date),
  public.set_leader(text, text),
  public.admin_user_balance(text),
  public.admin_find_user(text),
  public.admin_set_uid(uuid, text),
  public.admin_deduct(text, bigint, text),
  public.admin_coin_log(date, date),
  public.claim_referral(text)
from public, anon;

grant execute on function
  public.staff_pay(text, bigint),
  public.staff_ban(text, timestamptz),
  public.staff_users(text),
  public.pay_log(date, date),
  public.set_leader(text, text),
  public.admin_user_balance(text),
  public.admin_find_user(text),
  public.admin_set_uid(uuid, text),
  public.admin_deduct(text, bigint, text),
  public.admin_coin_log(date, date),
  public.claim_referral(text)
to authenticated;
