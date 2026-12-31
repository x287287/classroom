-- 2026-12-31 兩組攻防對戰（raid_rooms.mode='duel'）：老師自己選紅隊、藍隊的座號，兩隊輪流攻擊與防守。
-- 每一次攻防兩隊同時作答；攻擊方答對題數＝攻擊、防守方答對題數＝防禦，攻擊大於防禦時扣掉「攻擊−防禦」點血。
-- 設定與分組存在 raid_rooms.duel：{hp, secs, turns（每隊攻擊幾次）, red:[座號], blue:[座號], first（1 紅隊先攻／2 藍隊先攻）, hist:[每次攻防結果]}
-- 血量用 team_hp／team_max（第 1 格紅隊、第 2 格藍隊），round＝第幾次攻防，status：lobby → play（作答中）→ reveal（結算）→ … → end。
-- 出題沿用 raid_free_q，作答紀錄沿用 raid_free_log（多一欄 turn）。全部只新增，不影響原本的模式。
alter table public.raid_rooms drop constraint if exists raid_rooms_mode_check;
alter table public.raid_rooms add constraint raid_rooms_mode_check check (mode in ('sync','free','team','story','duel'));
alter table public.raid_rooms
  add column if not exists duel jsonb,
  add column if not exists next_room text;   -- 換兩組再打一場時，舊房間的平板自動跟到新房間
alter table public.raid_free_log add column if not exists turn int;

create or replace function public.raid_duel_team(p_duel jsonb, p_seat integer)
returns integer language sql immutable set search_path to '' as $function$
  select case when p_duel->'red' @> to_jsonb(p_seat) then 1 when p_duel->'blue' @> to_jsonb(p_seat) then 2 end;
$function$;

-- 第 n 次攻防由哪一隊攻擊
create or replace function public.raid_duel_atk(p_duel jsonb, p_n integer)
returns integer language sql immutable set search_path to '' as $function$
  select case when p_n % 2 = 1 then coalesce((p_duel->>'first')::int, 1) else 3 - coalesce((p_duel->>'first')::int, 1) end;
$function$;

create or replace function public.raid_duel_count(p_room text, p_turn integer, p_team integer)
returns integer language sql stable security definer set search_path to '' as $function$
  select count(*)::int from public.raid_free_log l join public.raid_rooms r on r.id = l.room_id
   where l.room_id = p_room and l.turn = p_turn and l.correct and public.raid_duel_team(r.duel, l.seat) = p_team;
$function$;

create or replace function public.raid_duel_host(p_room text)
returns jsonb language plpgsql stable security definer set search_path to '' as $function$
declare r public.raid_rooms; at int;
begin
  if not public.is_teacher() then return null; end if;
  select * into r from public.raid_rooms where id = p_room;
  if r.id is null or r.mode <> 'duel' then return null; end if;
  at := public.raid_duel_atk(r.duel, greatest(1, r.round));
  return jsonb_build_object('mode', r.mode, 'status', r.status, 'result', r.result, 'round', r.round, 'duel', r.duel,
    'team_hp', to_jsonb(r.team_hp), 'team_max', to_jsonb(r.team_max), 'winner', r.winner, 'atk_team', at,
    'atk', public.raid_duel_count(p_room, r.round, at), 'def', public.raid_duel_count(p_room, r.round, 3 - at),
    'answered', (select count(*) from public.raid_free_log where room_id = p_room and turn = r.round),
    'seats', (select coalesce(jsonb_agg(seat order by seat), '[]'::jsonb) from public.raid_players where room_id = p_room),
    'last_id', (select coalesce(max(id), 0) from public.raid_free_log where room_id = p_room),
    'recent', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'seat', x.seat, 'team', public.raid_duel_team(r.duel, x.seat)) order by x.id), '[]'::jsonb)
               from (select id, seat from public.raid_free_log where room_id = p_room and correct order by id desc limit 30) x),
    'left', case when r.status = 'play' and r.ends_at is not null then greatest(0, ceil(extract(epoch from (r.ends_at - now()))))::int end);
