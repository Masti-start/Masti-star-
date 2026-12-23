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
