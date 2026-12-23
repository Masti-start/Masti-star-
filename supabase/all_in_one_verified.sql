-- Masti Star: Combined Verified Supabase Schema (Run ONCE on a fresh project)

-- ============================================================
-- FILE: supabase_schema.sql
-- ============================================================
create table profiles(
 id uuid primary key references auth.users on delete cascade,
 uid int unique not null, name text not null, gender text check(gender in('male','female','none')),
 bio text, country text, state text, avatar_url text, is_private boolean default false,
 role text not null default 'user' check(role in('user','employee','admin')),
 coins bigint not null default 0 check(coins>=0), spent bigint not null default 0,
 badge text default 'Bronze', banned_until timestamptz);
create table profile_private(id uuid primary key references profiles on delete cascade, dob date not null);
create table transactions(id bigint generated always as identity primary key,
 user_id uuid references profiles, amount bigint not null, reason text not null, created_at timestamptz default now());
create index on transactions(user_id,created_at);
alter table profiles enable row level security;
alter table profile_private enable row level security;
alter table transactions enable row level security;
create policy read_profiles on profiles for select to authenticated using(true);
create policy edit_own on profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
revoke insert,update,delete on profiles from anon,authenticated;
grant update(name,gender,bio,country,state,avatar_url,is_private) on profiles to authenticated;
create policy own_private on profile_private for select to authenticated using(id=auth.uid());
create policy own_tx on transactions for select to authenticated using(user_id=auth.uid());

create function complete_onboarding(p jsonb) returns void language plpgsql security definer set search_path=public as $$
declare me uuid:=auth.uid(); n int; referrer uuid; bonus bigint:=500000;
begin
 if me is null then raise exception 'Sign in first'; end if;
 loop n:=floor(random()*900000+100000); exit when not exists(select 1 from profiles where uid=n); end loop;
 select id into referrer from profiles where uid::text=p->>'ref';
 if referrer is not null then bonus:=5500000; end if;
 insert into profiles(id,uid,name,gender,bio,country,state,avatar_url,is_private,coins)
 values(me,n,p->>'name',p->>'gender',p->>'bio',p->>'country',p->>'state',p->>'avatar',(p->>'private')::boolean,bonus);
 insert into profile_private values(me,(p->>'dob')::date);
 insert into transactions(user_id,amount,reason) values(me,bonus,'signup');
 if referrer is not null then
  update profiles set coins=coins+5000000 where id=referrer;
  insert into transactions(user_id,amount,reason) values(referrer,5000000,'referral');
 end if;
end $$;
revoke execute on function complete_onboarding(jsonb) from public,anon;
grant execute on function complete_onboarding(jsonb) to authenticated;

insert into storage.buckets(id,name,public) values('app-assets','app-assets',true) on conflict do nothing;
create policy avatar_upload on storage.objects for insert to authenticated
 with check(bucket_id='app-assets' and (storage.foldername(name))[1]='avatars' and (storage.foldername(name))[2]=auth.uid()::text);


-- ============================================================
-- FILE: part2_rooms.sql
-- ============================================================
create extension if not exists pgcrypto with schema extensions;
alter table profiles add column level int generated always as (least(100,floor((1+sqrt(1+8*spent/1e7::float8))/2)::int)) stored;
create table rooms(id int primary key, owner uuid not null references profiles, name text not null, is_private boolean not null,
 level int not null default 1, rocket_level int not null default 1, rocket_spend bigint not null default 0, rocket_ends timestamptz);
create table room_secrets(room_id int primary key references rooms on delete cascade, hash text not null);
create table room_members(user_id uuid primary key references profiles, room_id int not null references rooms on delete cascade,
 seat int, muted boolean default false, seen_at timestamptz default now(), unique(room_id,seat));
create table room_bans(room_id int references rooms on delete cascade, user_id uuid, primary key(room_id,user_id));
create table room_events(id bigint generated always as identity primary key, room_id int references rooms on delete cascade,
 kind text, data jsonb, created_at timestamptz default now());
alter table rooms enable row level security; alter table room_secrets enable row level security;
alter table room_members enable row level security; alter table room_bans enable row level security; alter table room_events enable row level security;
create policy r on rooms for select to authenticated using(true);
create policy r on room_members for select to authenticated using(true);
create policy r on room_events for select to authenticated using(true);
alter publication supabase_realtime add table rooms,room_members,room_events;

create function create_room(p_name text,p_pass text) returns int language plpgsql security definer set search_path=public,extensions as $$
declare n int; begin
 loop n:=floor(random()*9990000+10000); exit when not exists(select 1 from rooms where id=n); end loop;
 insert into rooms(id,owner,name,is_private) values(n,auth.uid(),p_name,coalesce(p_pass,'')<>'');
 if coalesce(p_pass,'')<>'' then insert into room_secrets values(n,crypt(p_pass,gen_salt('bf'))); end if;
 return n; end $$;

create function join_room(p_room int,p_pass text) returns void language plpgsql security definer set search_path=public,extensions as $$
declare r rooms; begin
 select * into r from rooms where id=p_room;
 if r.id is null or auth.uid() is null then raise exception 'Room not found'; end if;
 if exists(select 1 from room_bans where room_id=p_room and user_id=auth.uid()) then raise exception 'You are banned from this room'; end if;
 if r.is_private and r.owner<>auth.uid() and not exists(select 1 from room_secrets where room_id=p_room and hash=crypt(coalesce(p_pass,''),hash))
  then raise exception 'Wrong password'; end if;
 delete from room_members where seen_at<now()-interval '90 seconds' or (user_id=auth.uid() and room_id<>p_room);
 insert into room_members(user_id,room_id) values(auth.uid(),p_room) on conflict(user_id) do update set seen_at=now();
end $$;

