-- MY GYM - training / nutrition / progress schema

create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  slug text unique,
  name_en text not null,
  name_ar text not null,
  muscle_group text not null check (muscle_group in ('chest','back','shoulders','arms','legs','abs','cardio')),
  equipment text,
  difficulty text check (difficulty is null or difficulty in ('beginner','intermediate','advanced')),
  instructions_en text, instructions_ar text,
  tips_en text, tips_ar text,
  mistakes_en text, mistakes_ar text,
  image_url text, video_url text,
  is_shared boolean not null default true,
  owner_id uuid references public.profiles(id) on delete cascade,
  source text not null default 'seed' check (source in ('seed','admin','member')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (is_shared or owner_id is not null)
);
create index if not exists exercises_muscle_idx on public.exercises(muscle_group);
create index if not exists exercises_owner_idx on public.exercises(owner_id);
create trigger exercises_updated before update on public.exercises
  for each row execute function public.set_updated_at();

create table if not exists public.exercise_media (
  id uuid primary key default gen_random_uuid(),
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  kind text not null check (kind in ('image','video','animation')),
  url text not null,
  thumbnail_url text,
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.foods (
  id uuid primary key default gen_random_uuid(),
  name_en text not null, name_ar text not null,
  serving_size numeric(8,2) not null default 100,
  serving_unit text not null default 'g',
  calories numeric(8,2) not null default 0,
  protein_g numeric(8,2) not null default 0,
  carbs_g numeric(8,2) not null default 0,
  fat_g numeric(8,2) not null default 0,
  sugar_g numeric(8,2) not null default 0,
  fiber_g numeric(8,2) not null default 0,
  is_shared boolean not null default true,
  owner_id uuid references public.profiles(id) on delete cascade,
  source text not null default 'seed' check (source in ('seed','admin','member')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (is_shared or owner_id is not null)
);
create index if not exists foods_owner_idx on public.foods(owner_id);

create table if not exists public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  split_type text check (split_type in ('push_pull_legs','upper_lower','bro_split','full_body','custom')),
  description text,
  is_template boolean not null default false,
  forked_from uuid references public.workout_plans(id) on delete set null,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists workout_plans_owner_idx on public.workout_plans(owner_id);
create trigger workout_plans_updated before update on public.workout_plans
  for each row execute function public.set_updated_at();

create table if not exists public.workout_plan_exercises (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.workout_plans(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete restrict,
  position int not null default 0,
  sets int not null default 3 check (sets between 1 and 20),
  reps text not null default '8-12',
  target_weight_kg numeric(6,2),
  rest_seconds int not null default 90 check (rest_seconds between 0 and 900),
  notes text
);
create index if not exists wpe_plan_idx on public.workout_plan_exercises(plan_id);

create table if not exists public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  plan_id uuid references public.workout_plans(id) on delete set null,
  name text,
  status text not null default 'in_progress' check (status in ('in_progress','completed','abandoned')),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  duration_seconds int,
  total_volume_kg numeric(10,2) not null default 0,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists sessions_owner_idx on public.workout_sessions(owner_id, started_at desc);

create table if not exists public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.workout_sessions(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete restrict,
  set_number int not null,
  reps int,
  weight_kg numeric(6,2),
  rpe numeric(3,1),
  rest_seconds int,
  completed boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists sets_session_idx on public.workout_sets(session_id);

create or replace view public.workout_history as
  select s.*, (select count(*) from public.workout_sets ws where ws.session_id = s.id) as set_count
  from public.workout_sessions s where s.status = 'completed';

create table if not exists public.personal_records (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  kind text not null default 'max_weight' check (kind in ('max_weight','max_reps','max_volume')),
  value numeric(8,2) not null,
  unit text not null default 'kg',
  session_id uuid references public.workout_sessions(id) on delete set null,
  achieved_at timestamptz not null default now()
);
create index if not exists pr_owner_idx on public.personal_records(owner_id);

create table if not exists public.progress_entries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  entry_date date not null default current_date,
  body_weight_kg numeric(5,1),
  notes text,
  created_at timestamptz not null default now(),
  unique (owner_id, entry_date)
);

create table if not exists public.body_measurements (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  measured_at date not null default current_date,
  weight_kg numeric(5,1),
  waist_cm numeric(5,1),
  chest_cm numeric(5,1),
  arm_cm numeric(5,1),
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists measurements_owner_idx on public.body_measurements(owner_id, measured_at desc);

create table if not exists public.meals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  meal_date date not null default current_date,
  category text not null check (category in ('breakfast','lunch','dinner','snacks')),
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists meals_owner_idx on public.meals(owner_id, meal_date desc);

create table if not exists public.meal_items (
  id uuid primary key default gen_random_uuid(),
  meal_id uuid not null references public.meals(id) on delete cascade,
  food_id uuid references public.foods(id) on delete set null,
  name text not null,
  quantity numeric(8,2) not null default 1,
  serving_size numeric(8,2) not null default 100,
  serving_unit text not null default 'g',
  calories numeric(8,2) not null default 0,
  protein_g numeric(8,2) not null default 0,
  carbs_g numeric(8,2) not null default 0,
  fat_g numeric(8,2) not null default 0,
  sugar_g numeric(8,2) not null default 0,
  fiber_g numeric(8,2) not null default 0,
  is_estimate boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists meal_items_meal_idx on public.meal_items(meal_id);

create table if not exists public.water_logs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  log_date date not null default current_date,
  amount_ml int not null check (amount_ml > 0 and amount_ml <= 5000),
  created_at timestamptz not null default now()
);
create index if not exists water_owner_idx on public.water_logs(owner_id, log_date desc);

create table if not exists public.nutrition_targets (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  mode text not null default 'manual' check (mode in ('manual','estimated')),
  calories int, protein_g int, carbs_g int, fat_g int,
  water_ml int default 2500,
  updated_at timestamptz not null default now()
);

create table if not exists public.rest_timer_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  presets int[] not null default '{30,60,90,120}',
  default_seconds int not null default 90,
  auto_start boolean not null default true,
  updated_at timestamptz not null default now()
);
