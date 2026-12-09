-- Display timer: GM sets an end time for the current phase; clients count down. GM still closes phases manually.
alter table rooms add column phase_ends_at timestamptz;
create function set_timer(p_room uuid, p_seconds int) returns void language plpgsql security definer set search_path=public as $$
declare x rooms; begin x:=_gm(p_room);
  if x.phase not in ('night','day','vote') then raise exception 'bad_phase'; end if;
  update rooms set phase_ends_at = case when p_seconds is null or p_seconds<=0 then null else now()+make_interval(secs=>least(p_seconds,1800)) end where id=p_room; end $$;
-- changing phase clears any running timer
create function _clear_timer() returns trigger language plpgsql as $$
begin if new.phase is distinct from old.phase and new.phase_ends_at is not distinct from old.phase_ends_at then new.phase_ends_at:=null; end if; return new; end $$;
create trigger rooms_clear_timer before update on rooms for each row execute function _clear_timer();
revoke execute on function set_timer from public, anon; grant execute on function set_timer to authenticated;
