-- Werewolf Digital Board Game — schema, RLS, game logic (all authoritative logic lives here)
-- Players use Supabase ANONYMOUS sign-in; Game Masters use email login (non-anonymous).
create extension if not exists pgcrypto;

create table rooms (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null check (char_length(name) between 1 and 40),
  gm_id uuid not null,
  status text not null default 'waiting' check (status in ('waiting','in_progress','finished','cancelled')),
  phase text not null default 'lobby' check (phase in ('lobby','reveal','night','day','vote','between','over')),
  day int not null default 0,
  winner text,
  created_at timestamptz not null default now()
);
create table players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms on delete cascade,
  user_id uuid not null,
  nickname text not null check (char_length(nickname) between 1 and 16),
  alive boolean not null default true,
  joined_at timestamptz not null default now(),
  unique (room_id, user_id), unique (room_id, nickname)
);
create table player_roles (
  player_id uuid primary key references players on delete cascade,
  room_id uuid not null references rooms on delete cascade,
  role text not null check (role in ('wolf','seer','doctor','villager','jester')),
  info text not null default '',
  opened boolean not null default false
);
create table actions (
  id bigserial primary key,
  room_id uuid not null references rooms on delete cascade,
  day int not null, player_id uuid not null references players on delete cascade,
  kind text not null check (kind in ('kill','check','protect')),
  target_id uuid not null references players on delete cascade,
  unique (room_id, day, player_id)
);
create table votes (
  id bigserial primary key,
  room_id uuid not null references rooms on delete cascade,
  day int not null, voter_id uuid not null references players on delete cascade,
  target_id uuid not null references players on delete cascade,
  unique (room_id, day, voter_id)
);
create table events (
  id bigserial primary key,
  room_id uuid not null references rooms on delete cascade,
  day int not null, text text not null, created_at timestamptz not null default now()
);

-- helpers (SECURITY DEFINER avoids RLS recursion)
create function is_gm(r uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from rooms where id=r and gm_id=auth.uid()) $$;
create function is_member(r uuid) returns boolean language sql stable security definer set search_path=public as
$$ select is_gm(r) or exists(select 1 from players where room_id=r and user_id=auth.uid()) $$;
create function owns_player(p uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from players where id=p and user_id=auth.uid()) $$;
create function my_player(r uuid) returns uuid language sql stable security definer set search_path=public as
$$ select id from players where room_id=r and user_id=auth.uid() $$;

-- RLS: read-only for clients; every write goes through RPCs below
alter table rooms enable row level security; alter table players enable row level security;
alter table player_roles enable row level security; alter table actions enable row level security;
alter table votes enable row level security; alter table events enable row level security;
create policy rooms_r on rooms for select to authenticated using (is_member(id));
create policy players_r on players for select to authenticated using (is_member(room_id));
create policy roles_r on player_roles for select to authenticated using (is_gm(room_id) or owns_player(player_id));
create policy actions_r on actions for select to authenticated using (is_gm(room_id));
create policy votes_r on votes for select to authenticated using (is_gm(room_id));
create policy events_r on events for select to authenticated using (is_member(room_id));
revoke all on rooms, players, player_roles, actions, votes, events from anon, authenticated;
grant select on rooms, players, player_roles, actions, votes, events to authenticated;

-- internal utils
create function _gm(r uuid) returns rooms language plpgsql security definer set search_path=public as $$
declare x rooms; begin
  select * into x from rooms where id=r for update;
  if x.id is null or x.gm_id is distinct from auth.uid() then raise exception 'forbidden'; end if; return x; end $$;
create function _ev(r uuid, d int, t text) returns void language sql security definer set search_path=public as
$$ insert into events(room_id,day,text) values (r,d,t) $$;
create function _win(r uuid) returns text language sql security definer set search_path=public as $$
  select case
    when w=0 then 'villagers' when w>=o then 'werewolves' else null end
  from (select count(*) filter (where pr.role='wolf') w, count(*) filter (where pr.role<>'wolf') o
        from players p join player_roles pr on pr.player_id=p.id where p.room_id=r and p.alive) s $$;
create function _finish(r uuid, w text) returns void language plpgsql security definer set search_path=public as $$
begin update rooms set phase='over', status='finished', winner=w where id=r;
  perform _ev(r,(select day from rooms where id=r),'Game selesai. Pemenang: '||w); end $$;
create function _kill(r uuid, p uuid, d int) returns void language plpgsql security definer set search_path=public as $$
declare n text; ro text; begin
  update players set alive=false where id=p returning nickname into n;
  select role into ro from player_roles where player_id=p;
  perform _ev(r,d,n||' tereliminasi. Perannya: '||ro); end $$;