-- action: beat, seat, leave, mute, kick, ban
create function room_action(p_room int,p_action text,p_seat int default null,p_target uuid default null) returns void
language plpgsql security definer set search_path=public as $$
declare r rooms; begin
 select * into r from rooms where id=p_room for update;
 if not exists(select 1 from room_members where user_id=auth.uid() and room_id=p_room) then raise exception 'Join the room first'; end if;
 delete from room_members where room_id=p_room and user_id<>auth.uid() and seen_at<now()-interval '90 seconds';
 update room_members set seen_at=now() where user_id=auth.uid();
 if p_action='seat' then
  if p_seat<1 or p_seat>(case when r.level>=5 then 15 when r.level>=4 then 13 else 10 end) then raise exception 'Seat is locked'; end if;
  update room_members set seat=p_seat where user_id=auth.uid();
 elsif p_action='leave' then delete from room_members where user_id=auth.uid();
 elsif p_action in('mute','kick','ban') then
  if r.owner<>auth.uid() or p_target=auth.uid() then raise exception 'Not allowed'; end if;
  if p_action='mute' then update room_members set muted=not muted where user_id=p_target and room_id=p_room;
  else delete from room_members where user_id=p_target and room_id=p_room;
   if p_action='ban' then insert into room_bans values(p_room,p_target) on conflict do nothing; end if;
  end if;
 end if; end $$;

create function send_gift(p_room int,p_to uuid,p_amount bigint) returns void language plpgsql security definer set search_path=public as $$
declare r rooms; me uuid:=auth.uid(); total bigint; need bigint; reward bigint;
begin
 if p_amount not in(5000,100000,1000000,10000000,15000000,50000000,100000000) or p_to=me then raise exception 'Invalid gift'; end if;
 select * into r from rooms where id=p_room for update;
 if (select count(*) from room_members where room_id=p_room and user_id in(me,p_to))<2 then raise exception 'Both users must be in the room'; end if;
 update profiles set coins=coins-p_amount, spent=spent+p_amount where id=me and coins>=p_amount;
 if not found then raise exception 'Not enough coins'; end if;
 update profiles set coins=coins+p_amount/2 where id=p_to;
 insert into transactions(user_id,amount,reason) values(me,-p_amount,'gift'),(p_to,p_amount/2,'gift received');
 insert into room_events(room_id,kind,data) values(p_room,'gift',jsonb_build_object('amount',p_amount));
 if r.rocket_ends is null or r.rocket_ends<now() then r.rocket_level:=1; r.rocket_spend:=0; r.rocket_ends:=now()+interval '59 minutes 59 seconds'; end if;
 total:=r.rocket_spend+p_amount;
 need:=(array[1,3,4,5,6])[r.rocket_level]*1000000;
 if total>=need then
  reward:=(array[100000,200000,300000,500000,5000000])[r.rocket_level];
  with paid as (update profiles set coins=coins+reward where id in(select user_id from room_members
    where room_id=p_room and seat is not null and seen_at>now()-interval '90 seconds') returning id)
  insert into transactions(user_id,amount,reason) select id,reward,'rocket' from paid;
  insert into room_events(room_id,kind,data) values(p_room,'rocket',jsonb_build_object('level',r.rocket_level));
  r.level:=r.level+1; total:=0;
  if r.rocket_level=5 then r.rocket_level:=1; r.rocket_ends:=null; else r.rocket_level:=r.rocket_level+1; end if;
 end if;
 update rooms set level=r.level,rocket_level=r.rocket_level,rocket_spend=total,rocket_ends=r.rocket_ends where id=p_room;
end $$;
revoke execute on function create_room,join_room,room_action,send_gift from public,anon;
grant execute on function create_room,join_room,room_action,send_gift to authenticated;


-- ============================================================
-- FILE: part3_social.sql
-- ============================================================
create or replace function send_gift(p_room int,p_to uuid,p_amount bigint) returns void language plpgsql security definer set search_path=public as $$
declare r rooms; me uuid:=auth.uid(); total bigint; need bigint; reward bigint;
begin
 if p_amount not in(5000,100000,1000000,10000000,15000000,50000000,100000000) or p_to=me then raise exception 'Invalid gift'; end if;
 select * into r from rooms where id=p_room for update;
 if (select count(*) from room_members where room_id=p_room and user_id in(me,p_to))<2 then raise exception 'Both users must be in the room'; end if;
 update profiles set coins=coins-p_amount, spent=spent+p_amount where id=me and coins>=p_amount;
 if not found then raise exception 'Not enough coins'; end if;
 update profiles set coins=coins+p_amount/2 where id=p_to;
 insert into transactions(user_id,amount,reason) values(me,-p_amount,'gift'),(p_to,p_amount/2,'gift received');
 insert into room_events(room_id,kind,data) values(p_room,'gift',jsonb_build_object('amount',p_amount));
 if r.rocket_ends is null or r.rocket_ends<now() then r.rocket_level:=1; r.rocket_spend:=0; r.rocket_ends:=now()+interval '59 minutes 59 seconds'; end if;
 total:=r.rocket_spend+p_amount;
 need:=(array[1,3,4,5,6])[r.rocket_level]*1000000;
 if total>=need then
  reward:=(array[100000,200000,300000,500000,5000000])[r.rocket_level];
  if r.rocket_level=5 then reward:=5000000/greatest(1,(select count(*) from room_members where room_id=p_room and seat is not null and seen_at>now()-interval '90 seconds')); end if;
  with paid as (update profiles set coins=coins+reward where id in(select user_id from room_members
    where room_id=p_room and seat is not null and seen_at>now()-interval '90 seconds') returning id)
  insert into transactions(user_id,amount,reason) select id,reward,'rocket' from paid;
  insert into room_events(room_id,kind,data) values(p_room,'rocket',jsonb_build_object('level',r.rocket_level));
  r.level:=r.level+1; total:=0;
  if r.rocket_level=5 then r.rocket_level:=1; r.rocket_ends:=null; else r.rocket_level:=r.rocket_level+1; end if;
 end if;
 update rooms set level=r.level,rocket_level=r.rocket_level,rocket_spend=total,rocket_ends=r.rocket_ends where id=p_room;
