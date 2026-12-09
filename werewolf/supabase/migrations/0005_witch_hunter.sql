-- New roles: witch (1 heal + 1 poison per game, max one potion per night), hunter (shoots when eliminated)
alter table player_roles drop constraint player_roles_role_check;
alter table player_roles add constraint player_roles_role_check check (role in ('wolf','seer','doctor','villager','jester','witch','hunter'));
alter table actions drop constraint actions_kind_check;
alter table actions add constraint actions_kind_check check (kind in ('kill','check','protect','heal','poison'));
alter table rooms drop constraint rooms_phase_check;
alter table rooms add constraint rooms_phase_check check (phase in ('lobby','reveal','night','day','vote','between','over','hunter'));
alter table rooms add column hunter_id uuid, add column after_phase text;

create function _top_victim(r uuid, d int) returns uuid language sql stable security definer set search_path=public as $$
  select a.target_id from actions a join players p on p.id=a.player_id
  where a.room_id=r and a.day=d and a.kind='kill' and p.alive
  group by a.target_id order by count(*) desc, random() limit 1 $$;

create function _hunter_done(p_room uuid) returns void language plpgsql security definer set search_path=public as $$
declare x rooms; w text; begin select * into x from rooms where id=p_room;
  w:=_win(p_room);
  if w is not null then update rooms set hunter_id=null, after_phase=null where id=p_room; perform _finish(p_room,w);
  else update rooms set phase=x.after_phase, hunter_id=null, after_phase=null where id=p_room; end if; end $$;

create or replace function start_game(p_room uuid, p_roles text[]) returns void language plpgsql security definer set search_path=public as $$
declare x rooms; n int; begin x:=_gm(p_room);
  if x.phase<>'lobby' then raise exception 'bad_phase'; end if;
  select count(*) into n from players where room_id=p_room;
  if n<4 or n<>coalesce(array_length(p_roles,1),0) then raise exception 'role_count_mismatch'; end if;
  if not (select count(*) filter (where r='wolf')>=1 from unnest(p_roles) r) then raise exception 'need_wolf'; end if;
  if (select count(*) filter (where r='hunter')>1 or count(*) filter (where r='witch')>1 from unnest(p_roles) r) then raise exception 'max_one_special'; end if;
  insert into player_roles(player_id,room_id,role)
  select p.id,p_room,r.role from
    (select id,row_number() over (order by gen_random_uuid()) rn from players where room_id=p_room) p
    join (select role,row_number() over (order by gen_random_uuid()) rn from unnest(p_roles) role) r using (rn);
  update rooms set phase='reveal',status='in_progress',day=1 where id=p_room;
  perform _ev(p_room,1,'Peran telah dibagikan.'); end $$;

create or replace function resolve_night(p_room uuid) returns void language plpgsql security definer set search_path=public as $$
declare x rooms; tgt uuid; pz uuid; saved boolean; s record; w text; hid uuid; k1 uuid; k2 uuid; begin x:=_gm(p_room);
  if x.phase<>'night' then raise exception 'bad_phase'; end if;
  for s in select a.player_id, a.target_id from actions a join players p on p.id=a.player_id
           where a.room_id=p_room and a.day=x.day and a.kind='check' and p.alive loop
    update player_roles set info=trim(info||E'\nMalam '||x.day||': '||(select nickname from players where id=s.target_id)||' = '||
      case when (select role from player_roles where player_id=s.target_id)='wolf' then 'SERIGALA' else 'bukan serigala' end)
    where player_id=s.player_id;
  end loop;
  tgt:=_top_victim(p_room,x.day);
  select a.target_id into pz from actions a join players p on p.id=a.player_id
    where a.room_id=p_room and a.day=x.day and a.kind='poison' and p.alive limit 1;
  saved:= tgt is not null and exists(select 1 from actions a join players p on p.id=a.player_id
    where a.room_id=p_room and a.day=x.day and a.kind in ('protect','heal') and p.alive
      and (a.kind='heal' or a.target_id=tgt));
  if tgt is null and pz is null then perform _ev(p_room,x.day,'Malam tenang, tidak ada korban.'); end if;
  if tgt is not null and saved then perform _ev(p_room,x.day,'Ada serangan, tetapi korban berhasil diselamatkan.'); end if;
  if tgt is not null and not saved then perform _kill(p_room,tgt,x.day); k1:=tgt; end if;
  if pz is not null and pz is distinct from k1 then perform _ev(p_room,x.day,'Racun bekerja di tengah malam.'); perform _kill(p_room,pz,x.day); k2:=pz; end if;
  select p.id into hid from players p join player_roles r on r.player_id=p.id
    where p.id in (k1,k2) and r.role='hunter' limit 1;
  if hid is not null then
    update rooms set phase='hunter', hunter_id=hid, after_phase='day' where id=p_room;
    perform _ev(p_room,x.day,'Sang Hunter gugur dan sedang membidik…');
  else
    w:=_win(p_room);
    if w is not null then perform _finish(p_room,w); else update rooms set phase='day' where id=p_room; end if;
  end if; end $$;

