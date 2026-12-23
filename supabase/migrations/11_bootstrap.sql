-- MY GYM - minimal pre-second-factor reads the sign-in screens need

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select
  using (id = auth.uid() or (public.is_admin() and public.jwt_aal() = 'aal2'));

drop policy if exists user_security_own on public.user_security;
create policy user_security_self_read on public.user_security for select
  using (user_id = auth.uid());
create policy user_security_own_write on public.user_security for all
  using ((user_id = auth.uid() and public.second_factor_ok()) or (public.is_admin() and public.jwt_aal() = 'aal2'))
  with check (user_id = auth.uid() and public.second_factor_ok());