end $$;

create table app_assets_config(key text primary key, path text not null);
alter table app_assets_config enable row level security;
create policy r on app_assets_config for select using(true);
alter table profiles add column equipped_frame text, add column equipped_entry text;
create function equip(p_kind text,p_badge text) returns void language plpgsql security definer set search_path=public as $$
declare need int:=(array[1,10,20,30,40,50,60,70,80,90,100])[array_position(array['Bronze','Gold','Platinum','Diamond','Master Diamond','Elite Diamond','Supreme Diamond','Heroic','Supreme Heroic','Master','Grandmaster'],p_badge)];
begin
 if p_badge is not null and (need is null or need>(select level from profiles where id=auth.uid())) then raise exception 'Still locked'; end if;
 if p_kind='frame' then update profiles set equipped_frame=p_badge where id=auth.uid();
 else update profiles set equipped_entry=p_badge where id=auth.uid(); end if; end $$;
create function announce_entry(p_room int) returns void language sql security definer set search_path=public as $$
 insert into room_events(room_id,kind,data) select p_room,'entry',jsonb_build_object('badge',p.equipped_entry,'user',p.id)
 from profiles p join room_members m on m.user_id=p.id and m.room_id=p_room
 where p.id=auth.uid() and p.equipped_entry is not null and not exists(select 1 from room_events e
  where e.room_id=p_room and e.kind='entry' and e.data->>'user'=p.id::text and e.created_at>now()-interval '1 minute') $$;

create table room_messages(id bigint generated always as identity primary key, room_id int references rooms on delete cascade,
 user_id uuid default auth.uid() references profiles, name text, text text not null check(length(text) between 1 and 300), created_at timestamptz default now());
alter table room_messages enable row level security;
create policy r on room_messages for select to authenticated using(exists(select 1 from room_members m where m.user_id=auth.uid() and m.room_id=room_messages.room_id));
create policy w on room_messages for insert to authenticated with check(user_id=auth.uid() and name=(select name from profiles where id=auth.uid())
 and exists(select 1 from room_members m where m.user_id=auth.uid() and m.room_id=room_messages.room_id));

create table follows(follower uuid default auth.uid() references profiles, followee uuid references profiles, primary key(follower,followee));
alter table follows enable row level security;
create policy r on follows for select to authenticated using(auth.uid() in(follower,followee));
create policy w on follows for insert to authenticated with check(follower=auth.uid() and followee<>auth.uid());
create table notifications(id bigint generated always as identity primary key, user_id uuid references profiles, room_id int, text text, created_at timestamptz default now());
alter table notifications enable row level security;
create policy r on notifications for select to authenticated using(user_id=auth.uid());

create table world_chat(id bigint generated always as identity primary key, user_id uuid references profiles, name text, room_id int,
 text text not null check(length(text)<=300), created_at timestamptz default now());
alter table world_chat enable row level security;
create policy r on world_chat for select to authenticated using(created_at>now()-interval '10 minutes');
create function world_post(p_text text,p_room int default null) returns void language plpgsql security definer set search_path=public as $$
declare p profiles; begin
 select * into p from profiles where id=auth.uid();
 if p.banned_until>now() then raise exception 'Your account is suspended'; end if;
 if p.level is null or p.level<2 then raise exception 'World Chat needs Level 2'; end if;
 insert into world_chat(user_id,name,room_id,text) values(p.id,p.name,p_room,p_text); end $$;
create function invite_friends(p_room int) returns void language sql security definer set search_path=public as $$
 insert into notifications(user_id,room_id,text) select f.followee,p_room,p.name||' invited you to room '||p_room
 from follows f join follows b on b.follower=f.followee and b.followee=f.follower join profiles p on p.id=f.follower
 where f.follower=auth.uid() and exists(select 1 from room_members where user_id=auth.uid() and room_id=p_room) $$;
create function rocket_news() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into world_chat(room_id,text) values(new.room_id,'Rocket launched in room '||new.room_id); return new; end $$;
create trigger rocket_news after insert on room_events for each row when(new.kind='rocket') execute function rocket_news();

create table leaderboard(month date, category text, user_id uuid references profiles, primary key(month,category));
alter table leaderboard enable row level security;
create function monthly_leaders() returns table(category text,user_id uuid,name text,avatar_url text) language sql stable security definer set search_path=public as $$
 with m as(select date_trunc('month',now() at time zone 'Asia/Kolkata') s),
 g as(select 'gifter' c,t.user_id u from transactions t,m where t.reason='gift' and t.created_at at time zone 'Asia/Kolkata'>=m.s group by t.user_id order by sum(t.amount) limit 1),
 o as(select l.category c,l.user_id u from leaderboard l,m where l.month=m.s::date),
 x as(select * from o union all select * from g where not exists(select 1 from o where c='gifter'))
 select x.c,p.id,p.name,p.avatar_url from x join profiles p on p.id=x.u $$;

revoke execute on function equip,announce_entry,world_post,invite_friends,monthly_leaders from public,anon;
grant execute on function equip,announce_entry,world_post,invite_friends,monthly_leaders to authenticated;
alter publication supabase_realtime add table room_messages,world_chat,notifications;
create extension if not exists pg_cron;
do $$ begin
  if exists(select 1 from pg_extension where extname='pg_cron') then
    perform cron.schedule('chat-clean','* * * * *',$$delete from public.world_chat where created_at<now()-interval '10 minutes'$$);
  end if;