create or replace function close_vote(p_room uuid) returns void language plpgsql security definer set search_path=public as $$
declare x rooms; top1 uuid; c1 int; c2 int; w text; begin x:=_gm(p_room);
  if x.phase<>'vote' then raise exception 'bad_phase'; end if;
  select target_id, n into top1, c1 from (select v.target_id, count(*) n from votes v join players p on p.id=v.voter_id
    where v.room_id=p_room and v.day=x.day and p.alive group by v.target_id order by n desc limit 1) q;
  select coalesce((select count(*) from votes v join players p on p.id=v.voter_id where v.room_id=p_room and v.day=x.day and p.alive
    group by v.target_id order by 1 desc offset 1 limit 1),0) into c2;
  if top1 is null or c1=c2 then perform _ev(p_room,x.day,'Voting seri atau kosong. Tidak ada eliminasi.');
  else perform _kill(p_room,top1,x.day);
    if (select role from player_roles where player_id=top1)='jester' then perform _finish(p_room,'jester'); return; end if;
    if (select role from player_roles where player_id=top1)='hunter' then
      update rooms set phase='hunter', hunter_id=top1, after_phase='between', day=day+1 where id=p_room;
      perform _ev(p_room,x.day,'Sang Hunter membidik sebelum pergi…'); return; end if;
  end if;
  w:=_win(p_room);
  if w is not null then perform _finish(p_room,w); else update rooms set phase='between', day=day+1 where id=p_room; end if; end $$;

create function witch_action(p_room uuid, p_kind text, p_target uuid) returns void language plpgsql security definer set search_path=public as $$
declare x rooms; me uuid; v uuid; begin
  select * into x from rooms where id=p_room; me:=my_player(p_room);
  if x.id is null or me is null or x.phase<>'night' then raise exception 'bad_phase'; end if;
  if (select role from player_roles where player_id=me)<>'witch' then raise exception 'forbidden'; end if;
  if not (select alive from players where id=me) then raise exception 'dead'; end if;
  if p_kind not in ('heal','poison') then raise exception 'bad_target'; end if;
  if exists(select 1 from actions where player_id=me and kind=p_kind) then raise exception 'potion_used'; end if;
  if p_kind='heal' then v:=_top_victim(p_room,x.day); if v is null then raise exception 'no_victim'; end if; p_target:=v;
  else if p_target=me or not exists(select 1 from players where id=p_target and room_id=p_room and alive) then raise exception 'bad_target'; end if; end if;
  insert into actions(room_id,day,player_id,kind,target_id) values (p_room,x.day,me,p_kind,p_target); end $$;

create function witch_view(p_room uuid) returns table(victim text, heal_left boolean, poison_left boolean) language sql stable security definer set search_path=public as $$
  select (select nickname from players where id=case when r.phase='night' then _top_victim(p_room,r.day) end),
         not exists(select 1 from actions where player_id=my_player(p_room) and kind='heal'),
         not exists(select 1 from actions where player_id=my_player(p_room) and kind='poison')
  from rooms r where r.id=p_room and exists(select 1 from player_roles where player_id=my_player(p_room) and role='witch') $$;

create function hunter_shoot(p_room uuid, p_target uuid) returns void language plpgsql security definer set search_path=public as $$
declare x rooms; begin select * into x from rooms where id=p_room for update;
  if x.id is null or x.phase<>'hunter' or not owns_player(x.hunter_id) then raise exception 'forbidden'; end if;
  if p_target=x.hunter_id or not exists(select 1 from players where id=p_target and room_id=p_room and alive) then raise exception 'bad_target'; end if;
  perform _kill(p_room,p_target,x.day); perform _hunter_done(p_room); end $$;

create function hunter_skip(p_room uuid) returns void language plpgsql security definer set search_path=public as $$
declare x rooms; begin x:=_gm(p_room);
  if x.phase<>'hunter' then raise exception 'bad_phase'; end if;
  perform _ev(p_room,x.day,'Hunter tidak menembak.'); perform _hunter_done(p_room); end $$;

revoke execute on all functions in schema public from public, anon;
grant execute on function witch_action, witch_view, hunter_shoot, hunter_skip to authenticated;
-- re-grant earlier RPCs/helpers (create or replace keeps grants, new helpers stay internal)
grant execute on function start_game, resolve_night, close_vote to authenticated;
