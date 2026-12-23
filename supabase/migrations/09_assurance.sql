-- MY GYM - second-factor assurance enforced in the database

create or replace function public.jwt_aal() returns text
language sql stable as $$ select coalesce(auth.jwt() ->> 'aal', 'aal1') $$;

-- A session proves a second factor when GoTrue signed it as aal2 (authenticator app),
-- or when the session itself was minted by an emailed token (amr = otp) for an account
-- whose chosen method is email.
create or replace function public.second_factor_ok() returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2' then true
    when exists (
      select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) e
      where e ->> 'method' = 'otp'
    ) and exists (
      select 1 from public.user_security us
      where us.user_id = auth.uid() and us.mfa_method = 'email'
    ) then true
    else false
  end;
$$;
grant execute on function public.second_factor_ok() to authenticated;

-- ---------- member-owned tables: require a proven second factor ----------
do $$
declare t text;
begin
  foreach t in array array[
    'workout_plans','workout_sessions','personal_records','progress_entries',
    'body_measurements','meals','water_logs','personal_challenges','personal_notes',
    'calendar_events','support_tickets','ai_conversations','shared_workout_links'
  ] loop
    execute format('drop policy if exists %I on public.%I', t||'_select', t);
    execute format('drop policy if exists %I on public.%I', t||'_insert', t);
    execute format('drop policy if exists %I on public.%I', t||'_update', t);
    execute format('drop policy if exists %I on public.%I', t||'_delete', t);
    execute format($f$create policy %I on public.%I for select using ((owner_id = auth.uid() and public.second_factor_ok()) or (public.is_admin() and public.jwt_aal() = 'aal2'))$f$, t||'_select', t);
    execute format($f$create policy %I on public.%I for insert with check (owner_id = auth.uid() and public.second_factor_ok())$f$, t||'_insert', t);
    execute format($f$create policy %I on public.%I for update using (owner_id = auth.uid() and public.second_factor_ok()) with check (owner_id = auth.uid() and public.second_factor_ok())$f$, t||'_update', t);
    execute format($f$create policy %I on public.%I for delete using ((owner_id = auth.uid() and public.second_factor_ok()) or (public.is_admin() and public.jwt_aal() = 'aal2'))$f$, t||'_delete', t);
  end loop;
end $$;


-- notifications, achievements, points: keyed by user_id
do $$
declare t text;
begin
  foreach t in array array['notifications','user_achievements','points_ledger'] loop
    execute format('drop policy if exists %I on public.%I', t||'_select', t);
    execute format('drop policy if exists %I on public.%I', t||'_insert', t);
    execute format('drop policy if exists %I on public.%I', t||'_update', t);
    execute format('drop policy if exists %I on public.%I', t||'_delete', t);
    execute format($f$create policy %I on public.%I for select using ((user_id = auth.uid() and public.second_factor_ok()) or (public.is_admin() and public.jwt_aal() = 'aal2'))$f$, t||'_select', t);
    execute format($f$create policy %I on public.%I for insert with check (public.second_factor_ok() and (user_id = auth.uid() or public.is_admin()))$f$, t||'_insert', t);
    execute format($f$create policy %I on public.%I for update using (user_id = auth.uid() and public.second_factor_ok()) with check (user_id = auth.uid() and public.second_factor_ok())$f$, t||'_update', t);
    execute format($f$create policy %I on public.%I for delete using ((user_id = auth.uid() and public.second_factor_ok()) or (public.is_admin() and public.jwt_aal() = 'aal2'))$f$, t||'_delete', t);
  end loop;
end $$;

-- ---------- child tables ----------
drop policy if exists wpe_all on public.workout_plan_exercises;
create policy wpe_all on public.workout_plan_exercises for all
  using (exists (select 1 from public.workout_plans p where p.id = plan_id and (p.owner_id = auth.uid() or public.is_admin())))
  with check (public.second_factor_ok() and exists (select 1 from public.workout_plans p where p.id = plan_id and p.owner_id = auth.uid()));

drop policy if exists sets_all on public.workout_sets;
create policy sets_all on public.workout_sets for all
  using (exists (select 1 from public.workout_sessions s where s.id = session_id and (s.owner_id = auth.uid() or public.is_admin())))
  with check (public.second_factor_ok() and exists (select 1 from public.workout_sessions s where s.id = session_id and s.owner_id = auth.uid()));

