-- Monitor/TV view: ONE function returning PUBLIC information only. Anyone signed in (anonymous is fine) who knows the room code can call it.
-- Never exposes: roles (until game over), night actions, who voted for whom, user ids, recovery tokens.
create function tv_state(p_code text) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare x rooms; vd int; begin
  if auth.uid() is null then raise exception 'login_required'; end if;
  select * into x from rooms where code=upper(trim(p_code));
  if x.id is null then raise exception 'room_not_found'; end if;
  select max(day) into vd from votes where room_id=x.id;
  return jsonb_build_object(
    'room', jsonb_build_object('name',x.name,'code',x.code,'status',x.status,'phase',x.phase,'day',x.day,'winner',x.winner,
              'phase_ends_at',x.phase_ends_at,'hunter',(select nickname from players where id=x.hunter_id)),
    'players', coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'nickname',p.nickname,'alive',p.alive,'is_bot',p.is_bot) order by p.joined_at)
                         from players p where p.room_id=x.id),'[]'::jsonb),
    'events', coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'day',e.day,'text',e.text) order by e.id)
                        from (select * from events where room_id=x.id order by id desc limit 40) e),'[]'::jsonb),
    'opened', (select count(*) from player_roles where room_id=x.id and opened),
    'voted', case when x.phase='vote' then coalesce((select jsonb_agg(v.voter_id) from votes v where v.room_id=x.id and v.day=x.day),'[]'::jsonb) else '[]'::jsonb end,
    'tally', case when vd is not null and not (x.phase='vote' and vd=x.day)
                  then coalesce((select jsonb_agg(jsonb_build_object('nickname',t.nickname,'n',t.n) order by t.n desc, t.nickname)
                                 from (select p.nickname, count(*) n from votes v join players p on p.id=v.target_id where v.room_id=x.id and v.day=vd group by p.nickname) t),'[]'::jsonb)
                  else '[]'::jsonb end,
    'roles', case when x.phase='over' then coalesce((select jsonb_agg(jsonb_build_object('nickname',p.nickname,'role',r.role) order by p.joined_at)
                                                     from players p join player_roles r on r.player_id=p.id where p.room_id=x.id),'[]'::jsonb) else '[]'::jsonb end
  ); end $$;
revoke execute on function tv_state from public, anon;
grant execute on function tv_state to authenticated;
