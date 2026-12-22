-- MY GYM - core schema (phase 1)
create extension if not exists pgcrypto;

-- ---------- helper functions ----------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;


-- ---------- roles ----------
create table if not exists public.roles (
  key text primary key,
  name_en text not null,
  name_ar text not null,
  description text,
  created_at timestamptz not null default now()
);
insert into public.roles(key, name_en, name_ar, description) values
  ('admin','Super Admin','مدير عام','Full administrative access'),
  ('member','Member','عضو','Gym member account')
on conflict (key) do nothing;

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'member' references public.roles(key),
  status text not null default 'active' check (status in ('active','suspended','deletion_requested','deleted')),
  full_name text,
  avatar_url text,
  age int check (age is null or (age between 10 and 100)),
  height_cm numeric(5,1) check (height_cm is null or (height_cm between 50 and 260)),
  weight_kg numeric(5,1) check (weight_kg is null or (weight_kg between 20 and 400)),
  fitness_goal text check (fitness_goal is null or fitness_goal in ('build_muscle','lose_fat','strength','endurance','general_health')),
  language text not null default 'ar' check (language in ('ar','en')),
  email text,
  onboarding_completed boolean not null default false,
  tour_completed boolean not null default false,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists profiles_role_idx on public.profiles(role);
create index if not exists profiles_status_idx on public.profiles(status);
create trigger profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

-- guard: only admins may change role/status/email columns
create or replace function public.profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.role is distinct from old.role or new.status is distinct from old.status)
     and not public.is_admin() then
    raise exception 'only admins can change role or status';
  end if;
  return new;
end $$;
create trigger profiles_guard_trg before update on public.profiles
  for each row execute function public.profiles_guard();

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p
                 where p.id = auth.uid() and p.role = 'admin' and p.status = 'active');
$$;

-- ---------- invitations ----------
create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  note text,
  created_by uuid references public.profiles(id) on delete set null,
  expires_at timestamptz not null default (now() + interval '7 days'),
  revoked_at timestamptz,
  max_uses int check (max_uses is null or max_uses > 0),
  use_count int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists invitations_code_idx on public.invitations(code);

create table if not exists public.invitation_uses (
  id uuid primary key default gen_random_uuid(),
  invitation_id uuid not null references public.invitations(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  email text,
  used_at timestamptz not null default now()
);
create index if not exists invitation_uses_inv_idx on public.invitation_uses(invitation_id);

-- validate a code without exposing the table (used by the public registration form)
create or replace function public.check_invitation(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare inv public.invitations;
begin
  select * into inv from public.invitations where code = p_code;
  if not found then return jsonb_build_object('valid', false, 'reason', 'not_found'); end if;
  if inv.revoked_at is not null then return jsonb_build_object('valid', false, 'reason', 'revoked'); end if;
  if inv.expires_at < now() then return jsonb_build_object('valid', false, 'reason', 'expired'); end if;
  if inv.max_uses is not null and inv.use_count >= inv.max_uses then
    return jsonb_build_object('valid', false, 'reason', 'exhausted');
  end if;
  return jsonb_build_object('valid', true, 'expires_at', inv.expires_at);
end $$;
grant execute on function public.check_invitation(text) to anon, authenticated;

-- ---------- new auth user -> profile ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare inv public.invitations; meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  select * into inv from public.invitations where code = (meta->>'invite_code');
  if not found or inv.revoked_at is not null or inv.expires_at < now()
     or (inv.max_uses is not null and inv.use_count >= inv.max_uses) then
    raise exception 'A valid invitation is required to create an account';
  end if;

  insert into public.profiles (id, email, full_name, language)
  values (new.id, new.email, nullif(meta->>'full_name',''), coalesce(nullif(meta->>'language',''),'ar'));

  update public.invitations set use_count = use_count + 1 where id = inv.id;
  insert into public.invitation_uses (invitation_id, user_id, email) values (inv.id, new.id, new.email);

  insert into public.member_settings (user_id) values (new.id) on conflict do nothing;
  insert into public.notification_preferences (user_id) values (new.id) on conflict do nothing;
  insert into public.quiet_hours (user_id) values (new.id) on conflict do nothing;
  insert into public.rest_timer_preferences (user_id) values (new.id) on conflict do nothing;
  insert into public.privacy_consents (user_id, kind, granted) values
    (new.id,'terms',true),(new.id,'privacy',true),(new.id,'ai_personalization',false),
    (new.id,'progress_sharing',false)
  on conflict do nothing;
  insert into public.activity_logs (user_id, action, entity_type, entity_id)
  values (new.id, 'account.created', 'profile', new.id::text);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- member settings ----------
create table if not exists public.member_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  language text not null default 'ar' check (language in ('ar','en')),
  sounds_enabled boolean not null default true,
  sound_choice text not null default 'chime' check (sound_choice in ('chime','pulse','bell','none')),
  units text not null default 'metric' check (units in ('metric','imperial')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger member_settings_updated before update on public.member_settings
  for each row execute function public.set_updated_at();

create table if not exists public.privacy_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('terms','privacy','cookies','ai_personalization','progress_sharing')),
  granted boolean not null default false,
  policy_version text not null default '2026-12-01',
  granted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, kind)
);

create table if not exists public.user_security (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  mfa_method text check (mfa_method is null or mfa_method in ('totp','email')),
  last_login_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.mfa_recovery_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  code_hash text not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists mfa_recovery_user_idx on public.mfa_recovery_codes(user_id);
