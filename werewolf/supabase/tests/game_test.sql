create temp table ctx(k text primary key, v text);
create function pg_temp.as_user(u text, anon boolean) returns void language plpgsql as $$
begin reset role; perform set_config('request.jwt.claims', json_build_object('sub',u,'is_anonymous',anon)::text,false); set role authenticated; end $$;
create function pg_temp.expect_fail(q text, why text) returns void language plpgsql as $$
begin begin execute q; raise exception 'SHOULD HAVE FAILED: %', why; exception when others then
  if sqlerrm like 'SHOULD HAVE FAILED%' then raise; end if; raise notice 'ok (blocked): % -> %', why, sqlerrm; end; end $$;
grant all on ctx to authenticated; grant execute on function pg_temp.as_user, pg_temp.expect_fail to public;
create function pg_temp.u(r uuid, ro text, k int default 0) returns text language sql security definer as $$
  select p.user_id::text from players p join player_roles pr on pr.player_id=p.id where p.room_id=r and pr.role=ro order by p.nickname offset k limit 1 $$;
create function pg_temp.pid(r uuid, ro text, k int default 0) returns uuid language sql security definer as $$
  select p.id from players p join player_roles pr on pr.player_id=p.id where p.room_id=r and pr.role=ro order by p.nickname offset k limit 1 $$;