end $$;


-- ============================================================
-- FILE: part4_wallet.sql
-- ============================================================
create or replace function send_gift(p_room int,p_to uuid,p_amount bigint) returns void language plpgsql security definer set search_path=public as $$
declare r rooms; me uuid:=auth.uid(); total bigint; need bigint; reward bigint;
begin
 if p_amount not in(5000,100000,1000000,10000000,15000000,50000000,100000000) or p_to=me then raise exception 'Invalid gift'; end if;
 select * into r from rooms where id=p_room for update;
 if (select count(*) from room_members where room_id=p_room and user_id in(me,p_to))<2 then raise exception 'Both users must be in the room'; end if;
 update profiles set coins=coins-p_amount, spent=spent+p_amount where id=me and coins>=p_amount;
 if not found then raise exception 'Not enough coins'; end if;
 update profiles set coins=coins+p_amount/2 where id=p_to;
 insert into transactions(user_id,amount,reason) values(me,-p_amount,'gift'),(p_to,p_amount/2,'gift received');
 insert into room_events(room_id,kind,data) values(p_room,'gift',jsonb_build_object('amount',p_amount));
 if r.rocket_ends is null or r.rocket_ends<now() then r.rocket_level:=1; r.rocket_spend:=0; r.rocket_ends:=now()+interval '59 minutes 59 seconds'; end if;
 total:=r.rocket_spend+p_amount;
 need:=(array[1,3,4,5,6])[r.rocket_level]*1000000;
 if total>=need then
  reward:=(array[100000,200000,300000,500000,5000000])[r.rocket_level];
  reward:=reward/greatest(1,(select count(*) from room_members where room_id=p_room and seat is not null and seen_at>now()-interval '90 seconds'));
  with paid as (update profiles set coins=coins+reward where id in(select user_id from room_members
    where room_id=p_room and seat is not null and seen_at>now()-interval '90 seconds') returning id)
  insert into transactions(user_id,amount,reason) select id,reward,'rocket' from paid;
  insert into room_events(room_id,kind,data) values(p_room,'rocket',jsonb_build_object('level',r.rocket_level));
  r.level:=r.level+1; total:=0;
  if r.rocket_level=5 then r.rocket_level:=1; r.rocket_ends:=null; else r.rocket_level:=r.rocket_level+1; end if;
 end if;
 update rooms set level=r.level,rocket_level=r.rocket_level,rocket_spend=total,rocket_ends=r.rocket_ends where id=p_room;
end $$;


alter table rooms add member_invite boolean not null default true;
create function set_member_invite(p_room int,p_on boolean) returns void language sql security definer set search_path=public as
$$ update rooms set member_invite=p_on where id=p_room and owner=auth.uid() $$;
create function check_invite() returns trigger language plpgsql security definer set search_path=public as $$
begin if new.room_id is not null and auth.uid() is not null and not (tg_table_name='world_chat' and new.user_id is null) and not exists(select 1 from rooms r join room_members m on m.room_id=r.id
 where r.id=new.room_id and m.user_id=auth.uid() and (r.member_invite or r.owner=auth.uid())) then raise exception 'Only the host can invite'; end if; return new; end $$;
create trigger wc_invite before insert on world_chat for each row execute function check_invite();
create trigger friend_invite before insert on notifications for each row execute function check_invite();

create table reports(id bigint generated always as identity primary key, reporter uuid default auth.uid(), target uuid references profiles, reason text not null, created_at timestamptz default now());
create function is_staff() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from profiles where id=auth.uid() and role in('employee','admin')) $$;
create table products(id text primary key, paise int, coins bigint, days int);
insert into products values('vip_99',9900,285714,7),('vip_399',39900,666667,30),('vip_999',99900,164384,365),
('top_99',9900,1500000,null),('top_150',15000,3000000,null),('top_200',20000,5000000,null),('top_5000',500000,5000000000,null),('top_10000',1000000,15000000000,null);
create table payments(order_id text primary key, user_id uuid references profiles, product text references products, payment_id text, paid boolean default false, created_at timestamptz default now());
create table vip(user_id uuid references profiles, plan text references products, expires_at timestamptz, claims int default 0, claimed_on date, primary key(user_id,plan));
create table partner_requests(user_id uuid primary key references profiles, status text default 'pending', created_at timestamptz default now());
create table rewards(user_id uuid, key text, primary key(user_id,key));
create table support_messages(id bigint generated always as identity primary key, user_id uuid references profiles, sender uuid default auth.uid() references profiles,
 name text, text text, image text, created_at timestamptz default now());
do $$ declare t text; begin foreach t in array array['reports','products','payments','vip','partner_requests','rewards','support_messages'] loop execute format('alter table %I enable row level security',t); end loop; end $$;
create policy w on reports for insert to authenticated with check(reporter=auth.uid());
create policy r on reports for select using(is_staff());
create policy r on vip for select using(user_id=auth.uid());
create policy r on partner_requests for select using(user_id=auth.uid() or is_staff());
create policy r on support_messages for select using(user_id=auth.uid() or is_staff());
create policy w on support_messages for insert to authenticated with check(sender=auth.uid() and (user_id=auth.uid() or is_staff()) and name=(select name from profiles where id=auth.uid()));
alter publication supabase_realtime add table support_messages;
insert into storage.buckets(id,name,public) values('support','support',false) on conflict do nothing;
create policy support_up on storage.objects for insert to authenticated with check(bucket_id='support' and (storage.foldername(name))[1]=auth.uid()::text);
create policy support_read on storage.objects for select to authenticated using(bucket_id='support' and ((storage.foldername(name))[1]=auth.uid()::text or is_staff()));