drop policy if exists meal_items_all on public.meal_items;
create policy meal_items_all on public.meal_items for all
  using (exists (select 1 from public.meals m where m.id = meal_id and (m.owner_id = auth.uid() or public.is_admin())))
  with check (public.second_factor_ok() and exists (select 1 from public.meals m where m.id = meal_id and m.owner_id = auth.uid()));

drop policy if exists ai_msg_all on public.ai_messages;
create policy ai_msg_all on public.ai_messages for all
  using (exists (select 1 from public.ai_conversations c where c.id = conversation_id and c.owner_id = auth.uid()))
  with check (public.second_factor_ok() and exists (select 1 from public.ai_conversations c where c.id = conversation_id and c.owner_id = auth.uid()));

drop policy if exists replies_select on public.support_replies;
create policy replies_select on public.support_replies for select
  using (public.second_factor_ok() and exists (select 1 from public.support_tickets t where t.id = ticket_id and (t.owner_id = auth.uid() or public.is_admin())));
drop policy if exists replies_insert on public.support_replies;
create policy replies_insert on public.support_replies for insert
  with check (public.second_factor_ok() and exists (select 1 from public.support_tickets t where t.id = ticket_id and (t.owner_id = auth.uid() or public.is_admin())));

-- ---------- singleton user tables ----------
do $$
declare t text;
begin
  foreach t in array array[
    'member_settings','notification_preferences','quiet_hours','rest_timer_preferences',
    'privacy_consents','user_security','nutrition_targets'
  ] loop
    execute format('drop policy if exists %I on public.%I', t||'_own', t);
    execute format($f$create policy %I on public.%I for all using ((user_id = auth.uid() and public.second_factor_ok()) or (public.is_admin() and public.jwt_aal() = 'aal2')) with check (user_id = auth.uid())$f$, t||'_own', t);
  end loop;
end $$;

-- ---------- profiles ----------
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select
  using ((id = auth.uid() and public.second_factor_ok()) or (public.is_admin() and public.jwt_aal() = 'aal2'));
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update
  using ((id = auth.uid() and public.second_factor_ok()) or (public.is_admin() and public.jwt_aal() = 'aal2'))
  with check ((id = auth.uid() and public.second_factor_ok()) or (public.is_admin() and public.jwt_aal() = 'aal2'));

-- ---------- admin-only tables: admin plus aal2 ----------
do $$
declare t text;
begin
  foreach t in array array[
    'audit_logs','security_deletion_records','backup_metadata','backup_verification_results',
    'system_health_metrics','technical_errors','system_change_logs','deployment_releases',
    'deployment_rollbacks','invitations','invitation_uses','feedback','activity_logs'
  ] loop
    execute format('drop policy if exists %I on public.%I', t||'_admin_read', t);
    execute format('drop policy if exists %I on public.%I', t||'_admin_select', t);
    execute format($f$create policy %I on public.%I for select using (public.is_admin() and public.jwt_aal() = 'aal2')$f$, t||'_admin_read', t);
  end loop;
end $$;

drop policy if exists invitations_admin_insert on public.invitations;
create policy invitations_admin_insert on public.invitations for insert
  with check (public.is_admin() and public.jwt_aal() = 'aal2');
drop policy if exists invitations_admin_update on public.invitations;
create policy invitations_admin_update on public.invitations for update
  using (public.is_admin() and public.jwt_aal() = 'aal2') with check (public.is_admin() and public.jwt_aal() = 'aal2');
drop policy if exists invitations_admin_delete on public.invitations;
create policy invitations_admin_delete on public.invitations for delete
  using (public.is_admin() and public.jwt_aal() = 'aal2');

drop policy if exists feedback_admin_update on public.feedback;
create policy feedback_admin_update on public.feedback for update
  using (public.is_admin() and public.jwt_aal() = 'aal2') with check (public.is_admin() and public.jwt_aal() = 'aal2');
drop policy if exists feedback_read_own on public.feedback;
create policy feedback_read_own on public.feedback for select
  using ((owner_id = auth.uid() and public.second_factor_ok()) or (public.is_admin() and public.jwt_aal() = 'aal2'));
drop policy if exists feedback_insert_own on public.feedback;
create policy feedback_insert_own on public.feedback for insert
  with check (public.second_factor_ok() and (owner_id = auth.uid() or owner_id is null));

drop policy if exists activity_insert on public.activity_logs;
create policy activity_insert on public.activity_logs for insert
  with check (public.second_factor_ok() and user_id = auth.uid());
drop policy if exists errors_insert_any on public.technical_errors;
create policy errors_insert_any on public.technical_errors for insert with check (true);
