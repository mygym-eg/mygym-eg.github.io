-- 14_repdb.sql
-- RepDB exercise dataset: enrichment columns, category model, favourites.

alter table public.exercises add column if not exists repdb_id text;
alter table public.exercises add column if not exists description_en text;
alter table public.exercises add column if not exists description_ar text;
alter table public.exercises add column if not exists primary_muscles text[];
alter table public.exercises add column if not exists secondary_muscles text[];
alter table public.exercises add column if not exists equipment_slug text;
alter table public.exercises add column if not exists body_part text;
alter table public.exercises add column if not exists dataset_category text;
alter table public.exercises add column if not exists met numeric;
alter table public.exercises add column if not exists is_unilateral boolean;
alter table public.exercises add column if not exists is_bodyweight boolean;
alter table public.exercises add column if not exists force_type text;
alter table public.exercises add column if not exists mechanic text;
alter table public.exercises add column if not exists goals text[];
alter table public.exercises add column if not exists tags text[];
alter table public.exercises add column if not exists image_start text;
alter table public.exercises add column if not exists image_peak text;
alter table public.exercises add column if not exists is_enabled boolean not null default true;

create unique index if not exists exercises_repdb_id_key on public.exercises(repdb_id) where repdb_id is not null;

-- legacy single muscle_group is still used by plans; widen it so mapped categories fit
alter table public.exercises drop constraint if exists exercises_muscle_group_check;
alter table public.exercises add constraint exercises_muscle_group_check
  check (muscle_group = any (array['chest','back','shoulders','arms','legs','abs','cardio','glutes','full_body','stretching']));

create table if not exists public.exercise_categories (
  slug text primary key,
  name_en text not null,
  name_ar text not null,
  sort int not null default 0
);

insert into public.exercise_categories (slug, name_en, name_ar, sort) values
  ('chest','Chest','الصدر',1),
  ('back','Back','الظهر',2),
  ('shoulders','Shoulders','الأكتاف',3),
  ('biceps','Biceps','البايسبس',4),
  ('triceps','Triceps','الترايسبس',5),
  ('forearms','Forearms','الساعد',6),
  ('legs','Legs','الأرجل',7),
  ('glutes','Glutes','المؤخرة',8),
  ('abs','Abs','البطن',9),
  ('cardio','Cardio','كارديو',10),
  ('full_body','Full Body','الجسم كامل',11),
  ('stretching','Stretching','الإطالة',12)
on conflict (slug) do update set name_en = excluded.name_en, name_ar = excluded.name_ar, sort = excluded.sort;

create table if not exists public.exercise_category_links (
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  category_slug text not null references public.exercise_categories(slug) on delete cascade,
  primary key (exercise_id, category_slug)
);
create index if not exists exercise_category_links_cat_idx on public.exercise_category_links(category_slug);

create table if not exists public.exercise_favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, exercise_id)
);

alter table public.exercise_categories enable row level security;
alter table public.exercise_category_links enable row level security;
alter table public.exercise_favorites enable row level security;

drop policy if exists exercise_categories_select on public.exercise_categories;
create policy exercise_categories_select on public.exercise_categories for select using (true);

drop policy if exists exercise_category_links_select on public.exercise_category_links;
create policy exercise_category_links_select on public.exercise_category_links for select using (true);

drop policy if exists exercise_favorites_all on public.exercise_favorites;
create policy exercise_favorites_all on public.exercise_favorites for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- exercise rows: members read shared + their own, admins read everything, admins write shared rows
drop policy if exists exercises_select on public.exercises;
create policy exercises_select on public.exercises for select
  using (is_shared or owner_id = auth.uid() or public.is_admin());