create function give(p_user uuid,p_amount bigint,p_reason text) returns void language sql security definer set search_path=public as
$$ update profiles set coins=coins+p_amount where id=p_user; insert into transactions(user_id,amount,reason) values(p_user,p_amount,p_reason) $$;
create function fulfil(p_order text,p_payment text) returns void language plpgsql security definer set search_path=public as $$
declare o payments; x products; begin
 update payments set paid=true,payment_id=p_payment where order_id=p_order and not paid returning * into o;
 if o.order_id is null then return; end if;
 select * into x from products where id=o.product;
 if x.days is null then perform give(o.user_id,x.coins,'topup'); return; end if;
 insert into vip as v(user_id,plan,expires_at) values(o.user_id,x.id,now()+make_interval(days=>x.days))
 on conflict(user_id,plan) do update set expires_at=greatest(v.expires_at,now())+make_interval(days=>x.days),
  claims=case when v.expires_at<now() then 0 else v.claims-x.days end;
 insert into notifications(user_id,text) values(o.user_id,'Congratulations! You unlocked your VIP frame and entry. Check Assets in Wallet.'); end $$;
create function claim(p_what text) returns void language plpgsql security definer set search_path=public as $$
declare me uuid:=auth.uid(); d date:=(now() at time zone 'Asia/Kolkata')::date; x products; begin
 if me is null then raise exception 'Sign in first'; end if;
 if p_what='daily' then insert into rewards values(me,'daily '||d) on conflict do nothing;
  if not found then raise exception 'Already claimed today'; end if;
  perform give(me,500000,'daily'); return; end if;
 select * into x from products where id=p_what;
 update vip set claims=claims+1,claimed_on=d where user_id=me and plan=p_what and expires_at>now() and claims<x.days and claimed_on is distinct from d;
 if not found then raise exception 'Nothing to claim today'; end if;
 perform give(me,x.coins,'vip daily'); end $$;
create function apply_partner() returns void language plpgsql security definer set search_path=public as $$
begin if not exists(select 1 from payments where user_id=auth.uid() and paid) then raise exception 'Buy a VIP plan or top-up first'; end if;
 insert into partner_requests(user_id) values(auth.uid()) on conflict do nothing; end $$;
create or replace function equip(p_kind text,p_badge text) returns void language plpgsql security definer set search_path=public as $$
declare ok boolean; begin
 if p_badge is null then ok:=true;
 elsif p_badge like 'vip%' then ok:=exists(select 1 from vip where user_id=auth.uid() and plan=p_badge and expires_at>now());
 elsif p_badge='partner' then ok:=exists(select 1 from partner_requests where user_id=auth.uid() and status='approved');
 else ok:=(select level from profiles where id=auth.uid())>=(array[1,10,20,30,40,50,60,70,80,90,100])[array_position(array['Bronze','Gold','Platinum','Diamond','Master Diamond','Elite Diamond','Supreme Diamond','Heroic','Supreme Heroic','Master','Grandmaster'],p_badge)]; end if;
 if ok is not true then raise exception 'Still locked'; end if;
 if p_kind='frame' then update profiles set equipped_frame=p_badge where id=auth.uid();
 else update profiles set equipped_entry=p_badge where id=auth.uid(); end if; end $$;
create function expire_vip() returns void language sql security definer set search_path=public as $$
 update profiles p set equipped_frame=case when exists(select 1 from vip v where v.user_id=p.id and v.plan=p.equipped_frame and v.expires_at>now()) then equipped_frame when equipped_frame like 'vip%' then null else equipped_frame end,
 equipped_entry=case when exists(select 1 from vip v where v.user_id=p.id and v.plan=p.equipped_entry and v.expires_at>now()) then equipped_entry when equipped_entry like 'vip%' then null else equipped_entry end
 where equipped_frame like 'vip%' or equipped_entry like 'vip%' $$;
do $$ begin
  if exists(select 1 from pg_extension where extname='pg_cron') then
    perform cron.schedule('vip-expiry','* * * * *','select public.expire_vip()');
  end if;
end $$;

-- free coins: room time, seat fill, follower milestones
alter table room_members add paid_at timestamptz default now();
create function room_time() returns trigger language plpgsql security definer set search_path=public as $$
declare m int; begin
 if new.seen_at-old.seen_at>interval '90 seconds' then new.paid_at:=new.seen_at; return new; end if;
 m:=floor(extract(epoch from new.seen_at-old.paid_at)/60);
 if m>0 then perform give(new.user_id,5000*m,'room time'); new.paid_at:=old.paid_at+make_interval(mins=>m); end if; return new; end $$;
create trigger room_time before update of seen_at on room_members for each row execute function room_time();
create function seat_fill() returns trigger language plpgsql security definer set search_path=public as $$
declare o uuid; begin select owner into o from rooms where id=new.room_id;
 if new.seat is null or o=new.user_id then return new; end if;
 insert into rewards values(o,'seat '||new.user_id) on conflict do nothing;
 if found then perform give(o,500000,'seat fill'); end if; return new; end $$;
create trigger seat_fill after update of seat on room_members for each row execute function seat_fill();
create function milestone() returns trigger language plpgsql security definer set search_path=public as $$
declare n int; begin select count(*) into n from follows where followee=new.followee;
 if n in(100,200,300,400,500,600,700,800,900,1000) then insert into rewards values(new.followee,'followers '||n) on conflict do nothing;
  if found then perform give(new.followee,case n when 100 then 50000000 when 1000 then 2000000000 else 1000000000 end,'followers'); end if; end if; return new; end $$;
create trigger milestone after insert on follows for each row execute function milestone();

revoke execute on function give,fulfil,expire_vip from public,anon,authenticated;
grant execute on function fulfil to service_role;
revoke execute on function claim,apply_partner,set_member_invite from public,anon;
grant execute on function claim,apply_partner,set_member_invite to authenticated;


