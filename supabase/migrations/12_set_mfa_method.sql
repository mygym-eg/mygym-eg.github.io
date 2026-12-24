-- Choosing a second-step method is a preference, not a privileged action: allow the
-- signed-in user to set it before the step is complete, so switching to the
-- authenticator screen is not blocked by the assurance gate.
create or replace function public.set_mfa_method(p_method text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_method not in ('totp','email') then raise exception 'unknown method'; end if;
  insert into public.user_security (user_id, mfa_method)
  values (auth.uid(), p_method)
  on conflict (user_id) do update set mfa_method = excluded.mfa_method, updated_at = now();
end $$;
grant execute on function public.set_mfa_method(text) to authenticated;