end $function$;

-- 分組與先攻（只有還沒開打時可以改）
create or replace function public.raid_duel_setup(p_room text, p_red integer[], p_blue integer[], p_first integer)
returns jsonb language plpgsql security definer set search_path to '' as $function$
begin
  if not public.is_teacher() then return null; end if;
  if exists (select 1 from unnest(p_red) s where s = any(p_blue)) then return jsonb_build_object('err', 'overlap'); end if;
  update public.raid_rooms set updated_at = now(), duel = coalesce(duel, '{}'::jsonb) || jsonb_build_object(
      'red', to_jsonb(coalesce(p_red, '{}')), 'blue', to_jsonb(coalesce(p_blue, '{}')), 'first', case when p_first = 2 then 2 else 1 end)
   where id = p_room and mode = 'duel' and status = 'lobby';
  return public.raid_duel_host(p_room);
end $function$;

-- 開始下一次攻防（第一次會先把兩隊的血補滿）
create or replace function public.raid_duel_turn(p_room text)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare r public.raid_rooms; v_hp int; v_secs int;
begin
  if not public.is_teacher() then return null; end if;
  select * into r from public.raid_rooms where id = p_room for update;
  if r.id is null or r.mode <> 'duel' or r.status not in ('lobby','reveal') then return public.raid_duel_host(p_room); end if;
  if (select count(distinct public.raid_duel_team(r.duel, seat)) from public.raid_players where room_id = p_room) < 2 then
    return jsonb_build_object('err', 'need_teams'); end if;
  v_hp := least(greatest(coalesce((r.duel->>'hp')::int, 20), 1), 500);
  v_secs := least(greatest(coalesce((r.duel->>'secs')::int, 60), 10), 300);
  if r.status = 'reveal' and (least(r.team_hp[1], r.team_hp[2]) <= 0 or r.round >= 2 * coalesce((r.duel->>'turns')::int, 3)) then
    return public.raid_duel_host(p_room); end if;
  update public.raid_players set cur_q = null, cur_order = null, tries = 0, cur_wrong = '{}', next_at = null, streak = 0 where room_id = p_room;
  update public.raid_rooms set status = 'play', round = round + 1, started_at = coalesce(started_at, now()),
      team_hp = case when r.status = 'lobby' then array[v_hp, v_hp] else team_hp end,
      team_max = case when r.status = 'lobby' then array[v_hp, v_hp] else team_max end,
      ends_at = now() + make_interval(secs => v_secs), updated_at = now()
   where id = p_room;
  return public.raid_duel_host(p_room);
end $function$;

-- 結算這一次攻防：時間到才算；p_force＝老師提前結束作答
create or replace function public.raid_duel_resolve(p_room text, p_force boolean default false)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare r public.raid_rooms; at int; df int; a int; d int; v_dmg int; v_hp int[];
begin
  if not public.is_teacher() then return null; end if;
  select * into r from public.raid_rooms where id = p_room for update;
  if r.id is null or r.mode <> 'duel' or r.status <> 'play' or (not p_force and now() < r.ends_at) then return public.raid_duel_host(p_room); end if;
  at := public.raid_duel_atk(r.duel, r.round); df := 3 - at;
  a := public.raid_duel_count(p_room, r.round, at); d := public.raid_duel_count(p_room, r.round, df);
  v_hp := r.team_hp; v_dmg := least(v_hp[df], greatest(0, a - d)); v_hp[df] := v_hp[df] - v_dmg;
  update public.raid_rooms set status = 'reveal', team_hp = v_hp, ends_at = null, updated_at = now(),
      duel = duel || jsonb_build_object('hist', coalesce(duel->'hist', '[]'::jsonb) || jsonb_build_array(
        jsonb_build_object('n', r.round, 't', at, 'atk', a, 'def', d, 'dmg', v_dmg, 'hp', to_jsonb(v_hp))))
   where id = p_room;
  return public.raid_duel_host(p_room);
