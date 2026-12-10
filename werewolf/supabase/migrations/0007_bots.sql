-- Demo bots: seats without a real session, driven by the GM through bot_step().
alter table players add column is_bot boolean not null default false;

create function add_bots(p_room uuid, p_n int) returns int language plpgsql security definer set search_path=public as $$
declare x rooms; c int:=0; nm text;
  names text[]:=array['Kancil','Garuda','Harimau','Rusa','Elang','Banteng','Merak','Tupai','Badak','Komodo','Cendrawasih','Macan','Lutung','Penyu','Bekantan','Orangutan','Jalak','Anoa','Kasuari','Dugong'];
begin x:=_gm(p_room);
  if x.phase<>'lobby' then raise exception 'bad_phase'; end if;
  if p_n<1 or p_n>15 then raise exception 'bad_count'; end if;
  foreach nm in array names loop
    exit when c>=p_n or (select count(*) from players where room_id=p_room)>=20;
    if not exists(select 1 from players where room_id=p_room and nickname='Bot '||nm) then
      insert into players(room_id,user_id,nickname,is_bot) values (p_room,gen_random_uuid(),'Bot '||nm,true); c:=c+1; end if;
  end loop; return c; end $$;

-- Idempotent: acts only for bots that have not acted yet in the current phase. Returns number of actions taken.
create function bot_step(p_room uuid) returns int language plpgsql security definer set search_path=public as $$
declare x rooms; b record; t uuid; k text; n int:=0; v uuid; begin x:=_gm(p_room);
  if x.phase='night' then
    for b in select p.id, pr.role from players p join player_roles pr on pr.player_id=p.id
             where p.room_id=p_room and p.is_bot and p.alive and pr.role in ('wolf','seer','doctor','witch')
               and not exists(select 1 from actions a where a.room_id=p_room and a.day=x.day and a.player_id=p.id)
             order by case pr.role when 'wolf' then 0 else 1 end, random() loop
      t:=null; k:=null;
      if b.role='wolf' then k:='kill';
        select id into t from players where room_id=p_room and alive and id not in (select player_id from player_roles where role='wolf') order by random() limit 1;
      elsif b.role='seer' then k:='check';
        select id into t from players where room_id=p_room and alive and id<>b.id order by random() limit 1;
      elsif b.role='doctor' then k:='protect';
        select id into t from players where room_id=p_room and alive order by random() limit 1;
      else
        v:=_top_victim(p_room,x.day);
        if v is not null and not exists(select 1 from actions where player_id=b.id and kind='heal') then k:='heal'; t:=v;
        elsif abs(hashtext(b.id::text||x.day::text))%5=0 and not exists(select 1 from actions where player_id=b.id and kind='poison') then k:='poison';
          select id into t from players where room_id=p_room and alive and id<>b.id order by random() limit 1;
        end if;
      end if;
      if t is not null and k is not null then insert into actions(room_id,day,player_id,kind,target_id) values (p_room,x.day,b.id,k,t); n:=n+1; end if;
    end loop;
  elsif x.phase='vote' then
    for b in select p.id, pr.role from players p join player_roles pr on pr.player_id=p.id
             where p.room_id=p_room and p.is_bot and p.alive
               and not exists(select 1 from votes v2 where v2.room_id=p_room and v2.day=x.day and v2.voter_id=p.id) loop
      select id into t from players where room_id=p_room and alive and id<>b.id
        and (b.role<>'wolf' or id not in (select player_id from player_roles where role='wolf')) order by random() limit 1;
      if t is not null then insert into votes(room_id,day,voter_id,target_id) values (p_room,x.day,b.id,t); n:=n+1; end if;
    end loop;
  elsif x.phase='hunter' and (select is_bot from players where id=x.hunter_id) then
    select id into t from players where room_id=p_room and alive and id<>x.hunter_id order by random() limit 1;
    if t is not null then perform _kill(p_room,t,x.day); end if;
    perform _hunter_done(p_room); n:=1;
  end if;
  return n; end $$;

revoke execute on function add_bots, bot_step from public, anon;
grant execute on function add_bots, bot_step to authenticated;
