-- MY GYM - admin authority requires a verified second factor (aal2)
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
      and p.status = 'active'
      and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
  );
$$;

-- exports and deletion requests also need the second factor
create or replace function public.export_my_data()
returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); out jsonb;
begin
  if u is null then raise exception 'not signed in'; end if;
  if not public.second_factor_ok() then raise exception 'two-factor verification required'; end if;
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

create or replace function public.request_account_deletion(p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not public.second_factor_ok() then raise exception 'two-factor verification required'; end if;
  update public.profiles set status = 'deletion_requested' where id = auth.uid();
  insert into public.activity_logs (user_id, action, entity_type, entity_id, meta)
    values (auth.uid(), 'account.deletion_requested', 'profile', auth.uid()::text,
            jsonb_build_object('reason', p_reason));
end $$;
