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
