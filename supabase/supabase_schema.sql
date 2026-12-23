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
