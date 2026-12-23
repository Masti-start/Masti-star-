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
