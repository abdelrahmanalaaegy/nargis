revoke all on function nargis_private.admin_businesses_control_v1(text,integer) from public,anon;
grant execute on function nargis_private.admin_businesses_control_v1(text,integer) to authenticated;
revoke all on function public.admin_businesses_control_v1(text,integer) from public,anon;
grant execute on function public.admin_businesses_control_v1(text,integer) to authenticated;
