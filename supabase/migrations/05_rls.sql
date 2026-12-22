-- MY GYM - grants and row level security

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on public.exercises, public.foods, public.achievements, public.content_blocks to anon;
alter view public.workout_history set (security_invoker = true);

-- ---------- generic owner_id tables ----------
do $$
declare t text;
begin
  foreach t in array array[
    'workout_plans','workout_sessions','personal_records','progress_entries',
    'body_measurements','meals','water_logs','personal_challenges','personal_notes',
    'calendar_events','support_tickets','ai_conversations',
    'shared_workout_links','exercise_media'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t||'_owner_all', t);
    if t = 'exercise_media' then
      execute format($f$create policy %I on public.%I for select using (true)$f$, t||'_read', t);
    else
      execute format($f$create policy %I on public.%I for select using (owner_id = auth.uid() or public.is_admin())$f$, t||'_select', t);
      execute format($f$create policy %I on public.%I for insert with check (owner_id = auth.uid())$f$, t||'_insert', t);
      execute format($f$create policy %I on public.%I for update using (owner_id = auth.uid()) with check (owner_id = auth.uid())$f$, t||'_update', t);
      execute format($f$create policy %I on public.%I for delete using (owner_id = auth.uid() or public.is_admin())$f$, t||'_delete', t);
    end if;
  end loop;
end $$;

-- ---------- child tables (ownership through parent) ----------
alter table public.workout_plan_exercises enable row level security;
create policy wpe_all on public.workout_plan_exercises for all
  using (exists (select 1 from public.workout_plans p where p.id = plan_id and (p.owner_id = auth.uid() or public.is_admin())))
  with check (exists (select 1 from public.workout_plans p where p.id = plan_id and p.owner_id = auth.uid()));

alter table public.workout_sets enable row level security;
create policy sets_all on public.workout_sets for all
  using (exists (select 1 from public.workout_sessions s where s.id = session_id and (s.owner_id = auth.uid() or public.is_admin())))
  with check (exists (select 1 from public.workout_sessions s where s.id = session_id and s.owner_id = auth.uid()));

alter table public.meal_items enable row level security;
create policy meal_items_all on public.meal_items for all
  using (exists (select 1 from public.meals m where m.id = meal_id and (m.owner_id = auth.uid() or public.is_admin())))
  with check (exists (select 1 from public.meals m where m.id = meal_id and m.owner_id = auth.uid()));

alter table public.ai_messages enable row level security;
create policy ai_msg_all on public.ai_messages for all
  using (exists (select 1 from public.ai_conversations c where c.id = conversation_id and c.owner_id = auth.uid()))
  with check (exists (select 1 from public.ai_conversations c where c.id = conversation_id and c.owner_id = auth.uid()));

alter table public.support_replies enable row level security;
create policy replies_select on public.support_replies for select
  using (exists (select 1 from public.support_tickets t where t.id = ticket_id and (t.owner_id = auth.uid() or public.is_admin())));
create policy replies_insert on public.support_replies for insert
  with check (exists (select 1 from public.support_tickets t where t.id = ticket_id and (t.owner_id = auth.uid() or public.is_admin())));

-- ---------- user_id singleton tables ----------
do $$
declare t text;
begin
  foreach t in array array[
    'member_settings','notification_preferences','quiet_hours','rest_timer_preferences',
    'privacy_consents','user_security','nutrition_targets'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t||'_own', t);
    execute format($f$create policy %I on public.%I for all using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid())$f$, t||'_own', t);
  end loop;
end $$;


-- notifications, achievements, points: keyed by user_id
do $$
declare t text;
begin
  foreach t in array array['notifications','user_achievements','points_ledger'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format($f$create policy %I on public.%I for select using (user_id = auth.uid() or public.is_admin())$f$, t||'_select', t);
    execute format($f$create policy %I on public.%I for insert with check (user_id = auth.uid() or public.is_admin())$f$, t||'_insert', t);
    execute format($f$create policy %I on public.%I for update using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin())$f$, t||'_update', t);
    execute format($f$create policy %I on public.%I for delete using (user_id = auth.uid() or public.is_admin())$f$, t||'_delete', t);
  end loop;
end $$;

-- ---------- profiles ----------
alter table public.profiles enable row level security;
create policy profiles_select on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy profiles_update on public.profiles for update using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());
create policy profiles_admin_delete on public.profiles for delete using (public.is_admin());

-- ---------- invitations ----------
alter table public.invitations enable row level security;
create policy invitations_admin_select on public.invitations for select using (public.is_admin());
create policy invitations_admin_insert on public.invitations for insert with check (public.is_admin());
create policy invitations_admin_update on public.invitations for update using (public.is_admin()) with check (public.is_admin());
create policy invitations_admin_delete on public.invitations for delete using (public.is_admin());

alter table public.invitation_uses enable row level security;
create policy invitation_uses_admin on public.invitation_uses for select using (public.is_admin() or user_id = auth.uid());

-- ---------- reference libraries ----------
alter table public.exercises enable row level security;
create policy exercises_read on public.exercises for select using (is_shared or owner_id = auth.uid() or public.is_admin());
create policy exercises_insert on public.exercises for insert with check (owner_id = auth.uid() or public.is_admin());
create policy exercises_update on public.exercises for update using (owner_id = auth.uid() or public.is_admin()) with check (owner_id = auth.uid() or public.is_admin());
create policy exercises_delete on public.exercises for delete using (owner_id = auth.uid() or public.is_admin());

alter table public.foods enable row level security;
create policy foods_read on public.foods for select using (is_shared or owner_id = auth.uid() or public.is_admin());
create policy foods_insert on public.foods for insert with check (owner_id = auth.uid() or public.is_admin());
create policy foods_update on public.foods for update using (owner_id = auth.uid() or public.is_admin()) with check (owner_id = auth.uid() or public.is_admin());
create policy foods_delete on public.foods for delete using (owner_id = auth.uid() or public.is_admin());

alter table public.achievements enable row level security;
create policy achievements_read on public.achievements for select using (true);
create policy achievements_write on public.achievements for all using (public.is_admin()) with check (public.is_admin());

-- ---------- admin-only tables ----------
do $$
declare t text;
begin
  foreach t in array array[
    'audit_logs','security_deletion_records','backup_metadata','backup_verification_results',
    'system_health_metrics','technical_errors','system_change_logs','deployment_releases',
    'deployment_rollbacks','feedback'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t||'_admin_read', t);
    execute format($f$create policy %I on public.%I for select using (public.is_admin())$f$, t||'_admin_read', t);
  end loop;
end $$;

create policy errors_insert_any on public.technical_errors for insert with check (true);
create policy feedback_insert_own on public.feedback for insert with check (owner_id = auth.uid() or owner_id is null);
create policy feedback_read_own on public.feedback for select using (owner_id = auth.uid() or public.is_admin());
create policy feedback_admin_update on public.feedback for update using (public.is_admin()) with check (public.is_admin());

-- activity logs: members see their own, admins see all
alter table public.activity_logs enable row level security;
create policy activity_select on public.activity_logs for select using (user_id = auth.uid() or public.is_admin());
create policy activity_insert on public.activity_logs for insert with check (user_id = auth.uid());

-- content management
alter table public.content_blocks enable row level security;
create policy content_read on public.content_blocks for select using (true);
create policy content_write on public.content_blocks for all using (public.is_admin()) with check (public.is_admin());

-- roles table: readable by all signed-in users
alter table public.roles enable row level security;
create policy roles_read on public.roles for select using (true);

-- recovery codes: never readable by the client, only used through a server function
alter table public.mfa_recovery_codes enable row level security;
