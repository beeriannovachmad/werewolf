-- Recovery tokens: lets a player re-attach to their seat from a new device (personal QR / link).
-- Readable only by the room's GM and by the player who owns it. A claim moves the seat to the new session.
create table player_tokens (
  player_id uuid primary key references players on delete cascade,
  room_id uuid not null references rooms on delete cascade,
  token text not null unique
);
alter table player_tokens enable row level security;
create policy tokens_r on player_tokens for select to authenticated using (is_gm(room_id) or owns_player(player_id));
revoke all on player_tokens from anon, authenticated;
grant select on player_tokens to authenticated;
insert into player_tokens(player_id,room_id,token) select id,room_id,replace(gen_random_uuid()::text,'-','') from players on conflict do nothing;

create or replace function join_room(p_code text, p_nick text) returns uuid language plpgsql security definer set search_path=public as $$
declare x rooms; pid uuid; begin
  if auth.uid() is null then raise exception 'login_required'; end if;
  select * into x from rooms where code=upper(trim(p_code));
  if x.id is null then raise exception 'room_not_found'; end if;
  select id into pid from players where room_id=x.id and user_id=auth.uid();
  if pid is not null then return x.id; end if;  -- reconnect
  if x.status<>'waiting' or x.phase<>'lobby' then raise exception 'room_closed'; end if;
  if (select count(*) from players where room_id=x.id)>=20 then raise exception 'room_full'; end if;
  insert into players(room_id,user_id,nickname) values (x.id,auth.uid(),trim(p_nick)) returning id into pid;
  insert into player_tokens(player_id,room_id,token) values (pid,x.id,replace(gen_random_uuid()::text,'-',''));
  return x.id; end $$;

create function claim_player(p_token text) returns text language plpgsql security definer set search_path=public as $$
declare pid uuid; rid uuid; begin
  if auth.uid() is null then raise exception 'login_required'; end if;
  select player_id, room_id into pid, rid from player_tokens where token=lower(trim(p_token));
  if pid is null then raise exception 'bad_token'; end if;
  if is_gm(rid) then raise exception 'gm_cannot_play'; end if;
  if exists(select 1 from players where room_id=rid and user_id=auth.uid() and id<>pid) then raise exception 'already_in_room'; end if;
  update players set user_id=auth.uid() where id=pid;
  return (select code from rooms where id=rid); end $$;

create function regen_token(p_player uuid) returns void language plpgsql security definer set search_path=public as $$
declare r uuid; begin select room_id into r from players where id=p_player; perform _gm(r);
  update player_tokens set token=replace(gen_random_uuid()::text,'-','') where player_id=p_player; end $$;

revoke execute on function claim_player, regen_token from public, anon;
grant execute on function claim_player, regen_token to authenticated;
