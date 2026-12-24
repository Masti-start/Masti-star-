-- Masti Star: 1 Room Per User Limit + Owner Delete Room RPC & RLS Policy
-- Run this once in Supabase SQL Editor.

create or replace function create_room(p_name text, p_pass text)
returns int
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  n int;
begin
  if auth.uid() is null then
    raise exception 'Please sign in first';
  end if;
  if exists(select 1 from rooms where owner = auth.uid()) then
    raise exception 'You already have an active room. Delete it before creating another.';
  end if;
  loop
    n := floor(random() * 9990000 + 10000);
    exit when not exists(select 1 from rooms where id = n);
  end loop;
  insert into rooms(id, owner, name, is_private)
  values(n, auth.uid(), p_name, coalesce(p_pass, '') <> '');
  if coalesce(p_pass, '') <> '' then
    insert into room_secrets values(n, crypt(p_pass, gen_salt('bf')));
  end if;
  return n;
end $$;

create or replace function delete_room(p_room int)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  r rooms;
begin
  select * into r from rooms where id = p_room;
  if r.id is null then
    raise exception 'Room not found';
  end if;
  if r.owner <> auth.uid() and not coalesce(is_staff(), false) then
    raise exception 'Only the room owner can delete this room';
  end if;
  delete from rooms where id = p_room;
end $$;

drop policy if exists owner_del on rooms;
create policy owner_del on rooms for delete to authenticated using (owner = auth.uid());

revoke execute on function create_room(text, text), delete_room(int) from public, anon;
grant execute on function create_room(text, text), delete_room(int) to authenticated;