-- ============================================================
-- FILE: part5_staff.sql
-- ============================================================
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


-- ============================================================
-- FILE: part6_social.sql
-- ============================================================
alter table profiles add banner_url text, add link text check(link ~ '^https://');
grant update(banner_url,link) on profiles to authenticated;
create policy edit_dob on profile_private for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
alter table follows add accepted boolean not null default true;
alter table notifications add kind text default 'info', add actor uuid references profiles;
create table dms(id bigint generated always as identity primary key, sender uuid default auth.uid() references profiles, receiver uuid references profiles, text text not null check(length(text) between 1 and 500), created_at timestamptz default now());
create table posts(id bigint generated always as identity primary key, user_id uuid default auth.uid() references profiles, image text not null, caption text check(length(caption)<=300), story boolean not null default false, created_at timestamptz default now());
create table likes(post_id bigint references posts on delete cascade, user_id uuid default auth.uid() references profiles, primary key(post_id,user_id));
create table comments(id bigint generated always as identity primary key, post_id bigint references posts on delete cascade, user_id uuid default auth.uid() references profiles, text text not null check(length(text) between 1 and 300));
create function can_see(p uuid) returns boolean language sql stable security definer set search_path=public as
$$ select p=auth.uid() or is_staff() or exists(select 1 from profiles where id=p and not coalesce(is_private,false)) or exists(select 1 from follows where follower=auth.uid() and followee=p and accepted) $$;
alter table dms enable row level security; alter table posts enable row level security; alter table likes enable row level security; alter table comments enable row level security;
create policy r on dms for select to authenticated using(auth.uid() in(sender,receiver));
create policy w on dms for insert to authenticated with check(sender=auth.uid() and receiver<>auth.uid() and not exists(select 1 from profiles where id=auth.uid() and banned_until>now()));
create policy r on posts for select to authenticated using(can_see(user_id) and (not story or created_at>now()-interval '24 hours'));
create policy w on posts for insert to authenticated with check(user_id=auth.uid() and not exists(select 1 from profiles where id=auth.uid() and banned_until>now()));
create policy d on posts for delete to authenticated using(user_id=auth.uid());
create policy r on likes for select to authenticated using(exists(select 1 from posts p where p.id=post_id));
create policy w on likes for insert to authenticated with check(user_id=auth.uid() and exists(select 1 from posts p where p.id=post_id));
create policy d on likes for delete to authenticated using(user_id=auth.uid());
create policy r on comments for select to authenticated using(exists(select 1 from posts p where p.id=post_id));
create policy w on comments for insert to authenticated with check(user_id=auth.uid() and exists(select 1 from posts p where p.id=post_id));
alter publication supabase_realtime add table dms;

create function guard_profile() returns trigger language plpgsql security definer set search_path=public as $$
begin if (new.banner_url is distinct from old.banner_url or new.link is distinct from old.link) and not exists(select 1 from vip where user_id=new.id and expires_at>now()) then raise exception 'Banner and link need active VIP'; end if;
 if old.is_private and not new.is_private then update follows set accepted=true where followee=new.id; end if; return new; end $$;
create trigger guard_profile before update of banner_url,link,is_private on profiles for each row execute function guard_profile();
create function follow_state() returns trigger language plpgsql security definer set search_path=public as $$
begin new.accepted:=not coalesce((select is_private from profiles where id=new.followee),false); return new; end $$;
create trigger follow_state before insert on follows for each row execute function follow_state();
create function tell() returns trigger language plpgsql security definer set search_path=public as $$
declare n text; o uuid; begin
 if tg_table_name='follows' then select name into n from profiles where id=new.follower;
  insert into notifications(user_id,actor,kind,text) values(new.followee,new.follower,case when new.accepted then 'follow' else 'request' end,n||case when new.accepted then ' followed you' else ' wants to follow you' end);
 elsif tg_table_name='likes' then select user_id into o from posts where id=new.post_id; select name into n from profiles where id=new.user_id;
  if o<>new.user_id then insert into notifications(user_id,actor,text) values(o,new.user_id,n||' liked your post'); end if;
 else if exists(select 1 from rooms where id=new.room_id and owner=new.user_id) then
   insert into notifications(user_id,room_id,text) select f.follower,new.room_id,p.name||' is live' from follows f join profiles p on p.id=f.followee where f.followee=new.user_id and f.accepted
   and not exists(select 1 from notifications x where x.user_id=f.follower and x.room_id=new.room_id and x.created_at>now()-interval '1 hour'); end if;
 end if; return new; end $$;
drop trigger friend_invite on notifications;
create trigger tell after insert on follows for each row execute function tell();
create trigger tell after insert on likes for each row execute function tell();
create trigger tell after insert on room_members for each row execute function tell();
create function level_reward() returns trigger language plpgsql security definer set search_path=public as $$
declare l int; begin
 foreach l in array array[10,20,30,40,50,60,70,80,90,100] loop
  if old.level<l and new.level>=l then insert into notifications(user_id,text) values(new.id,'Congratulations! You unlocked the Level '||l||' badge, frame and entry. Check your Assets in Wallet.'); end if;
 end loop; return new; end $$;
create trigger level_reward after update of spent on profiles for each row execute function level_reward();
-- only accepted followers count
create or replace function milestone() returns trigger language plpgsql security definer set search_path=public as $$
declare n int; begin select count(*) into n from follows where followee=new.followee and accepted;
 if new.accepted and n in(100,200,300,400,500,600,700,800,900,1000) then insert into rewards values(new.followee,'followers '||n) on conflict do nothing;
  if found then perform give(new.followee,case n when 100 then 50000000 when 1000 then 2000000000 else 1000000000 end,'followers'); end if; end if; return new; end $$;
