-- Expose merchant soft-delete separately from admin archival in the admin list.
drop function if exists public.admin_businesses_control_v1(text,integer);
drop function if exists nargis_private.admin_businesses_control_v1(text,integer);

create function nargis_private.admin_businesses_control_v1(p_query text,p_offset integer)
returns table(
 business_id uuid,name text,owner_id uuid,owner_email text,status text,paused boolean,
 admin_paused boolean,admin_paused_until timestamptz,admin_pause_reason text,
 deleted_at timestamptz,deleted_reason text,review_revision bigint,merchant_deleted_at timestamptz
)
language plpgsql
stable
security definer
set search_path to ''
as $function$
begin
 perform nargis_private.require_active_session();
 if auth.uid() is null or not nargis_private.v5_is_super_admin() then
  raise exception 'super admin required' using errcode='42501';
 end if;
 if p_offset is null or p_offset not between 0 and 240000 or char_length(coalesce(p_query,''))>254 then
  raise exception 'invalid query' using errcode='22023';
 end if;
 return query
 select b.id,b.name,b.owner_id,u.email::text,b.status,b.paused,b.admin_paused,b.admin_paused_until,
  b.admin_pause_reason,b.admin_deleted_at,b.admin_deleted_reason,b.review_revision,b.deleted_at
 from public.businesses b join auth.users u on u.id=b.owner_id
 where coalesce(trim(p_query),'')='' or b.id::text=trim(p_query)
  or position(lower(trim(p_query)) in lower(b.name))>0
  or position(lower(trim(p_query)) in lower(coalesce(u.email,'')))>0
 order by b.created_at desc,b.id desc limit 25 offset p_offset;
end
$function$;

create function public.admin_businesses_control_v1(p_query text,p_offset integer)
returns table(
 business_id uuid,name text,owner_id uuid,owner_email text,status text,paused boolean,
 admin_paused boolean,admin_paused_until timestamptz,admin_pause_reason text,
 deleted_at timestamptz,deleted_reason text,review_revision bigint,merchant_deleted_at timestamptz
)
language sql
stable
set search_path to ''
as $function$
 select * from nargis_private.admin_businesses_control_v1(p_query,p_offset)
$function$;

grant execute on function nargis_private.admin_businesses_control_v1(text,integer) to authenticated;
grant execute on function public.admin_businesses_control_v1(text,integer) to authenticated;
revoke all on function public.admin_businesses_control_v1(text,integer) from public,anon;
