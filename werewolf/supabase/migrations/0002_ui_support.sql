-- Reveal all roles to room members once the game is over
create function room_over(r uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from rooms where id=r and phase='over') $$;
create policy roles_end on player_roles for select to authenticated using (is_member(room_id) and room_over(room_id));

-- Werewolves can see their teammates (only wolves get rows)
create function wolf_team(p_room uuid) returns table(nickname text) language sql stable security definer set search_path=public as $$
  select p.nickname from players p join player_roles r on r.player_id=p.id
  where p.room_id=p_room and r.role='wolf'
    and exists(select 1 from players me join player_roles mr on mr.player_id=me.id
               where me.room_id=p_room and me.user_id=auth.uid() and mr.role='wolf') $$;

-- Has the caller already locked an action/vote this phase? (clients cannot read those tables)
create function has_acted(p_room uuid) returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from actions a join rooms r on r.id=a.room_id where a.room_id=p_room and a.day=r.day and a.player_id=my_player(p_room))
      or exists(select 1 from votes v join rooms r on r.id=v.room_id where v.room_id=p_room and v.day=r.day and v.voter_id=my_player(p_room)) $$;

revoke execute on function room_over, wolf_team, has_acted from public, anon;
grant execute on function room_over, wolf_team, has_acted to authenticated;
do $$ begin if exists(select 1 from pg_publication where pubname='supabase_realtime') then
  alter publication supabase_realtime add table actions, votes; end if; end $$;
