create temp table ctx(k text primary key, v text);
create function pg_temp.as_user(u text, anon boolean) returns void language plpgsql as $$
begin reset role; perform set_config('request.jwt.claims', json_build_object('sub',u,'is_anonymous',anon)::text,false); set role authenticated; end $$;
create function pg_temp.expect_fail(q text, why text) returns void language plpgsql as $$
begin begin execute q; raise exception 'SHOULD HAVE FAILED: %', why; exception when others then
  if sqlerrm like 'SHOULD HAVE FAILED%' then raise; end if; raise notice 'ok (blocked): % -> %', why, sqlerrm; end; end $$;
grant all on ctx to authenticated; grant execute on function pg_temp.as_user, pg_temp.expect_fail to public;
do $$
declare gm text:='00000000-0000-0000-0000-0000000000a0'; ps text[]:=array[
 '00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-0000000000b3',
 '00000000-0000-0000-0000-0000000000b4','00000000-0000-0000-0000-0000000000b5'];
 rid uuid; rcode text; i int; n int; wolf uuid; seer uuid; doc uuid; vil uuid; jes uuid; rec record; w text; info text;
begin
 -- 1 room creation
 perform pg_temp.as_user(ps[1],true);
 perform pg_temp.expect_fail($q$select create_room('x')$q$,'anonymous cannot create room');
 perform pg_temp.as_user(gm,false);
 select (create_room('Malam Jumat')).id, (select 1) into rid, n; select r.code into rcode from rooms r where r.id=rid;
 -- 2 joins
 for i in 1..5 loop perform pg_temp.as_user(ps[i],true); perform join_room(rcode,'P'||i); end loop;
 perform pg_temp.as_user(ps[1],true); perform join_room(lower(rcode),'ignored'); -- reconnect ok
 perform pg_temp.as_user('00000000-0000-0000-0000-0000000000c1',true);
 perform pg_temp.expect_fail(format($q$select join_room(%L,'P1')$q$,rcode),'dup nickname');
 -- 3 start validation
 perform pg_temp.as_user(ps[1],true);
 perform pg_temp.expect_fail(format($q$select start_game(%L,array['wolf','seer','doctor','villager','jester'])$q$,rid),'player cannot start game');
 perform pg_temp.as_user(gm,false);
 perform pg_temp.expect_fail(format($q$select start_game(%L,array['wolf','seer','doctor'])$q$,rid),'role count mismatch');
 perform pg_temp.expect_fail(format($q$select start_game(%L,array['seer','seer','doctor','villager','jester'])$q$,rid),'no wolf');
 perform start_game(rid, array['wolf','seer','doctor','villager','jester']);
 reset role; select count(*) into n from player_roles where room_id=rid; assert n=5,'5 roles dealt';
 assert (select count(distinct role) from player_roles where room_id=rid)=5,'each role once';
 select player_id into wolf from player_roles where room_id=rid and role='wolf';
 select player_id into seer from player_roles where room_id=rid and role='seer';
 select player_id into doc from player_roles where room_id=rid and role='doctor';
 select player_id into vil from player_roles where room_id=rid and role='villager';
 select player_id into jes from player_roles where room_id=rid and role='jester';
 -- 4 secrecy
 for rec in select user_id u, id from players where room_id=rid loop
   perform pg_temp.as_user(rec.u::text,true);
   select count(*) into n from player_roles; assert n=1,'player sees only own role, saw '||n;
   assert (select player_id from player_roles)=rec.id,'own role row';
   select count(*) into n from actions; assert n=0,'player cannot read actions';
   select count(*) into n from votes; assert n=0,'player cannot read votes';
 end loop;
 raise notice 'ok: each player sees exactly 1 role (their own); actions/votes hidden';
 perform pg_temp.as_user(gm,false); select count(*) into n from player_roles; assert n=5,'GM sees all';
 perform pg_temp.as_user('00000000-0000-0000-0000-0000000000c1',true);
 select count(*) into n from rooms; assert n=0,'outsider sees no rooms';
 select count(*) into n from player_roles; assert n=0,'outsider sees no roles';
 perform pg_temp.expect_fail($q$update player_roles set role='wolf'$q$,'client cannot update roles directly');
 perform pg_temp.expect_fail(format($q$insert into votes(room_id,day,voter_id,target_id) values(%L,1,%L,%L)$q$,rid,wolf,wolf),'client cannot insert votes directly');
 perform pg_temp.expect_fail(format($q$select join_room(%L,'Late')$q$,rcode),'cannot join after start');
 -- 5 night 1: wolf targets vil, doctor protects vil => saved
 perform pg_temp.as_user(gm,false); perform start_night(rid);
 perform pg_temp.as_user((select user_id::text from players where id=wolf),true); perform submit_action(rid,vil);
 perform pg_temp.expect_fail(format($q$select submit_action(%L,%L)$q$,rid,doc),'action already locked');
 perform pg_temp.as_user((select user_id::text from players where id=doc),true); perform submit_action(rid,vil);
 perform pg_temp.as_user((select user_id::text from players where id=seer),true); perform submit_action(rid,wolf);
 perform pg_temp.as_user((select user_id::text from players where id=vil),true);
 perform pg_temp.expect_fail(format($q$select submit_action(%L,%L)$q$,rid,wolf),'villager has no night ability');
 perform pg_temp.as_user(ps[1],true); perform pg_temp.expect_fail(format($q$select resolve_night(%L)$q$,rid),'player cannot resolve night');
 perform pg_temp.as_user(gm,false); perform resolve_night(rid);
 reset role; assert (select alive from players where id=vil),'doctor saved villager';
 select pr.info into info from player_roles pr where player_id=seer; assert info like '%SERIGALA%','seer learned wolf: '||info;
 assert (select phase from rooms where id=rid)='day','phase day';
 -- 6 vote 1: everyone votes jester except jester votes wolf => jester out => jester wins
 perform pg_temp.as_user(gm,false); perform start_vote(rid);
 perform pg_temp.as_user((select user_id::text from players where id=wolf),true);
 assert has_acted(rid)=false,'wolf who acted at night must still be able to vote (has_acted must be false in vote phase)';
 perform pg_temp.expect_fail(format($q$select submit_vote(%L,%L)$q$,rid,wolf),'cannot vote self');
 perform submit_vote(rid,jes);
 assert has_acted(rid)=true,'has_acted true after voting';
 perform pg_temp.expect_fail(format($q$select submit_vote(%L,%L)$q$,rid,vil),'cannot vote twice');
 perform pg_temp.as_user((select user_id::text from players where id=seer),true); perform submit_vote(rid,jes);
 perform pg_temp.as_user((select user_id::text from players where id=doc),true); perform submit_vote(rid,jes);
 perform pg_temp.as_user((select user_id::text from players where id=jes),true); perform submit_vote(rid,wolf);
 perform pg_temp.as_user(gm,false); perform close_vote(rid);
 reset role; select winner into w from rooms where id=rid; assert w='jester','jester should win, got '||coalesce(w,'null');
 raise notice 'ok: night resolution, seer info, doctor save, voting rules, jester win';
 -- 7 reset + second game: wolves get voted out => villagers win; dead cannot act
 perform pg_temp.as_user(gm,false); perform reset_room(rid);
 perform start_game(rid, array['wolf','villager','villager','villager','seer']);
 reset role; select player_id into wolf from player_roles where room_id=rid and role='wolf';
 perform pg_temp.as_user(gm,false); perform start_night(rid); perform resolve_night(rid); perform start_vote(rid);
 for rec in select user_id u, id from players where room_id=rid and id<>wolf loop
   perform pg_temp.as_user(rec.u::text,true); perform submit_vote(rid,wolf); end loop;
 perform pg_temp.as_user(gm,false); perform close_vote(rid);
 reset role; assert (select winner from rooms where id=rid)='villagers','villagers win';
 raise notice 'ok: reset_room, second game, villagers win; events: %', (select string_agg(text,' | ' order by id) from events where room_id=rid);
 -- 8 wolves win by parity
 perform pg_temp.as_user(gm,false); perform reset_room(rid); perform start_game(rid, array['wolf','wolf','villager','villager','seer']);
 perform start_night(rid);
 reset role; select player_id into vil from player_roles where room_id=rid and role='villager' limit 1;
 for rec in select p.user_id u from players p join player_roles r on r.player_id=p.id where p.room_id=rid and r.role='wolf' loop
   perform pg_temp.as_user(rec.u::text,true); perform submit_action(rid,vil); end loop;
 perform pg_temp.as_user(gm,false); perform resolve_night(rid);
 reset role;
 perform pg_temp.as_user(gm,false); perform pg_temp.expect_fail(format($q$select start_vote(%L)$q$,rid),'no voting after game over');
 reset role; raise notice 'wolves reach parity after night kill';
 assert (select winner from rooms where id=rid)='werewolves','wolves win at parity';

 -- 9 migration 0002: roles visible to members at game over; wolf_team; has_acted
 perform pg_temp.as_user(ps[1],true); select count(*) into n from player_roles; assert n=5,'members see all roles after game over, saw '||n;
 perform pg_temp.as_user('00000000-0000-0000-0000-0000000000c1',true); select count(*) into n from player_roles; assert n=0,'outsider still sees none';
 reset role; select p.user_id into rec from players p join player_roles r on r.player_id=p.id where p.room_id=rid and r.role='wolf' limit 1;
 perform pg_temp.as_user(rec.user_id::text,true); select count(*) into n from wolf_team(rid); assert n=2,'wolf sees 2 wolves, saw '||n;
 reset role; select p.user_id into rec from players p join player_roles r on r.player_id=p.id where p.room_id=rid and r.role='villager' limit 1;
 perform pg_temp.as_user(rec.user_id::text,true); select count(*) into n from wolf_team(rid); assert n=0,'villager sees no wolves';
 assert has_acted(rid)=false,'has_acted false for villager';
 reset role; raise notice 'ok: 0002 features';

 -- 10 timer (0004)
 perform pg_temp.as_user(gm,false); perform reset_room(rid);
 perform pg_temp.expect_fail(format($q$select set_timer(%L,60)$q$,rid),'timer not allowed in lobby');
 perform start_game(rid, array['wolf','seer','doctor','villager','jester']); perform start_night(rid);
 perform pg_temp.as_user(ps[1],true); perform pg_temp.expect_fail(format($q$select set_timer(%L,60)$q$,rid),'player cannot set timer');
 perform pg_temp.as_user(gm,false); perform set_timer(rid,60);
 reset role; assert (select phase_ends_at from rooms where id=rid) > now()+interval '50 seconds','timer set';
 perform pg_temp.as_user(gm,false); perform resolve_night(rid);
 reset role; assert (select phase_ends_at from rooms where id=rid) is null,'timer cleared on phase change';
 perform pg_temp.as_user(gm,false); perform set_timer(rid,99999);
 reset role; assert (select phase_ends_at from rooms where id=rid) < now()+interval '31 minutes','timer capped at 30 min';
 perform pg_temp.as_user(gm,false); perform set_timer(rid,0);
 reset role; assert (select phase_ends_at from rooms where id=rid) is null,'timer stopped';
 raise notice 'ok: timer';
 raise notice 'ALL TESTS PASSED';
end $$;