drop trigger milestone on follows;
create trigger milestone after insert or update on follows for each row execute function milestone();
create or replace function invite_friends(p_room int) returns void language plpgsql security definer set search_path=public as $$
begin if not exists(select 1 from rooms r join room_members m on m.room_id=r.id where r.id=p_room and m.user_id=auth.uid() and (r.member_invite or r.owner=auth.uid())) then raise exception 'Only the host can invite'; end if;
 insert into notifications(user_id,room_id,text) select f.followee,p_room,p.name||' invited you to room '||p_room
 from follows f join follows b on b.follower=f.followee and b.followee=f.follower and b.accepted join profiles p on p.id=f.follower where f.follower=auth.uid() and f.accepted; end $$;
create function accept_follow(p_from uuid) returns void language sql security definer set search_path=public as
$$ update follows set accepted=true where follower=p_from and followee=auth.uid() $$;
create function mutual(p uuid) returns boolean language sql stable security definer set search_path=public as
$$ select p=auth.uid() or (select count(*) from follows where accepted and ((follower=p and followee=auth.uid()) or (follower=auth.uid() and followee=p)))=2 $$;
create function follow_list(p_id uuid,p_following boolean) returns table(id uuid,name text) language sql stable security definer set search_path=public as
$$ select p.id,p.name from follows f join profiles p on p.id=case when p_following then f.followee else f.follower end
 where mutual(p_id) and f.accepted and case when p_following then f.follower else f.followee end=p_id $$;
create function profile_view(p_id uuid) returns jsonb language sql stable security definer set search_path=public as $$
 select jsonb_build_object('id',id,'uid',uid,'name',name,'level',level,'avatar',avatar_url,'frame',equipped_frame,'badge',badge,'locked',not can_see(id),'mutual',mutual(id),
  'follow',(select accepted from follows where follower=auth.uid() and followee=p.id))
 || case when can_see(id) then jsonb_build_object('bio',bio,'country',country,'state',state,
  'room_level',(select max(level) from rooms where owner=p.id),
  'banner',case when v then banner_url end,'link',case when v then link end,
  'posts',(select count(*) from posts where user_id=p.id and not story),
  'followers',(select count(*) from follows where followee=p.id and accepted),
  'following',(select count(*) from follows where follower=p.id and accepted)) else '{}' end
 from profiles p, lateral(select exists(select 1 from vip where user_id=p.id and expires_at>now()) v) x where id=p_id $$;
create function equip_badge(p text) returns void language plpgsql security definer set search_path=public as $$
begin if not coalesce(case when p='Partner' then exists(select 1 from partner_requests where user_id=auth.uid() and status='approved')
 else (select level from profiles where id=auth.uid())>=(array[1,10,20,30,40,50,60,70,80,90,100])[array_position(array['Bronze','Gold','Platinum','Diamond','Master Diamond','Elite Diamond','Supreme Diamond','Heroic','Supreme Heroic','Master','Grandmaster'],p)] end,false)
 then raise exception 'Still locked'; end if; update profiles set badge=p where id=auth.uid(); end $$;
revoke execute on function accept_follow,follow_list,profile_view,equip_badge,can_see,mutual from public,anon;
grant execute on function accept_follow,follow_list,profile_view,equip_badge,can_see,mutual to authenticated;


-- ============================================================
-- FILE: part7_final.sql
-- ============================================================
-- games: points only, never coins
create table game_points(user_id uuid primary key references profiles, points bigint not null default 0);
create table game_secret(seed text); insert into game_secret values(gen_random_uuid()::text);
create table arcade_picks(game text, round bigint, user_id uuid references profiles, choice text, scored boolean default false, primary key(game,round,user_id));
create table matches(id bigint generated always as identity primary key, kind text check(kind in('ludo','run')), host uuid references profiles, roll int, done boolean default false, created_at timestamptz default now());
create table match_players(match_id bigint references matches on delete cascade, user_id uuid references profiles, value int, primary key(match_id,user_id));
create function add_points(u uuid,n int) returns void language sql security definer set search_path=public as
$$ insert into game_points values(u,n) on conflict(user_id) do update set points=game_points.points+n $$;
create function arcade(p_game text,p_choice text default null) returns jsonb language plpgsql security definer set search_path=public as $$
declare me uuid:=auth.uid(); len int:=case p_game when 'horse' then 90 else 45 end; e bigint:=extract(epoch from now()); r bigint; t int; res int; x record; won int;
begin
 if me is null or p_game not in('horse','roulette') then raise exception 'Not allowed'; end if;
 r:=e/len; t:=e%len;
 if p_choice is not null then if t>=30 then raise exception 'Picking is closed'; end if;
  insert into arcade_picks values(p_game,r,me,p_choice) on conflict(game,round,user_id) do update set choice=excluded.choice; end if;
 for x in select a.* from arcade_picks a where a.user_id=me and a.game=p_game and not a.scored and (a.round<r or (a.round=r and t>=len-1)) loop
  res:=abs(hashtext((select seed from game_secret)||p_game||x.round)::bigint)%case p_game when 'horse' then 100 else 37 end;
  if p_game='horse' then res:=(array(select h from unnest(array[28,17,9,21,12,8,5]) with ordinality w(n,h), generate_series(1,n)))[res+1];
   won:=case when x.choice=res::text then (array[30,50,90,40,70,120,200])[res] else 0 end;
  else won:=case when x.choice=res::text then 360 when res=0 then 0
    when (x.choice='odd' and res%2=1) or (x.choice='even' and res%2=0) or (x.choice='low' and res<19) or (x.choice='high' and res>18)
     or (x.choice in('red','black') and (x.choice='red')=(res=any(array[1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]))) then 20 else 0 end; end if;
  perform add_points(me,won); update arcade_picks set scored=true where game=p_game and round=x.round and user_id=me;
 end loop;
 -- result is revealed only after picking closes
 if t>=30 then res:=abs(hashtext((select seed from game_secret)||p_game||r)::bigint)%case p_game when 'horse' then 100 else 37 end;
  if p_game='horse' then res:=(array(select h from unnest(array[28,17,9,21,12,8,5]) with ordinality w(n,h), generate_series(1,n)))[res+1]; end if;
 else res:=null; end if;
 return jsonb_build_object('t',t,'len',len,'result',res,'points',coalesce((select points from game_points where user_id=me),0));
