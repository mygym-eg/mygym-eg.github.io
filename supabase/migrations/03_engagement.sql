-- MY GYM - notifications, engagement, support, notes, calendar

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  title text not null,
  body text,
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications(user_id, created_at desc);

create table if not exists public.notification_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  workout_reminders boolean not null default true,
  water_reminders boolean not null default true,
  daily_reminders boolean not null default true,
  personal_record_alerts boolean not null default true,
  achievement_alerts boolean not null default true,
  security_alerts boolean not null default true,
  channel_in_app boolean not null default true,
  channel_push boolean not null default false,
  channel_email boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.quiet_hours (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  enabled boolean not null default false,
  start_time time not null default '22:00',
  end_time time not null default '07:00',
  updated_at timestamptz not null default now()
);

create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name_en text not null, name_ar text not null,
  description_en text, description_ar text,
  icon text not null default 'award',
  points int not null default 10,
  created_at timestamptz not null default now()
);

create table if not exists public.user_achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  achievement_id uuid not null references public.achievements(id) on delete cascade,
  earned_at timestamptz not null default now(),
  unique (user_id, achievement_id)
);

create table if not exists public.points_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  points int not null,
  reason text not null,
  created_at timestamptz not null default now()
);
create index if not exists points_user_idx on public.points_ledger(user_id);

create table if not exists public.personal_challenges (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  goal_type text not null default 'sessions' check (goal_type in ('sessions','volume','water','consistency','custom')),
  target_value numeric(10,2) not null default 1,
  current_value numeric(10,2) not null default 0,
  start_date date not null default current_date,
  end_date date,
  status text not null default 'active' check (status in ('active','completed','abandoned')),
  created_at timestamptz not null default now()
);

create table if not exists public.personal_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  entity_type text not null default 'general' check (entity_type in ('general','workout','session','meal','nutrition','goal','challenge')),
  entity_id uuid,
  title text,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists notes_owner_idx on public.personal_notes(owner_id);
create trigger notes_updated before update on public.personal_notes
  for each row execute function public.set_updated_at();

create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  kind text not null default 'workout' check (kind in ('workout','meal','goal','reminder')),
  starts_at timestamptz not null,
  ends_at timestamptz,
  all_day boolean not null default false,
  reminder_minutes int,
  notes text,
  completed boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists calendar_owner_idx on public.calendar_events(owner_id, starts_at);

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  subject text not null,
  message text not null,
  status text not null default 'open' check (status in ('open','in_progress','resolved','closed')),
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tickets_owner_idx on public.support_tickets(owner_id);
create trigger tickets_updated before update on public.support_tickets
  for each row execute function public.set_updated_at();

create table if not exists public.support_replies (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null,
  is_admin boolean not null default false,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete set null,
  rating int check (rating is null or rating between 1 and 5),
  message text,
  status text not null default 'new' check (status in ('new','reviewed','replied','closed')),
  admin_reply text,
  created_at timestamptz not null default now()
);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text,
  entity_id text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists activity_user_idx on public.activity_logs(user_id, created_at desc);
