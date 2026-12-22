-- MY GYM - server functions used by the client

-- store hashed recovery codes (plain codes never leave the browser)
create or replace function public.set_recovery_codes(p_hashes text[])
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from public.mfa_recovery_codes where user_id = auth.uid();
  insert into public.mfa_recovery_codes (user_id, code_hash)
    select auth.uid(), h from unnest(p_hashes) h;
  get diagnostics n = row_count;
  return n;
end $$;
grant execute on function public.set_recovery_codes(text[]) to authenticated;

create or replace function public.verify_recovery_code(p_hash text)
returns boolean language plpgsql security definer set search_path = public as $$
declare found_id uuid;
begin
  if auth.uid() is null then return false; end if;
  select id into found_id from public.mfa_recovery_codes
    where user_id = auth.uid() and code_hash = p_hash and used_at is null limit 1;
  if found_id is null then return false; end if;
  update public.mfa_recovery_codes set used_at = now() where id = found_id;
  insert into public.audit_logs (actor_id, actor_role, action, entity_type, changed_fields)
    values (auth.uid(), 'member', 'mfa.recovery_code_used', 'mfa', '{}'::jsonb);
  return true;
end $$;
grant execute on function public.verify_recovery_code(text) to authenticated;

-- admin resets a member's authenticator (used after a recovery-code request)
create or replace function public.admin_reset_mfa(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not authorized'; end if;
  delete from auth.mfa_factors where user_id = p_user;
  delete from public.mfa_recovery_codes where user_id = p_user;
  insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, changed_fields)
    values (auth.uid(), 'admin', 'member.mfa_reset', 'profile', p_user::text, '{}'::jsonb);
end $$;
grant execute on function public.admin_reset_mfa(uuid) to authenticated;

-- admin actions with audit trail
create or replace function public.admin_set_member_status(p_user uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not authorized'; end if;
  if p_status not in ('active','suspended','deletion_requested','deleted') then raise exception 'bad status'; end if;
  update public.profiles set status = p_status where id = p_user and role <> 'admin';
  insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, changed_fields)
    values (auth.uid(), 'admin', 'member.status_changed', 'profile', p_user::text, jsonb_build_object('status', p_status));
end $$;
grant execute on function public.admin_set_member_status(uuid, text) to authenticated;

create or replace function public.admin_create_invitation(p_note text, p_days int default 7, p_max_uses int default null)
returns public.invitations language plpgsql security definer set search_path = public as $$
declare inv public.invitations;
begin
  if not public.is_admin() then raise exception 'not authorized'; end if;
  insert into public.invitations (code, note, created_by, expires_at, max_uses)
  values (upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)), p_note, auth.uid(),
          now() + make_interval(days => coalesce(p_days,7)), p_max_uses)
  returning * into inv;
  insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, changed_fields)
    values (auth.uid(), 'admin', 'invitation.created', 'invitation', inv.id::text,
            jsonb_build_object('note', p_note, 'expires_at', inv.expires_at));
  return inv;
end $$;
grant execute on function public.admin_create_invitation(text, int, int) to authenticated;

create or replace function public.admin_revoke_invitation(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not authorized'; end if;
  update public.invitations set revoked_at = now() where id = p_id;
  insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id)
    values (auth.uid(), 'admin', 'invitation.revoked', 'invitation', p_id::text);
end $$;
grant execute on function public.admin_revoke_invitation(uuid) to authenticated;

-- member asks for account deletion
create or replace function public.request_account_deletion(p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  update public.profiles set status = 'deletion_requested' where id = auth.uid();
  insert into public.activity_logs (user_id, action, entity_type, entity_id, meta)
    values (auth.uid(), 'account.deletion_requested', 'profile', auth.uid()::text,
            jsonb_build_object('reason', p_reason));
end $$;
grant execute on function public.request_account_deletion(text) to authenticated;

-- full personal data export (RLS-safe: built server side for the caller only)
create or replace function public.export_my_data()
returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); out jsonb;
begin
  if u is null then raise exception 'not signed in'; end if;
  select jsonb_build_object(
    'exported_at', now(),
    'profile', (select to_jsonb(p) from public.profiles p where p.id = u),
    'settings', (select to_jsonb(s) from public.member_settings s where s.user_id = u),
    'consents', (select coalesce(jsonb_agg(to_jsonb(c)),'[]'::jsonb) from public.privacy_consents c where c.user_id = u),
    'workout_plans', (select coalesce(jsonb_agg(to_jsonb(w)),'[]'::jsonb) from public.workout_plans w where w.owner_id = u),
    'workout_sessions', (select coalesce(jsonb_agg(to_jsonb(s)),'[]'::jsonb) from public.workout_sessions s where s.owner_id = u),
    'meals', (select coalesce(jsonb_agg(to_jsonb(m)),'[]'::jsonb) from public.meals m where m.owner_id = u),
    'water_logs', (select coalesce(jsonb_agg(to_jsonb(w)),'[]'::jsonb) from public.water_logs w where w.owner_id = u),
    'measurements', (select coalesce(jsonb_agg(to_jsonb(b)),'[]'::jsonb) from public.body_measurements b where b.owner_id = u),
    'personal_records', (select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from public.personal_records r where r.owner_id = u),
    'notes', (select coalesce(jsonb_agg(to_jsonb(n)),'[]'::jsonb) from public.personal_notes n where n.owner_id = u),
    'activity', (select coalesce(jsonb_agg(to_jsonb(a)),'[]'::jsonb) from public.activity_logs a where a.user_id = u)
  ) into out;
  return out;
end $$;
grant execute on function public.export_my_data() to authenticated;