end $function$;

-- 平手時加賽一輪（兩隊各再攻擊一次）
create or replace function public.raid_duel_extra(p_room text)
returns jsonb language plpgsql security definer set search_path to '' as $function$
begin
  if not public.is_teacher() then return null; end if;
  update public.raid_rooms set duel = duel || jsonb_build_object('turns', round / 2 + 1)
   where id = p_room and mode = 'duel' and status = 'reveal' and round >= 2 * coalesce((duel->>'turns')::int, 3) and team_hp[1] = team_hp[2];
  return public.raid_duel_turn(p_room);
end $function$;

-- 結束：血多的隊伍獲勝，一樣多就是平手；只有兩隊的隊員會寫進作答統計
create or replace function public.raid_duel_finish(p_room text)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare r public.raid_rooms; w int; sess text := 'raid:' || p_room;
begin
  if not public.is_teacher() then return null; end if;
  select * into r from public.raid_rooms where id = p_room for update;
  if r.id is null or r.mode <> 'duel' or r.status = 'end' or r.team_hp is null then return public.raid_duel_host(p_room); end if;
  w := case when r.team_hp[1] > r.team_hp[2] then 1 when r.team_hp[2] > r.team_hp[1] then 2 end;
  update public.raid_rooms set status = 'end', winner = w, result = case when w is null then 'draw' else 'win' end, ends_at = null, updated_at = now() where id = p_room;
  if not exists (select 1 from public.game_results where session = sess) then
    insert into public.game_results(game, title, class_name, seat, device, session, data, created_at)
    select coalesce(r.game, 'u2') || '-duel', '全班共戰・兩組攻防對戰', r.class_name, p.seat, p.device, sess,
      jsonb_build_object('mode', 'duel', 'result', case when w is null then 'draw' else 'win' end, 'team', public.raid_duel_team(r.duel, p.seat), 'winner', w,
        'total', (select count(*) from public.raid_free_log l where l.room_id = p_room and l.seat = p.seat),
        'right', (select count(*) from public.raid_free_log l where l.room_id = p_room and l.seat = p.seat and l.correct),
        'items', public.raid_items(p_room, p.seat)), now()
    from public.raid_players p where p.room_id = p_room and public.raid_duel_team(r.duel, p.seat) is not null
      and exists (select 1 from public.raid_free_log l where l.room_id = p_room and l.seat = p.seat);
  end if;
  return public.raid_duel_host(p_room);
end $function$;

create or replace function public.raid_duel_next(p_room text, p_next text)
returns void language plpgsql security definer set search_path to '' as $function$
begin
  if not public.is_teacher() then return; end if;
  update public.raid_rooms set next_room = p_next where id = p_room and mode = 'duel' and exists (select 1 from public.raid_rooms where id = p_next);
end $function$;

