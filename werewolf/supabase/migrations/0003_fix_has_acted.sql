-- Fix: has_acted must look only at the CURRENT phase (night -> actions, vote -> votes).
-- Before, a wolf/seer/doctor who acted at night counted as "already voted" during the vote (same day number).
create or replace function has_acted(p_room uuid) returns boolean language sql stable security definer set search_path=public as $$
  select case r.phase
    when 'night' then exists(select 1 from actions a where a.room_id=r.id and a.day=r.day and a.player_id=my_player(p_room))
    when 'vote'  then exists(select 1 from votes v where v.room_id=r.id and v.day=r.day and v.voter_id=my_player(p_room))
    else false end
  from rooms r where r.id=p_room $$;
