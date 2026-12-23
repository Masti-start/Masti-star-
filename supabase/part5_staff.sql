create table staff_log(id bigint generated always as identity primary key, actor uuid references profiles, action text, target uuid references profiles, amount bigint, at timestamptz default now());
create table app_settings(key text primary key, value text);
alter table staff_log enable row level security; alter table app_settings enable row level security;
create policy r on app_settings for select using(true);
alter table partner_requests add decided_by uuid references profiles;

create or replace function is_staff() returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from profiles where id=auth.uid() and role in('employee','admin') and coalesce(banned_until,'-infinity')<now()) $$;
create function need(p_admin boolean default false) returns text language plpgsql security definer set search_path=public as $$
declare r text; begin select role into r from profiles where id=auth.uid();
 if not is_staff() or (p_admin and r<>'admin') then raise exception 'Not allowed'; end if; return r; end $$;

create function block_banned() returns trigger language plpgsql security definer set search_path=public as $$
begin if exists(select 1 from profiles where id=new.user_id and banned_until>now()) then raise exception 'Your account is suspended'; end if; return new; end $$;
create trigger banned before insert or update on room_members for each row execute function block_banned();
create trigger banned before insert on room_messages for each row execute function block_banned();

create function staff_pay(p_uid int,p_amount bigint) returns void language plpgsql security definer set search_path=public as $$
declare r text:=need(); t uuid; begin
 select id into t from profiles where uid=p_uid;
 if t is null or t=auth.uid() or coalesce(p_amount,0)<=0 then raise exception 'Check the UID and amount'; end if;
 if r='employee' then update profiles set coins=coins-p_amount where id=auth.uid() and coins>=p_amount;
  if not found then raise exception 'Not enough balance'; end if;
  insert into transactions(user_id,amount,reason) values(auth.uid(),-p_amount,'staff pay'); end if;
 perform give(t,p_amount,'from staff'); insert into staff_log(actor,action,target,amount) values(auth.uid(),'pay',t,p_amount); end $$;
-- p_until: null = unban
create function staff_ban(p_uid int,p_until timestamptz) returns void language plpgsql security definer set search_path=public as $$
declare r text:=need(); t profiles; begin
 select * into t from profiles where uid=p_uid;
 if t.id is null or t.id=auth.uid() or t.role='admin' or (r='employee' and t.role<>'user') then raise exception 'Not allowed for this account'; end if;
 update profiles set banned_until=p_until where id=t.id;
 if p_until>now() then delete from room_members where user_id=t.id; end if;
 insert into staff_log(actor,action,target) values(auth.uid(),case when p_until is null then 'unban' else 'ban' end,t.id); end $$;
create function set_employee(p_email text,p_on boolean) returns void language plpgsql security definer set search_path=public as $$
begin perform need(true);
 update profiles set role=case when p_on then 'employee' else 'user' end where role<>'admin' and id=(select id from auth.users where lower(email)=lower(trim(p_email)));
 if not found then raise exception 'They must sign in and finish their profile first'; end if; end $$;
create function approve_partner(p_user uuid) returns void language plpgsql security definer set search_path=public as $$
begin perform need();
 update partner_requests set status='approved',decided_by=auth.uid() where user_id=p_user and status='pending';
 if not found then return; end if;
 update profiles set badge='Partner',equipped_frame='partner',equipped_entry='partner' where id=p_user;
 insert into notifications(user_id,text) values(p_user,'Congratulations! You unlocked the Partner badge, frame and entry. Check Assets in Wallet.'); end $$;

create function staff_users(p_cat text) returns table(id uuid,uid int,name text,level int,coins bigint,approved_by text) language plpgsql security definer set search_path=public as $$
#variable_conflict use_column
declare l int[]:=array[1,10,20,30,40,50,60,70,80,90,100,101];
 i int:=array_position(array['Bronze','Gold','Platinum','Diamond','Master Diamond','Elite Diamond','Supreme Diamond','Heroic','Supreme Heroic','Master','Grandmaster'],p_cat);
begin perform need();
 return query select p.id,p.uid,p.name,p.level,p.coins,a.name from profiles p
 left join partner_requests q on q.user_id=p.id left join profiles a on a.id=q.decided_by
 where case when i is not null then p.level>=l[i] and p.level<l[i+1]
  when p_cat='Top 1' then p.id in(select m.user_id from monthly_leaders() m)
  when p_cat='Coin Sellers' then q.status='approved'
  when p_cat='Partner requests' then q.status='pending'
  else exists(select 1 from vip v where v.user_id=p.id and v.plan=p_cat and v.expires_at>now()) end
 order by p.level desc limit 200; end $$;
create function pay_log(p_from date,p_to date) returns table(at timestamptz,staff text,amount bigint,target_uid int) language plpgsql security definer set search_path=public as $$
#variable_conflict use_column
begin perform need(true);
 return query select s.at,a.name,s.amount,t.uid from staff_log s join profiles a on a.id=s.actor join profiles t on t.id=s.target
 where s.action='pay' and a.role='employee' and (p_from is null or (s.at at time zone 'Asia/Kolkata')::date>=p_from)
 and (p_to is null or (s.at at time zone 'Asia/Kolkata')::date<=p_to) order by s.at desc; end $$;
create function set_leader(p_cat text,p_uid int) returns void language plpgsql security definer set search_path=public as $$
declare m date:=date_trunc('month',now() at time zone 'Asia/Kolkata'); begin perform need(true);
 if p_cat not in('gifter','seller','vip') then raise exception 'Unknown category'; end if;
 delete from leaderboard where month=m and category=p_cat;
 if p_uid is not null then insert into leaderboard select m,p_cat,id from profiles where uid=p_uid;
  if not found then raise exception 'No user with that UID'; end if; end if; end $$;
create function set_setting(p_key text,p_value text) returns void language plpgsql security definer set search_path=public as $$
begin perform need(true);
 if p_key='theme' then insert into app_assets_config values('theme',p_value) on conflict(key) do update set path=excluded.path;
 else insert into app_settings values(p_key,p_value) on conflict(key) do update set value=excluded.value; end if; end $$;

create policy staff_support_up on storage.objects for insert to authenticated with check(bucket_id='support' and is_staff());
create policy admin_theme on storage.objects for all to authenticated
 using(bucket_id='app-assets' and name like 'themes/%' and exists(select 1 from profiles where id=auth.uid() and role='admin' and is_staff()))
 with check(bucket_id='app-assets' and name like 'themes/%' and exists(select 1 from profiles where id=auth.uid() and role='admin' and is_staff()));
revoke execute on function need,staff_pay,staff_ban,set_employee,approve_partner,staff_users,pay_log,set_leader,set_setting from public,anon;
grant execute on function staff_pay,staff_ban,set_employee,approve_partner,staff_users,pay_log,set_leader,set_setting to authenticated;