grant execute on function pg_temp.u, pg_temp.pid to public;
do $$
declare gm text:='00000000-0000-0000-0000-0000000000a0'; ps text[]:=array[
 '00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-0000000000b3',
 '00000000-0000-0000-0000-0000000000b4','00000000-0000-0000-0000-0000000000b5'];
 rid uuid; tv jsonb; r2 uuid; g int; rounds int; ph text; ra text[]; rcode text; i int; n int; wolf uuid; seer uuid; doc uuid; vil uuid; jes uuid; rec record; w text; info text;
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

 -- 11a hunter dies at night; win check is deferred until the shot (even though wolves reach parity)
 perform pg_temp.as_user(gm,false); perform reset_room(rid);
 perform pg_temp.expect_fail(format($q$select start_game(%L,array['wolf','hunter','hunter','seer','villager'])$q$,rid),'only one hunter');
 perform start_game(rid, array['wolf','witch','hunter','seer','villager']); perform start_night(rid);
 reset role; wolf:=pg_temp.pid(rid,'wolf'); jes:=pg_temp.pid(rid,'hunter'); doc:=pg_temp.pid(rid,'witch'); vil:=pg_temp.pid(rid,'villager');
 perform pg_temp.as_user(pg_temp.u(rid,'wolf'),true); perform submit_action(rid,jes);
 perform pg_temp.as_user(gm,false); perform resolve_night(rid);
 reset role; assert (select phase from rooms where id=rid)='hunter','phase hunter'; assert (select hunter_id from rooms where id=rid)=jes,'hunter_id set';
 perform pg_temp.as_user(pg_temp.u(rid,'wolf'),true); perform pg_temp.expect_fail(format($q$select hunter_shoot(%L,%L)$q$,rid,doc),'non-hunter cannot shoot');
 perform pg_temp.as_user(pg_temp.u(rid,'witch'),true); perform pg_temp.expect_fail(format($q$select start_vote(%L)$q$,rid),'no phase moves during hunter phase');
 perform pg_temp.as_user(pg_temp.u(rid,'hunter'),true); perform pg_temp.expect_fail(format($q$select hunter_shoot(%L,%L)$q$,rid,jes),'hunter cannot shoot self');
 perform hunter_shoot(rid,wolf);
 reset role; assert (select winner from rooms where id=rid)='villagers','hunter shot last wolf => villagers win';
 raise notice 'ok: hunter dies at night and shoots';
 -- 11b witch: view, heal, once-only potions, poison
 perform pg_temp.as_user(gm,false); perform reset_room(rid); perform start_game(rid, array['wolf','wolf','witch','hunter','villager']); perform start_night(rid);
 reset role; vil:=pg_temp.pid(rid,'villager'); doc:=pg_temp.pid(rid,'witch'); wolf:=pg_temp.pid(rid,'wolf',0); jes:=pg_temp.pid(rid,'hunter');
 perform pg_temp.as_user(pg_temp.u(rid,'wolf',0),true); perform submit_action(rid,vil);
 perform pg_temp.as_user(pg_temp.u(rid,'wolf',1),true); perform submit_action(rid,vil);
 perform pg_temp.as_user(pg_temp.u(rid,'villager'),true); perform pg_temp.expect_fail(format($q$select witch_action(%L,'heal',%L)$q$,rid,vil),'villager cannot use witch_action');
 select count(*) into n from witch_view(rid); assert n=0,'non-witch gets no witch_view';
 perform pg_temp.as_user(pg_temp.u(rid,'witch'),true);
 assert (select victim from witch_view(rid))=(select nickname from players where id=vil),'witch sees victim';
 perform witch_action(rid,'heal',null);
 perform pg_temp.expect_fail(format($q$select witch_action(%L,'poison',%L)$q$,rid,wolf),'max one potion per night');
 perform pg_temp.as_user(gm,false); perform resolve_night(rid);
 reset role; assert (select alive from players where id=vil),'heal saved villager'; assert (select phase from rooms where id=rid)='day','day after heal';
 perform pg_temp.as_user(gm,false); perform start_vote(rid); perform close_vote(rid); perform start_night(rid);
 perform pg_temp.as_user(pg_temp.u(rid,'witch'),true);
 assert (select heal_left from witch_view(rid))=false,'heal used'; assert (select poison_left from witch_view(rid))=true,'poison left';
 perform pg_temp.expect_fail(format($q$select witch_action(%L,'heal',%L)$q$,rid,vil),'heal potion only once');
 perform pg_temp.expect_fail(format($q$select witch_action(%L,'poison',%L)$q$,rid,doc),'cannot poison self');
 perform witch_action(rid,'poison',wolf);
 perform pg_temp.as_user(gm,false); perform resolve_night(rid);
 reset role; assert not (select alive from players where id=wolf),'poison killed wolf'; assert (select phase from rooms where id=rid)='day','game continues (1 wolf vs 3)';
 raise notice 'ok: witch view/heal/poison/once-only';
 -- 11c hunter voted out in the day, shoots last wolf
 perform pg_temp.as_user(gm,false); perform start_vote(rid);
 perform pg_temp.as_user(pg_temp.u(rid,'wolf',1),true); perform submit_vote(rid,jes);
 perform pg_temp.as_user(pg_temp.u(rid,'witch'),true); perform submit_vote(rid,jes);
 perform pg_temp.as_user(pg_temp.u(rid,'villager'),true); perform submit_vote(rid,jes);
 perform pg_temp.as_user(pg_temp.u(rid,'hunter'),true); perform submit_vote(rid,vil);
 perform pg_temp.as_user(gm,false); perform close_vote(rid);
 reset role; assert (select phase from rooms where id=rid)='hunter','voted-out hunter => hunter phase'; assert (select after_phase from rooms where id=rid)='between','returns to between';
 perform pg_temp.as_user(pg_temp.u(rid,'hunter'),true); perform hunter_shoot(rid,pg_temp.pid(rid,'wolf',1));
 reset role; assert (select winner from rooms where id=rid)='villagers','villagers win after vote-hunter shot';
 raise notice 'ok: hunter voted out';
 -- 11d deferred win: hunter dies, wolves at parity, GM skips shot => wolves win only then
 perform pg_temp.as_user(gm,false); perform reset_room(rid); perform start_game(rid, array['wolf','wolf','hunter','villager','seer']); perform start_night(rid);
 reset role; jes:=pg_temp.pid(rid,'hunter');
 perform pg_temp.as_user(pg_temp.u(rid,'wolf',0),true); perform submit_action(rid,jes);
 perform pg_temp.as_user(gm,false); perform resolve_night(rid);
 reset role; assert (select phase from rooms where id=rid)='hunter','parity reached but game waits for shot';
 perform pg_temp.as_user(pg_temp.u(rid,'seer'),true); perform pg_temp.expect_fail(format($q$select hunter_skip(%L)$q$,rid),'player cannot skip');
 perform pg_temp.as_user(gm,false); perform hunter_skip(rid);
 reset role; assert (select winner from rooms where id=rid)='werewolves','skip => deferred parity win';
 raise notice 'ok: deferred win';

 -- 12 recovery tokens (0006)
 perform pg_temp.as_user(gm,false); select count(*) into n from player_tokens; assert n=5,'GM sees all 5 tokens, saw '||n;
 perform pg_temp.as_user(ps[1],true); select count(*) into n from player_tokens; assert n=1,'player sees only own token';
 perform pg_temp.as_user('00000000-0000-0000-0000-0000000000c1',true); select count(*) into n from player_tokens; assert n=0,'outsider sees no tokens';
 perform pg_temp.expect_fail($q$insert into player_tokens(player_id,room_id,token) select id,room_id,'x' from players limit 1$q$,'client cannot write tokens');
 perform pg_temp.as_user(ps[1],true); select token into info from player_tokens;
 perform pg_temp.as_user('00000000-0000-0000-0000-0000000000d1',true);
 perform pg_temp.expect_fail($q$select claim_player('nope')$q$,'bad token');
 perform claim_player(upper(info));
 select count(*) into n from players where user_id='00000000-0000-0000-0000-0000000000d1'::uuid; assert n=1,'seat moved to new device';
 perform pg_temp.as_user(ps[1],true); select count(*) into n from rooms; assert n=0,'old session lost access';
 select count(*) into n from player_tokens; assert n=0,'old session cannot read token';
 perform pg_temp.as_user(ps[2],true); select token into w from player_tokens;
 perform pg_temp.as_user(ps[3],true); select token into info from player_tokens;
 perform pg_temp.as_user(ps[2],true); perform pg_temp.expect_fail(format($q$select claim_player(%L)$q$,info),'member cannot claim another seat');
 perform pg_temp.as_user(gm,false); perform pg_temp.expect_fail(format($q$select claim_player(%L)$q$,info),'GM cannot claim a seat');
 perform pg_temp.as_user(ps[4],true); perform pg_temp.expect_fail(format($q$select regen_token(%L)$q$,(select id from players where user_id=ps[3]::uuid and room_id=rid)),'player cannot regen');
 perform pg_temp.as_user(gm,false); perform regen_token((select id from players where user_id=ps[3]::uuid and room_id=rid));
 perform pg_temp.as_user('00000000-0000-0000-0000-0000000000e1',true); perform pg_temp.expect_fail(format($q$select claim_player(%L)$q$,info),'old token invalid after regen');
 perform pg_temp.as_user(gm,false); select token into w from player_tokens where player_id=(select id from players where user_id=ps[3]::uuid and room_id=rid);
 perform pg_temp.as_user('00000000-0000-0000-0000-0000000000e1',true); perform claim_player(w);
 raise notice 'ok: recovery tokens';

 -- 13 demo bots (0007)
 perform pg_temp.as_user(gm,false);
 perform pg_temp.expect_fail(format($q$select add_bots(%L,2)$q$,rid),'add_bots only in lobby');
 perform pg_temp.as_user(ps[4],true); perform pg_temp.expect_fail(format($q$select bot_step(%L)$q$,rid),'player cannot run bot_step');
 perform pg_temp.expect_fail(format($q$select add_bots(%L,2)$q$,rid),'player cannot add bots');
 perform pg_temp.as_user(gm,false);
 select (create_room('botlobby')).id into r2; perform add_bots(r2,3);
 select count(*) into n from players where room_id=r2 and is_bot; assert n=3,'3 bots added';
 select count(*) into n from player_tokens where room_id=r2; assert n=0,'bots have no recovery tokens (cannot be claimed)';
 perform kick_player((select id from players where room_id=r2 limit 1)); select count(*) into n from players where room_id=r2; assert n=2,'bot can be kicked';
 for g in 1..40 loop
   n:=4+(g%9);
   select (create_room('bots'||g)).id into r2; perform add_bots(r2,n);
   ra:=array_fill('villager'::text, array[n]); ra[1]:='wolf'; ra[2]:='seer';
   if n>=5 then ra[3]:='doctor'; end if; if n>=6 then ra[4]:='hunter'; end if; if n>=7 then ra[5]:='witch'; end if;
   if n>=8 then ra[6]:='jester'; end if; if n>=9 then ra[7]:='wolf'; end if; if n>=12 then ra[8]:='wolf'; end if;
   perform start_game(r2,ra); rounds:=0;
   loop
     rounds:=rounds+1; exit when rounds>80;
     select phase into ph from rooms where id=r2; exit when ph='over';
     if ph in ('reveal','between') then perform start_night(r2); perform bot_step(r2); perform bot_step(r2); perform resolve_night(r2);
     elsif ph='day' then perform start_vote(r2); perform bot_step(r2); perform close_vote(r2);
     elsif ph='hunter' then perform bot_step(r2);
     else raise exception 'unexpected phase %', ph; end if;
   end loop;
   assert (select phase from rooms where id=r2)='over', format('bot game %s (n=%s) did not finish', g, n);
   assert (select winner from rooms where id=r2) is not null, 'winner set';
   assert not exists(select 1 from actions a join player_roles pr on pr.player_id=a.target_id where a.room_id=r2 and a.kind='kill' and pr.role='wolf'), 'wolves never target wolves';
   assert not exists(select 1 from actions a join players p on p.id=a.player_id where a.room_id=r2 and a.day>(select day from rooms where id=r2)), 'no future actions';
 end loop;
 raise notice 'ok: 40 full bot games finished. winners: %', (select string_agg(winner||'='||c, ', ') from (select winner, count(*) c from rooms where name like 'bots%' group by winner) q);

 -- 14 TV monitor (0008): public info only
 perform pg_temp.as_user(gm,false); select (create_room('tvroom')).id into r2; select code into rcode from rooms r where r.id=r2; perform add_bots(r2,8);
 perform pg_temp.as_user('00000000-0000-0000-0000-0000000000f1',true);
 select count(*) into n from rooms; assert n=0,'tv viewer is not a member (sanity)';
 tv:=tv_state(lower(rcode)); assert tv->'room'->>'phase'='lobby','lobby phase via tv'; assert jsonb_array_length(tv->'players')=8,'8 players via tv';
 perform pg_temp.expect_fail($q$select tv_state('ZZZZZ')$q$,'unknown room code');
 reset role; perform pg_temp.expect_fail($q$set role anon; select tv_state('AAAAA')$q$,'anon role has no access'); reset role;
 perform pg_temp.as_user(gm,false);
 perform start_game(r2, array['wolf','seer','doctor','hunter','witch','jester','villager','villager']);
 perform pg_temp.as_user('00000000-0000-0000-0000-0000000000f1',true); tv:=tv_state(rcode);
 assert jsonb_array_length(tv->'roles')=0,'roles hidden during game';
 assert tv::text !~ 'user_id' and tv::text !~ 'token' and tv::text !~ '"role"','no user ids, tokens or role keys leak';
 perform pg_temp.as_user(gm,false); perform start_night(r2); perform bot_step(r2); perform bot_step(r2); perform resolve_night(r2);
 select phase into ph from rooms where id=r2; if ph='hunter' then perform bot_step(r2); end if;
 select phase into ph from rooms where id=r2; assert ph='day','reached day, got '||ph;
 perform start_vote(r2);
 perform pg_temp.as_user('00000000-0000-0000-0000-0000000000f1',true); tv:=tv_state(rcode);
 assert jsonb_array_length(tv->'voted')=0 and jsonb_array_length(tv->'tally')=0,'nobody voted yet';
 perform pg_temp.as_user(gm,false); perform bot_step(r2); select count(*) into n from players where room_id=r2 and alive;
 perform pg_temp.as_user('00000000-0000-0000-0000-0000000000f1',true); tv:=tv_state(rcode);
 assert jsonb_array_length(tv->'voted')=n,'voted count = alive bots ('||n||')';
 assert jsonb_array_length(tv->'tally')=0,'tally hidden during voting'; assert tv::text !~ 'target','no vote targets exposed';
 perform pg_temp.as_user(gm,false); perform close_vote(r2);
 perform pg_temp.as_user('00000000-0000-0000-0000-0000000000f1',true); tv:=tv_state(rcode);
 assert jsonb_array_length(tv->'tally')>0,'tally visible after voting closes'; assert jsonb_array_length(tv->'voted')=0,'voter list cleared';
 perform pg_temp.as_user(gm,false); rounds:=0;
 loop rounds:=rounds+1; exit when rounds>80; select phase into ph from rooms where id=r2; exit when ph='over';
   if ph in ('reveal','between') then perform start_night(r2); perform bot_step(r2); perform bot_step(r2); perform resolve_night(r2);
   elsif ph='day' then perform start_vote(r2); perform bot_step(r2); perform close_vote(r2); elsif ph='hunter' then perform bot_step(r2); end if; end loop;
 perform pg_temp.as_user('00000000-0000-0000-0000-0000000000f1',true); tv:=tv_state(rcode);
 assert tv->'room'->>'phase'='over','tv shows game over'; assert jsonb_array_length(tv->'roles')=8,'all roles revealed at game over'; assert tv->'room'->>'winner' is not null,'winner shown';
 raise notice 'ok: tv monitor is public-only';
 raise notice 'ALL TESTS PASSED';
end $$;
