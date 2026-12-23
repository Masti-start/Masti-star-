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