-- 學生：目前狀態
create or replace function public.raid_duel_state(p_room text, p_seat integer, p_device text)
returns jsonb language plpgsql stable security definer set search_path to '' as $function$
declare r public.raid_rooms; me boolean; tm int; at int;
begin
  select * into r from public.raid_rooms where id = p_room;
  if r.id is null or r.mode <> 'duel' then return null; end if;
  me := exists (select 1 from public.raid_players where room_id = p_room and seat = p_seat and device = coalesce(p_device, ''));
  if me then tm := public.raid_duel_team(r.duel, p_seat); end if;
  at := public.raid_duel_atk(r.duel, greatest(1, r.round));
  return jsonb_build_object('game', r.game, 'class_name', r.class_name, 'mode', r.mode, 'status', r.status, 'result', r.result, 'round', r.round,
    'turns', coalesce((r.duel->>'turns')::int, 3), 'secs', (r.duel->>'secs')::int, 'joined', me, 'team', tm,
    'first', coalesce((r.duel->>'first')::int, 1), 'atk_team', at,
    'atk', public.raid_duel_count(p_room, r.round, at), 'def', public.raid_duel_count(p_room, r.round, 3 - at),
    'last', r.duel->'hist'->-1, 'team_hp', to_jsonb(r.team_hp), 'team_max', to_jsonb(r.team_max), 'winner', r.winner,
    'next_room', case when r.status = 'end' then r.next_room end,
    'players', (select count(*) from public.raid_players where room_id = p_room),
    'left', case when r.status = 'play' and r.ends_at is not null then greatest(0, ceil(extract(epoch from (r.ends_at - now()))))::int end,
    'my_turn', (select count(*) from public.raid_free_log where room_id = p_room and seat = p_seat and turn = r.round and correct and me),
    'my_right', (select count(*) from public.raid_free_log where room_id = p_room and seat = p_seat and correct and me),
    'my_total', (select count(*) from public.raid_free_log where room_id = p_room and seat = p_seat and me));
end $function$;

-- 學生：作答。一題只能答一次；答錯會看到正確答案，停 3 秒再換下一題
create or replace function public.raid_duel_answer(p_room text, p_seat integer, p_device text, p_qid integer, p_choice integer default null, p_order integer[] default null)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare r public.raid_rooms; pl public.raid_players; b public.raid_bank; ok boolean; right_idx int; right_text text; ch text; n int; st int;
begin
  select * into r from public.raid_rooms where id = p_room for share; /* 結算時會鎖住房間，不會有「答了卻沒算到」的題目 */
  if r.id is null or r.mode <> 'duel' then return jsonb_build_object('err', 'no_room'); end if;
  if r.status <> 'play' or now() > r.ends_at + interval '1 second' then return jsonb_build_object('err', 'time_up'); end if;
  if public.raid_duel_team(r.duel, p_seat) is null then return jsonb_build_object('err', 'watching'); end if;
  select * into pl from public.raid_players where room_id = p_room and seat = p_seat and device = coalesce(p_device, '') for update;
  if pl.seat is null then return jsonb_build_object('err', 'not_joined'); end if;
  if pl.cur_q is null or p_qid is null or pl.cur_q <> p_qid then return jsonb_build_object('err', 'stale'); end if;
  if pl.next_at is not null and now() < pl.next_at - interval '300 milliseconds' then return jsonb_build_object('err', 'wait'); end if;
  select * into b from public.raid_bank where id = p_qid;
  if b.ord then
    n := jsonb_array_length(b.o);
    if p_order is null or coalesce(array_length(p_order, 1), 0) <> n
       or (select count(distinct x) from unnest(p_order) x where x between 0 and n - 1) <> n then return jsonb_build_object('err', 'bad_choice'); end if;
    select bool_and(((pl.cur_order -> p_order[k])::text)::int = k - 1), string_agg(b.o ->> ((pl.cur_order -> p_order[k])::text)::int, ' → ' order by k)
      into ok, ch from generate_series(1, n) k;
    select string_agg(x, ' → ' order by k) into right_text from jsonb_array_elements_text(b.o) with ordinality t(x, k);
  else
    if p_choice is null or p_choice < 0 or p_choice >= jsonb_array_length(pl.cur_order) then return jsonb_build_object('err', 'bad_choice'); end if;
    if b.ox then right_idx := case when b.a = 'true'::jsonb then 0 else 1 end;
    else select (k - 1)::int into right_idx from jsonb_array_elements(pl.cur_order) with ordinality t(x, k) where (x::text)::int = (b.a::text)::int; end if;
    ok := p_choice = right_idx;
    ch := case when b.ox then (case when p_choice = 0 then 'O' else 'X' end) else b.o ->> ((pl.cur_order -> p_choice)::text)::int end;
    right_text := case when b.ox then (case when right_idx = 0 then 'O' else 'X' end) else b.o ->> ((b.a::text)::int) end;
  end if;
  st := case when ok then pl.streak + 1 else 0 end;
  update public.raid_players set cur_q = null, cur_order = null, tries = 0, cur_wrong = '{}', seen = array_append(seen, p_qid), streak = st,
      next_at = case when ok then null else now() + interval '3 seconds' end
   where room_id = p_room and seat = p_seat;
  insert into public.raid_free_log(room_id, seat, qid, correct, dmg, attempt, choice, turn)
  values (p_room, p_seat, p_qid, ok, case when ok then 1 else 0 end, 1, ch, r.round);
  return jsonb_build_object('correct', ok, 'answer', right_text, 'e', b.e, 'streak', st, 'wait', case when ok then 0 else 3 end, 'ord', b.ord);