-- RPCs
create function create_room(p_name text) returns rooms language plpgsql security definer set search_path=public as $$
declare c text; x rooms; i int; alpha text:='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'gm_login_required'; end if;
  loop c:=''; for i in 1..5 loop c:=c||substr(alpha,1+floor(random()*32)::int,1); end loop;
    exit when not exists(select 1 from rooms where code=c); end loop;
  insert into rooms(code,name,gm_id) values (c,trim(p_name),auth.uid()) returning * into x; return x; end $$;

create function join_room(p_code text, p_nick text) returns uuid language plpgsql security definer set search_path=public as $$
declare x rooms; pid uuid; begin
  if auth.uid() is null then raise exception 'login_required'; end if;
  select * into x from rooms where code=upper(trim(p_code));
  if x.id is null then raise exception 'room_not_found'; end if;
  select id into pid from players where room_id=x.id and user_id=auth.uid();
  if pid is not null then return x.id; end if;  -- reconnect
  if x.status<>'waiting' or x.phase<>'lobby' then raise exception 'room_closed'; end if;
  if (select count(*) from players where room_id=x.id)>=20 then raise exception 'room_full'; end if;
  insert into players(room_id,user_id,nickname) values (x.id,auth.uid(),trim(p_nick));
  return x.id; end $$;

create function kick_player(p uuid) returns void language plpgsql security definer set search_path=public as $$
declare r uuid; begin select room_id into r from players where id=p; perform _gm(r);
  if (select phase from rooms where id=r)<>'lobby' then raise exception 'game_started'; end if;
  delete from players where id=p; end $$;

create function start_game(p_room uuid, p_roles text[]) returns void language plpgsql security definer set search_path=public as $$
declare x rooms; n int; begin x:=_gm(p_room);
  if x.phase<>'lobby' then raise exception 'bad_phase'; end if;
  select count(*) into n from players where room_id=p_room;
  if n<4 or n<>coalesce(array_length(p_roles,1),0) then raise exception 'role_count_mismatch'; end if;
  if not (select count(*) filter (where r='wolf')>=1 from unnest(p_roles) r) then raise exception 'need_wolf'; end if;
  insert into player_roles(player_id,room_id,role)
  select p.id,p_room,r.role from
    (select id,row_number() over (order by gen_random_uuid()) rn from players where room_id=p_room) p
    join (select role,row_number() over (order by gen_random_uuid()) rn from unnest(p_roles) role) r using (rn);
  update rooms set phase='reveal',status='in_progress',day=1 where id=p_room;
  perform _ev(p_room,1,'Peran telah dibagikan.'); end $$;

create function mark_opened() returns void language sql security definer set search_path=public as
$$ update player_roles set opened=true where player_id in (select id from players where user_id=auth.uid()) $$;

create function start_night(p_room uuid) returns void language plpgsql security definer set search_path=public as $$
declare x rooms; begin x:=_gm(p_room);
  if x.phase not in ('reveal','between') then raise exception 'bad_phase'; end if;
  update rooms set phase='night' where id=p_room; perform _ev(p_room,x.day,'Malam '||x.day||' dimulai.'); end $$;

create function submit_action(p_room uuid, p_target uuid) returns void language plpgsql security definer set search_path=public as $$
declare x rooms; me uuid; ro text; k text; begin
  select * into x from rooms where id=p_room; me:=my_player(p_room);
  if x.id is null or me is null or x.phase<>'night' then raise exception 'bad_phase'; end if;
  if not (select alive from players where id=me) then raise exception 'dead'; end if;
  select role into ro from player_roles where player_id=me;
  k:=case ro when 'wolf' then 'kill' when 'seer' then 'check' when 'doctor' then 'protect' end;
  if k is null then raise exception 'no_night_ability'; end if;
  if not exists(select 1 from players where id=p_target and room_id=p_room and alive) then raise exception 'bad_target'; end if;
  if k in ('kill','check') and p_target=me then raise exception 'bad_target'; end if;
  insert into actions(room_id,day,player_id,kind,target_id) values (p_room,x.day,me,k,p_target); -- unique => locked once
end $$;

