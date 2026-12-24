-- 13_points_streak.sql
-- Points and streaks written by real completed workout sessions.

alter table public.points_ledger add column if not exists source_key text;
create unique index if not exists points_source_key_idx on public.points_ledger(source_key) where source_key is not null;

create table if not exists public.member_streaks (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  current_streak int not null default 0,
  longest_streak int not null default 0,
  last_session_date date,
  updated_at timestamptz not null default now()
);
alter table public.member_streaks enable row level security;
drop policy if exists member_streaks_select on public.member_streaks;
create policy member_streaks_select on public.member_streaks for select using (user_id = auth.uid() or public.is_admin());

-- Streak = consecutive UTC days with at least one completed session.
create or replace function public.compute_member_streak(uid uuid)
returns table(current_streak int, longest_streak int, last_session_date date)
language plpgsql security definer set search_path = public as $$
declare
  days date[];
  n int;
  run int := 0;
  best int := 0;
  cur int := 0;
  i int;
  last_day date;
begin
  select array_agg(d order by d) into days from (
    select distinct (coalesce(completed_at, started_at) at time zone 'UTC')::date as d
    from public.workout_sessions
    where owner_id = uid and status = 'completed'
  ) t;

  if days is null then
    return query select 0, 0, null::date;
    return;
  end if;

  n := array_length(days, 1);
  last_day := days[n];

  for i in 1..n loop
    if i = 1 or days[i] = days[i - 1] + 1 then
      run := run + 1;
    else
      run := 1;
    end if;
    if run > best then best := run; end if;
  end loop;

  if last_day >= ((now() at time zone 'UTC')::date - 1) then
    cur := 1;
    for i in reverse n - 1 .. 1 loop
      if days[i] = days[i + 1] - 1 then
        cur := cur + 1;
      else
        exit;
      end if;
    end loop;
  end if;

  return query select cur, best, last_day;
end $$;

-- Award points and refresh the streak when a session becomes completed.
create or replace function public.award_workout_points()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  pts int;
  s record;
begin
  if new.status <> 'completed' then return new; end if;
  if tg_op = 'UPDATE' and old.status = 'completed' then return new; end if;

  pts := 10 + floor(coalesce(new.total_volume_kg, 0) / 1000)::int;
  insert into public.points_ledger(user_id, points, reason, source_key)
  values (new.owner_id, pts, 'workout_completed', 'session:' || new.id)
  on conflict (source_key) where source_key is not null do nothing;

  select * into s from public.compute_member_streak(new.owner_id);
  insert into public.member_streaks(user_id, current_streak, longest_streak, last_session_date, updated_at)
  values (new.owner_id, s.current_streak, s.longest_streak, s.last_session_date, now())
  on conflict (user_id) do update
    set current_streak = excluded.current_streak,
        longest_streak = greatest(public.member_streaks.longest_streak, excluded.longest_streak),
        last_session_date = excluded.last_session_date,
        updated_at = now();

  return new;
end $$;

drop trigger if exists workout_points on public.workout_sessions;
create trigger workout_points
after insert or update of status on public.workout_sessions
for each row execute function public.award_workout_points();

-- Backfill sessions that were completed before this trigger existed.
insert into public.points_ledger(user_id, points, reason, source_key)
select owner_id, 10 + floor(coalesce(total_volume_kg, 0) / 1000)::int, 'workout_completed', 'session:' || id
from public.workout_sessions
where status = 'completed'
on conflict (source_key) where source_key is not null do nothing;

insert into public.member_streaks(user_id, current_streak, longest_streak, last_session_date, updated_at)
select s.owner_id, x.current_streak, x.longest_streak, x.last_session_date, now()
from (select distinct owner_id from public.workout_sessions where status = 'completed') s
cross join lateral public.compute_member_streak(s.owner_id) x
on conflict (user_id) do update
  set current_streak = excluded.current_streak,
      longest_streak = greatest(public.member_streaks.longest_streak, excluded.longest_streak),
      last_session_date = excluded.last_session_date,
      updated_at = now();
