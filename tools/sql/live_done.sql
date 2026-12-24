-- 課堂房間：小挑戰每個座號只能作答一次、大螢幕顯示完成人數（2026-12-24）
-- p_act＝老師目前打開的那一站（live_sessions.url，例如 lessons/u3-3a-call-119.html#quiz）
create table if not exists public.live_done (
  session_id text not null references public.live_sessions(id) on delete cascade,
  act text not null check (char_length(act) <= 300),
  seat int not null check (seat between 1 and 40),
  device text not null default '',
  created_at timestamptz not null default now(),
  primary key (session_id, act, seat)
);
alter table public.live_done enable row level security;
drop policy if exists live_done_teacher on public.live_done;
create policy live_done_teacher on public.live_done for all to authenticated using (public.is_teacher()) with check (public.is_teacher());
revoke all on public.live_done from anon;

-- 學生：這一站做完了（只收老師目前打開的那一站）
create or replace function public.live_done(p_id text, p_act text, p_device text, p_seat int)
returns text language plpgsql security definer set search_path to '' as $$
declare s public.live_sessions;
begin
  select * into s from public.live_sessions where id = p_id;
  if s.id is null or not s.open or s.updated_at < now() - interval '6 hours' then return 'closed'; end if;
  if p_seat is null or p_seat < 1 or p_seat > 40 then return 'bad_seat'; end if;
  if p_device is null or char_length(p_device) not between 8 and 64 then return 'bad_device'; end if;
  if s.url like 'screen:%' or p_act is distinct from s.url then return 'not_open'; end if;
  insert into public.live_done(session_id, act, seat, device) values (p_id, p_act, p_seat, p_device) on conflict do nothing;
  return 'ok';
end $$;

-- 學生輪詢：多回傳 done（這個座號做完目前這一站了沒）；
-- 同一台平板換了座號（老師輸入密碼）時，拿掉它用舊座號記的完成，才不會害別人不能作答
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
    on conflict (session_id, device) do update set seat = excluded.seat, last_seen = now();
  end if;
  return jsonb_build_object('open', true, 'url', s.url, 'title', s.title, 'class_name', s.class_name,
    'done', exists (select 1 from public.live_done d where d.session_id = p_id and d.act = s.url and d.seat = p_seat));
end $$;

-- 老師輪詢：多回傳 act（目前這一站）、done（完成人數）、total（正在跟著的座號＋已經完成的座號）
create or replace function public.live_host(p_id text)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v_url text;
begin
  if not public.is_teacher() then return null; end if;
  select url into v_url from public.live_sessions where id = p_id;
  return jsonb_build_object(
    'open', (select open from public.live_sessions where id = p_id),
    'count', (select count(*) from public.live_seen where session_id = p_id and last_seen > now() - interval '20 seconds'),
    'seats', (select coalesce(jsonb_agg(distinct seat order by seat), '[]'::jsonb) from public.live_seen where session_id = p_id and seat is not null and last_seen > now() - interval '20 seconds'),
    'act', v_url,
    'done', (select count(*) from public.live_done where session_id = p_id and act = v_url),
    'total', (select count(*) from (
       select seat from public.live_seen where session_id = p_id and seat is not null and last_seen > now() - interval '20 seconds'
       union select seat from public.live_done where session_id = p_id and act = v_url) x));
end $$;
