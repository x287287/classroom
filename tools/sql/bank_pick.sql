-- 2026-12-31 開房間前選題目範圍（可跨單元複選）：raid_rooms.banks 是 ["u2:smoke","u3:burn",…]（單元:題目的 d）；
-- null＝這個單元的全部題目（和以前一樣）。同步作答、魔王反擊由大螢幕出題，用網頁上的題庫篩選；
-- 各自搶攻、分隊競賽、兩組攻防對戰由 raid_free_q 出題。「挑戰上一次的自己」只和題目範圍相同的上一場比。
alter table public.raid_rooms add column if not exists banks jsonb;

create or replace function public.raid_bank_in(p_banks jsonb, p_room_game text, p_game text, p_d text)
returns boolean language sql immutable set search_path to '' as $function$
  select case when p_banks is null then p_game = p_room_game else p_banks ? (p_game || ':' || p_d) end;
$function$;
revoke execute on function public.raid_bank_in(jsonb,text,text,text) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.raid_free_q(p_room text, p_seat integer, p_device text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.raid_rooms; pl public.raid_players; b public.raid_bank; ord jsonb; opts jsonb; wait int; rev boolean := false; last_q int;
begin
  select * into r from public.raid_rooms where id = p_room;
  if r.id is null then return jsonb_build_object('err','no_room'); end if;
  if r.status <> 'play' then return jsonb_build_object('err','not_playing'); end if;
  if r.ends_at is not null and now() > r.ends_at then return jsonb_build_object('err','time_up'); end if;
  select * into pl from public.raid_players where room_id = p_room and seat = p_seat and device = coalesce(p_device,'') for update;
  if pl.seat is null then return jsonb_build_object('err','not_joined'); end if;
  if pl.cur_q is null then
    if r.opt_revenge and r.ends_at is not null and now() >= r.ends_at - interval '3 minutes' then
      last_q := pl.seen[array_length(pl.seen, 1)];
      select bk.* into b from public.raid_bank bk
       where bk.id in (select qid from public.raid_free_log where room_id = p_room and attempt = 1
                       group by qid having count(*) >= 2 and count(*) filter (where correct) < count(*) * 0.85
                       order by count(*) filter (where correct)::float / count(*), count(*) desc limit 12)
         and bk.id is distinct from last_q
       order by random() limit 1;
      if b.id is not null then rev := true; end if;
    end if;
    if b.id is null then
      select * into b from public.raid_bank where public.raid_bank_in(r.banks, r.game, game, d) and not (id = any(pl.seen)) order by random() limit 1;
      if b.id is null then
        update public.raid_players set seen = '{}' where room_id = p_room and seat = p_seat;
        select * into b from public.raid_bank where public.raid_bank_in(r.banks, r.game, game, d) order by random() limit 1;
      end if;
    end if;
    if b.id is null then return jsonb_build_object('err','no_bank'); end if;
    if b.ox then ord := '[0,1]'::jsonb;
    else select jsonb_agg(i order by random()) into ord from generate_series(0, jsonb_array_length(b.o) - 1) i;
      if b.ord and ord = (select jsonb_agg(i order by i) from generate_series(0, jsonb_array_length(b.o) - 1) i) then
        select jsonb_agg(i order by i desc) into ord from generate_series(0, jsonb_array_length(b.o) - 1) i;
      end if;
    end if;
    update public.raid_players set cur_q = b.id, cur_order = ord, tries = 0, cur_wrong = '{}', cur_rev = rev where room_id = p_room and seat = p_seat;
    pl.tries := 0; pl.cur_wrong := '{}';
  else
    select * into b from public.raid_bank where id = pl.cur_q; ord := pl.cur_order; rev := pl.cur_rev;
  end if;
  if b.ox then opts := '["O","X"]'::jsonb;
  else select jsonb_agg(b.o -> (x::text)::int order by n) into opts from jsonb_array_elements(ord) with ordinality t(x, n); end if;
  wait := case when pl.next_at is not null and pl.next_at > now() then ceil(extract(epoch from (pl.next_at - now())))::int else 0 end;
  return jsonb_build_object('qid', b.id, 'q', b.q, 'o', opts, 'ox', b.ox, 'ord', b.ord, 'd', b.d, 'wait', wait, 'streak', pl.streak,
    'tries', pl.tries, 'wrong', to_jsonb(pl.cur_wrong), 'rev', rev);
end $function$;

CREATE OR REPLACE FUNCTION public.raid_ghost(p_room text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.raid_rooms; g public.raid_rooms; st timestamptz; n_pl int; res jsonb;
begin
  if not public.is_teacher() then return null; end if;
  select * into r from public.raid_rooms where id = p_room;
  if r.id is null then return null; end if;
  select * into g from public.raid_rooms x
   where x.id <> r.id and x.game is not distinct from r.game and x.mode = r.mode
     and x.class_name is not distinct from r.class_name and x.status = 'end' and coalesce(x.result,'') <> 'cancel'
     and x.created_at < r.created_at and x.max_hp > 0
     and (x.mode <> 'team' or x.teams = r.teams)
     and x.banks is not distinct from r.banks
     and exists (select 1 from public.raid_players p where p.room_id = x.id)
   order by x.created_at desc limit 1;
  if g.id is null then return jsonb_build_object('none', true); end if;
  select count(*) into n_pl from public.raid_players where room_id = g.id;
  if g.mode in ('free','team') then
    st := coalesce(g.started_at, (select min(created_at) from public.raid_free_log where room_id = g.id));
    res := jsonb_build_object('room', g.id, 'at', g.created_at, 'mode', g.mode, 'result', g.result, 'players', n_pl, 'max_hp', g.max_hp,
      'end_pct', round((g.max_hp - greatest(0, coalesce(g.hp, 0))) * 100.0 / g.max_hp),
      'acc', (select round(count(*) filter (where correct) * 100.0 / nullif(count(*), 0)) from public.raid_free_log where room_id = g.id and attempt = 1),
      'mins', case when g.ends_at is not null and st is not null then round(extract(epoch from (g.ends_at - st)) / 60) end,
      'win_sec', case when g.result = 'win' then (select round(extract(epoch from (max(created_at) - st))) from public.raid_free_log where room_id = g.id) end,
      'curve', (select coalesce(jsonb_agg(round(c * 100.0 / g.max_hp, 1) order by k), '[]'::jsonb) from (
                 select k, sum(coalesce(d.dmg, 0)) over (order by k) c
                 from generate_series(0, 60) k
                 left join (select floor(extract(epoch from (created_at - st)) / 30)::int b, sum(dmg) dmg
                            from public.raid_free_log where room_id = g.id group by 1) d on d.b = k) z
               where k * 30 <= extract(epoch from (coalesce(g.ends_at, st + interval '30 minutes') - st))));
  else
    res := jsonb_build_object('room', g.id, 'at', g.created_at, 'mode', g.mode, 'result', g.result, 'players', n_pl, 'max_hp', g.max_hp,
      'end_pct', round((g.max_hp - greatest(0, coalesce(g.hp, 0))) * 100.0 / g.max_hp),
      'acc', (select round(count(*) filter (where correct) * 100.0 / nullif(count(*), 0)) from public.raid_answers where room_id = g.id),
      'rounds', (select count(*) from public.raid_rounds where room_id = g.id),
      'curve', (select coalesce(jsonb_agg(round(least(c, g.max_hp) * 100.0 / g.max_hp, 1) order by rd), '[]'::jsonb) from (
                 select rr.round rd, sum(x.ok + case when x.ok * 10 >= n_pl * 8 then ceil(x.ok * 0.5) else 0 end) over (order by rr.round) c
                 from public.raid_rounds rr
                 left join lateral (select count(*) filter (where a.correct) ok from public.raid_answers a where a.room_id = g.id and a.round = rr.round) x on true
                 where rr.room_id = g.id) z));
  end if;
  return res;
end $function$;
