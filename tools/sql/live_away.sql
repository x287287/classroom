-- 課堂房間：學生離開畫面（切到別的分頁、別的 App、關螢幕）時，老師大螢幕列出座號（2026-12-31）
-- live_seen.away_at＝平板回報離開的時間；平板回來後第一次輪詢（live_state）就清掉
alter table public.live_seen add column if not exists away_at timestamptz;

-- 學生：這台平板的畫面被切到背景了（重複呼叫只記第一次的時間）
create or replace function public.live_away(p_id text, p_device text)
returns text language plpgsql security definer set search_path to '' as $$
begin
  if p_device is null or char_length(p_device) not between 8 and 64 then return 'bad_device'; end if;
  update public.live_seen v set away_at = coalesce(v.away_at, now())
    from public.live_sessions s
   where v.session_id = p_id and v.device = p_device and s.id = v.session_id and s.open;
  return 'ok';
end $$;
revoke all on function public.live_away(text, text) from public;
grant execute on function public.live_away(text, text) to anon, authenticated;

-- 學生輪詢：同 live_done.sql，多了「回來就清掉 away_at」
create or replace function public.live_state(p_id text, p_device text, p_seat integer)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare s public.live_sessions; v_old int;
begin
  select * into s from public.live_sessions where id = p_id;
  if s.id is null then return jsonb_build_object('open', false, 'err', 'no_session'); end if;
  if not s.open or s.updated_at < now() - interval '6 hours' then return jsonb_build_object('open', false); end if;
  if p_device is not null and char_length(p_device) between 8 and 64 then
    select seat into v_old from public.live_seen where session_id = p_id and device = p_device;
    if v_old is not null and p_seat between 1 and 40 and v_old <> p_seat then
      delete from public.live_done where session_id = p_id and device = p_device and seat = v_old;
    end if;
    insert into public.live_seen(session_id, device, seat, last_seen)
    values (p_id, p_device, case when p_seat between 1 and 40 then p_seat end, now())
    on conflict (session_id, device) do update set seat = excluded.seat, last_seen = now(), away_at = null;
  end if;
  return jsonb_build_object('open', true, 'url', s.url, 'title', s.title, 'class_name', s.class_name,
    'done', exists (select 1 from public.live_done d where d.session_id = p_id and d.act = s.url and d.seat = p_seat));
end $$;

-- 老師輪詢：同 live_done.sql，多回傳
--   todo：在課堂畫面上、還沒完成這一站的座號（人數＝total − done）
--   off：其他還沒完成的座號：離開畫面、沒有連線，或這個班級還沒加入課堂的（2026-12-31）
--   away：[{seat, secs, lost}]
--   lost=false：平板回報離開，滿 5 秒才列出；lost=true：沒有回報但 20 秒沒有連線（斷網、沒電、網頁直接被關掉）
--   離開超過 40 分鐘、沒有連線超過 10 分鐘就不列（下課忘了按「結束課堂」時，不會一直掛在大螢幕上）
--   同一個座號有好幾台平板時，只看最近有連線的那一台
create or replace function public.live_host(p_id text)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v_url text; v_on int[]; v_done int[];
begin
  if not public.is_teacher() then return null; end if;
  select url into v_url from public.live_sessions where id = p_id;
  select coalesce(array_agg(distinct seat), '{}') into v_on from public.live_seen where session_id = p_id and seat is not null and last_seen > now() - interval '20 seconds';
  select coalesce(array_agg(seat), '{}') into v_done from public.live_done where session_id = p_id and act = v_url and seat is not null;
  return jsonb_build_object(
    'open', (select open from public.live_sessions where id = p_id),
    'count', (select count(*) from public.live_seen where session_id = p_id and last_seen > now() - interval '20 seconds'),
    'seats', (select coalesce(jsonb_agg(distinct seat order by seat), '[]'::jsonb) from public.live_seen where session_id = p_id and seat is not null and last_seen > now() - interval '20 seconds'),
    'away', (select coalesce(jsonb_agg(jsonb_build_object('seat', x.seat, 'lost', x.away_at is null,
               'secs', floor(extract(epoch from now() - coalesce(x.away_at, x.last_seen)))::int) order by x.seat), '[]'::jsonb)
             from (select distinct on (seat) seat, away_at, last_seen from public.live_seen
                    where session_id = p_id and seat is not null order by seat, last_seen desc) x
            where (x.away_at < now() - interval '5 seconds' and x.away_at > now() - interval '40 minutes')
               or (x.away_at is null and x.last_seen < now() - interval '20 seconds' and x.last_seen > now() - interval '10 minutes')),
    'act', v_url,
    'todo', (select coalesce(jsonb_agg(x order by x), '[]'::jsonb) from unnest(v_on) x where x <> all (v_done)),
    'off', (select coalesce(jsonb_agg(x.seat order by x.seat), '[]'::jsonb) from (
       select generate_series(1, c.seats) as seat from public.live_sessions s join public.class_list c on c.name = s.class_name where s.id = p_id
       union select seat from public.live_seen where session_id = p_id and seat is not null) x
      where x.seat <> all (v_on) and x.seat <> all (v_done)),
    'done', (select count(*) from public.live_done where session_id = p_id and act = v_url),
    'total', (select count(*) from (
       select seat from public.live_seen where session_id = p_id and seat is not null and last_seen > now() - interval '20 seconds'
       union select seat from public.live_done where session_id = p_id and act = v_url) x));
end $$;
