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