create function resolve_night(p_room uuid) returns void language plpgsql security definer set search_path=public as $$
declare x rooms; tgt uuid; saved boolean; s record; w text; begin x:=_gm(p_room);
  if x.phase<>'night' then raise exception 'bad_phase'; end if;
  for s in select a.player_id, a.target_id from actions a join players p on p.id=a.player_id
           where a.room_id=p_room and a.day=x.day and a.kind='check' and p.alive loop
    update player_roles set info=trim(info||E'\nMalam '||x.day||': '||(select nickname from players where id=s.target_id)||' = '||
      case when (select role from player_roles where player_id=s.target_id)='wolf' then 'SERIGALA' else 'bukan serigala' end)
    where player_id=s.player_id;
  end loop;
  select a.target_id into tgt from actions a join players p on p.id=a.player_id
    where a.room_id=p_room and a.day=x.day and a.kind='kill' and p.alive
    group by a.target_id order by count(*) desc, random() limit 1;   -- tie: random among top
  saved:= tgt is not null and exists(select 1 from actions a join players p on p.id=a.player_id
    where a.room_id=p_room and a.day=x.day and a.kind='protect' and a.target_id=tgt and p.alive);
  if tgt is null then perform _ev(p_room,x.day,'Malam tenang, tidak ada korban.');
  elsif saved then perform _ev(p_room,x.day,'Ada serangan, tetapi korban berhasil diselamatkan.');
  else perform _kill(p_room,tgt,x.day); end if;
  w:=_win(p_room);
  if w is not null then perform _finish(p_room,w); else update rooms set phase='day' where id=p_room; end if; end $$;

create function start_vote(p_room uuid) returns void language plpgsql security definer set search_path=public as $$
declare x rooms; begin x:=_gm(p_room);
  if x.phase<>'day' then raise exception 'bad_phase'; end if;
  update rooms set phase='vote' where id=p_room; perform _ev(p_room,x.day,'Voting dimulai.'); end $$;

create function submit_vote(p_room uuid, p_target uuid) returns void language plpgsql security definer set search_path=public as $$
declare x rooms; me uuid; begin
  select * into x from rooms where id=p_room; me:=my_player(p_room);
  if x.id is null or me is null or x.phase<>'vote' then raise exception 'bad_phase'; end if;
  if not (select alive from players where id=me) then raise exception 'dead'; end if;
  if p_target=me or not exists(select 1 from players where id=p_target and room_id=p_room and alive) then raise exception 'bad_target'; end if;
  insert into votes(room_id,day,voter_id,target_id) values (p_room,x.day,me,p_target); end $$;

create function close_vote(p_room uuid) returns void language plpgsql security definer set search_path=public as $$
declare x rooms; top1 uuid; c1 int; c2 int; w text; begin x:=_gm(p_room);
  if x.phase<>'vote' then raise exception 'bad_phase'; end if;
  select target_id, n into top1, c1 from (select v.target_id, count(*) n from votes v join players p on p.id=v.voter_id
    where v.room_id=p_room and v.day=x.day and p.alive group by v.target_id order by n desc limit 1) q;
  select coalesce((select count(*) from votes v join players p on p.id=v.voter_id where v.room_id=p_room and v.day=x.day and p.alive
    group by v.target_id order by 1 desc offset 1 limit 1),0) into c2;
  if top1 is null or c1=c2 then perform _ev(p_room,x.day,'Voting seri atau kosong. Tidak ada eliminasi.');
  else perform _kill(p_room,top1,x.day);
    if (select role from player_roles where player_id=top1)='jester' then perform _finish(p_room,'jester'); return; end if;
  end if;
  w:=_win(p_room);
  if w is not null then perform _finish(p_room,w); else update rooms set phase='between', day=day+1 where id=p_room; end if; end $$;

create function end_game(p_room uuid, p_winner text) returns void language plpgsql security definer set search_path=public as $$
begin perform _gm(p_room); perform _finish(p_room, left(coalesce(p_winner,'dibatalkan GM'),30)); end $$;

create function reset_room(p_room uuid) returns void language plpgsql security definer set search_path=public as $$
begin perform _gm(p_room);
  delete from player_roles where room_id=p_room; delete from actions where room_id=p_room;
  delete from votes where room_id=p_room; delete from events where room_id=p_room;
  update players set alive=true where room_id=p_room;
  update rooms set phase='lobby',status='waiting',day=0,winner=null where id=p_room; end $$;

create function close_room(p_room uuid) returns void language plpgsql security definer set search_path=public as $$
begin perform _gm(p_room); delete from rooms where id=p_room; end $$;

-- only RPCs are callable; helpers stay internal
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function create_room, join_room, kick_player, start_game, mark_opened, start_night, submit_action,
  resolve_night, start_vote, submit_vote, close_vote, end_game, reset_room, close_room to authenticated;
grant execute on function is_gm, is_member, owns_player, my_player to authenticated;

-- realtime (Supabase)
do $$ begin if exists(select 1 from pg_publication where pubname='supabase_realtime') then
  alter publication supabase_realtime add table rooms, players, player_roles, events; end if; end $$;