end $function$;

-- 錯題明細：對戰模式和各自搶攻一樣從 raid_free_log 整理（只多了 'duel'）
create or replace function public.raid_items(p_room text, p_seat integer)
returns jsonb language plpgsql stable security definer set search_path to '' as $function$
declare r public.raid_rooms;
begin
  select * into r from public.raid_rooms where id = p_room;
  if r.mode in ('free','team','duel') then
    return (select coalesce(jsonb_agg(jsonb_build_object('q', b.q, 'ok', q.first_ok, 'tries', q.tries, 'done', q.done,
        'w', q.w,
        'r', case when b.ord then (select string_agg(x, ' → ' order by k) from jsonb_array_elements_text(b.o) with ordinality t(x, k))
                  when b.ox then (case when b.a = 'true'::jsonb then 'O' else 'X' end) else b.o ->> ((b.a::text)::int) end
      ) order by q.first_at), '[]'::jsonb)
      from (select qid, bool_or(correct and attempt = 1) first_ok, bool_or(correct) done, max(attempt) tries, min(id) first_at,
                   coalesce(jsonb_agg(choice order by id) filter (where not correct and choice is not null), '[]'::jsonb) w
            from public.raid_free_log l where l.room_id = p_room and l.seat = p_seat group by qid) q
      join public.raid_bank b on b.id = q.qid);
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'q', case when rr.question ? 's' then (rr.question->>'s') || '（' || (rr.question->>'q') || '）' else rr.question->>'q' end,
      'ok', coalesce(a.correct,false), 'skip', a.seat is null,
      'w', case when a.seat is null or a.correct then '[]'::jsonb else jsonb_build_array(public.raid_choice_text(rr.question, a.choice)) end,
      'r', public.raid_choice_text(rr.question, rr.answer->'a')) order by rr.round), '[]'::jsonb)
    from public.raid_rounds rr left join public.raid_answers a on a.room_id = rr.room_id and a.round = rr.round and a.seat = p_seat
    where rr.room_id = p_room);
end $function$;

-- 權限：老師用的只給登入帳號（函式裡另外檢查 is_teacher），內部用的不對外
revoke execute on function public.raid_duel_count(text,integer,integer), public.raid_duel_team(jsonb,integer), public.raid_duel_atk(jsonb,integer) from public, anon, authenticated;
revoke execute on function public.raid_duel_host(text), public.raid_duel_setup(text,integer[],integer[],integer), public.raid_duel_turn(text),
  public.raid_duel_resolve(text,boolean), public.raid_duel_extra(text), public.raid_duel_finish(text), public.raid_duel_next(text,text) from public, anon;
grant execute on function public.raid_duel_host(text), public.raid_duel_setup(text,integer[],integer[],integer), public.raid_duel_turn(text),
  public.raid_duel_resolve(text,boolean), public.raid_duel_extra(text), public.raid_duel_finish(text), public.raid_duel_next(text,text) to authenticated;
grant execute on function public.raid_duel_state(text,integer,text), public.raid_duel_answer(text,integer,text,integer,integer,integer[]) to anon, authenticated;