end $$;
-- action: create, join, value, roll, finish, invite. 0-59s join, ludo picks 59-89s
create function match_action(p_action text,p_id bigint default null,p_value int default null,p_kind text default null) returns bigint language plpgsql security definer set search_path=public as $$
declare me uuid:=auth.uid(); m matches; age numeric; n text; begin
 if p_action='create' then insert into matches(kind,host) values(p_kind,me) returning * into m; insert into match_players(match_id,user_id) values(m.id,me); return m.id; end if;
 select * into m from matches where id=p_id for update; age:=extract(epoch from now()-m.created_at);
 if m.id is null or me is null then raise exception 'Game not found'; end if;
 if p_action='join' and age<59 then insert into match_players(match_id,user_id) values(p_id,me) on conflict do nothing;
 elsif p_action='invite' and m.host=me and age<59 then select name into n from profiles where id=me;
  insert into notifications(user_id,text) select f.followee,n||' invited you to a game. Open Game to join.' from follows f join follows b on b.follower=f.followee and b.followee=me and b.accepted where f.follower=me and f.accepted;
 elsif p_action='value' and not m.done and ((m.kind='ludo' and age between 59 and 89 and p_value between 1 and 6) or (m.kind='run' and p_value between 0 and age-57))
  then update match_players set value=p_value where match_id=p_id and user_id=me and (m.kind='ludo' or value is null);
 elsif p_action='roll' and m.kind='ludo' and m.host=me and age>89 and not m.done then m.roll:=floor(random()*6)+1; update matches set roll=m.roll,done=true where id=p_id;
  if (select count(*) from match_players where match_id=p_id)>1 then perform add_points(user_id,100) from match_players where match_id=p_id and value=m.roll; end if;
 elsif p_action='finish' and m.kind='run' and age>185 and not m.done then update matches set done=true where id=p_id;
  if (select count(*) from match_players where match_id=p_id)>1 then perform add_points(user_id,100) from match_players where match_id=p_id and value=(select max(value) from match_players where match_id=p_id); end if;
 else raise exception 'Not possible right now'; end if; return p_id; end $$;

-- private details: readable only through my_profile() and profile_view()
revoke select on profiles from anon,authenticated;
grant select(id,uid,name,avatar_url,level,badge,role,banned_until,is_private,equipped_frame,equipped_entry) on profiles to authenticated;
create function my_profile() returns setof profiles language sql stable security definer set search_path=public as $$ select * from profiles where id=auth.uid() $$;

create table blocks(blocker uuid default auth.uid() references profiles, blocked uuid references profiles, primary key(blocker,blocked));
create function blocked(p uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from blocks where (blocker=auth.uid() and blocked=p) or (blocker=p and blocked=auth.uid())) $$;
create or replace function can_see(p uuid) returns boolean language sql stable security definer set search_path=public as
$$ select p=auth.uid() or is_staff() or (not blocked(p) and (exists(select 1 from profiles where id=p and not coalesce(is_private,false)) or exists(select 1 from follows where follower=auth.uid() and followee=p and accepted))) $$;
create function on_block() returns trigger language plpgsql security definer set search_path=public as
$$ begin delete from follows where (follower=new.blocker and followee=new.blocked) or (follower=new.blocked and followee=new.blocker); return new; end $$;
create trigger on_block after insert on blocks for each row execute function on_block();
create policy nb on follows as restrictive for insert to authenticated with check(not blocked(followee));
create policy nb on dms as restrictive for all to authenticated using(not blocked(case when sender=auth.uid() then receiver else sender end)) with check(not blocked(receiver));
create policy nb on comments as restrictive for select to authenticated using(not blocked(user_id));
create policy nb on world_chat as restrictive for select to authenticated using(user_id is null or not blocked(user_id));
create policy nb on room_messages as restrictive for select to authenticated using(not blocked(user_id));
do $$ declare t text; begin
 foreach t in array array['posts','comments','world_chat','room_messages'] loop execute format('create policy mod on %I for delete to authenticated using(is_staff())',t); end loop;
 foreach t in array array['game_points','game_secret','arcade_picks','matches','match_players','blocks','push_tokens'] loop
  if t='push_tokens' then create table push_tokens(token text primary key, user_id uuid references profiles); end if;
  execute format('alter table %I enable row level security',t); end loop; end $$;
create policy r on matches for select to authenticated using(true);
create policy r on match_players for select to authenticated using(true);
create policy own on blocks to authenticated using(blocker=auth.uid()) with check(blocker=auth.uid() and blocked<>auth.uid());
create function save_token(p text) returns void language sql security definer set search_path=public as
$$ insert into push_tokens values(p,auth.uid()) on conflict(token) do update set user_id=auth.uid() $$;
create function announce(p_text text) returns void language plpgsql security definer set search_path=public as
$$ begin perform need(true); insert into notifications(user_id,text) select id,p_text from profiles; end $$;
revoke execute on function add_points from public,anon,authenticated;
revoke execute on function arcade,match_action,my_profile,save_token,announce from public,anon;
grant execute on function arcade,match_action,my_profile,save_token,announce to authenticated;

