-- MY GYM - audit, security, AI, backups, health, content, sharing, releases

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role text,
  action text not null,
  entity_type text,
  entity_id text,
  changed_fields jsonb not null default '{}'::jsonb,
  context jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_created_idx on public.audit_logs(created_at desc);
create index if not exists audit_actor_idx on public.audit_logs(actor_id);

create table if not exists public.security_deletion_records (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.profiles(id) on delete set null,
  reason text not null,
  scope jsonb not null default '{}'::jsonb,
  deleted_count int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'New conversation',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ai_conv_owner_idx on public.ai_conversations(owner_id, updated_at desc);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  role text not null check (role in ('user','assistant','system')),
  content text not null,
  created_at timestamptz not null default now()
);
create index if not exists ai_msg_conv_idx on public.ai_messages(conversation_id);

create table if not exists public.backup_metadata (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  size_bytes bigint,
  drive_file_id text,
  checksum text,
  encrypted boolean not null default true,
  status text not null default 'pending' check (status in ('pending','running','ok','failed')),
  note text
);

create table if not exists public.backup_verification_results (
  id uuid primary key default gen_random_uuid(),
  backup_id uuid references public.backup_metadata(id) on delete cascade,
  verified_at timestamptz not null default now(),
  ok boolean not null,
  details jsonb not null default '{}'::jsonb
);

create table if not exists public.system_health_metrics (
  id uuid primary key default gen_random_uuid(),
  captured_at timestamptz not null default now(),
  metric text not null,
  value numeric,
  meta jsonb not null default '{}'::jsonb
);
create index if not exists health_metric_idx on public.system_health_metrics(metric, captured_at desc);

create table if not exists public.technical_errors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  message text not null,
  stack text,
  url text,
  user_agent text,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists errors_created_idx on public.technical_errors(created_at desc);

create table if not exists public.system_change_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  kind text not null default 'content' check (kind in ('content','config','deployment','content_change','member_change','admin_change')),
  description text not null,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.content_blocks (
  id uuid primary key default gen_random_uuid(),
  key text not null,
  locale text not null default 'ar' check (locale in ('ar','en')),
  value jsonb not null default '{}'::jsonb,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (key, locale)
);

create table if not exists public.shared_workout_links (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.workout_plans(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  token text unique not null default encode(gen_random_bytes(16),'hex'),
  permission text not null default 'view' check (permission in ('view','copy')),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.deployment_releases (
  id uuid primary key default gen_random_uuid(),
  version text not null,
  environment text not null default 'production' check (environment in ('staging','production')),
  commit_sha text,
  status text not null default 'deployed' check (status in ('prepared','approved','deployed','rolled_back','failed')),
  notes text,
  approved_by uuid references public.profiles(id) on delete set null,
  deployed_at timestamptz not null default now()
);

create table if not exists public.deployment_rollbacks (
  id uuid primary key default gen_random_uuid(),
  from_release uuid references public.deployment_releases(id) on delete set null,
  to_release uuid references public.deployment_releases(id) on delete set null,
  performed_by uuid references public.profiles(id) on delete set null,
  reason text,
  created_at timestamptz not null default now()
);

-- ---------- audit helper: callable from server/triggers ----------
create or replace function public.write_audit(
  p_action text, p_entity_type text, p_entity_id text,
  p_changed jsonb default '{}'::jsonb, p_context jsonb default '{}'::jsonb
) returns void language plpgsql security definer set search_path = public as $$
declare r text;
begin
  select role into r from public.profiles where id = auth.uid();
  insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, changed_fields, context)
  values (auth.uid(), coalesce(r,'system'), p_action, p_entity_type, p_entity_id, p_changed, p_context);
end $$;
grant execute on function public.write_audit(text,text,text,jsonb,jsonb) to authenticated;

-- manual audit deletion: admin only, always recorded in the protected security record
create or replace function public.admin_delete_audit_logs(p_before timestamptz, p_reason text)
returns int language plpgsql security definer set search_path = public as $$
declare n int; who uuid := auth.uid();
begin
  if not public.is_admin() then raise exception 'not authorized'; end if;
  if p_reason is null or length(trim(p_reason)) < 5 then raise exception 'a reason is required'; end if;
  delete from public.audit_logs where created_at < p_before;
  get diagnostics n = row_count;
  insert into public.security_deletion_records (admin_id, reason, scope, deleted_count)
  values (who, p_reason, jsonb_build_object('table','audit_logs','before',p_before), n);
  insert into public.audit_logs (actor_id, actor_role, action, entity_type, changed_fields)
  values (who, 'admin', 'audit.manual_delete', 'audit_logs', jsonb_build_object('deleted', n, 'before', p_before, 'reason', p_reason));
  return n;
end $$;
grant execute on function public.admin_delete_audit_logs(timestamptz, text) to authenticated;
