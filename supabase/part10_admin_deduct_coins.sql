-- Masti Star: Part 10 — Admin Coin Balance Lookup, Deduct (Take Back) & Full Pay/Deduct Log
-- Run this once in Supabase SQL Editor.

create or replace function public.admin_user_balance(p_uid int)
returns table(id uuid, uid int, name text, role text, coins bigint)
language plpgsql
security definer
set search_path = public
as $$
begin
  perform need(true);
  return query
  select p.id, p.uid, p.name, p.role, p.coins
  from profiles p
  where p.uid = p_uid;
end;
$$;

create or replace function public.admin_deduct(
  p_uid int,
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
  v_reason text := left(coalesce(nullif(trim(p_reason), ''), 'admin deduct'), 80);
  v_new bigint;
begin
  perform need(true);
  if coalesce(p_amount, 0) <= 0 then
    raise exception 'Enter a valid amount greater than 0';
  end if;

  select * into t
  from profiles
  where uid = p_uid
  for update;

  if t.id is null then
    raise exception 'No user found with that UID';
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

  return v_new;
end;
$$;

create or replace function public.admin_coin_log(p_from date, p_to date)
returns table(
  at timestamptz,
  staff text,
  action text,
  amount bigint,
  target_uid int,
  target_name text
)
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
end;
$$;

revoke execute on function public.admin_user_balance(int),
  public.admin_deduct(int, bigint, text),
  public.admin_coin_log(date, date)
from public, anon;

grant execute on function public.admin_user_balance(int),
  public.admin_deduct(int, bigint, text),
  public.admin_coin_log(date, date)
to authenticated;
