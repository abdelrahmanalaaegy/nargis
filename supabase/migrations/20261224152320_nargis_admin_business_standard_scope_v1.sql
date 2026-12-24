-- Admin members can manage ordinary activities; protected owner records remain explicitly allowlisted.
create or replace function nargis_private.can_manage_business_v1(p_business uuid)
returns boolean language plpgsql stable security definer set search_path to ''
as $function$
declare owner_uid uuid;
begin
 if auth.uid() is null or p_business is null then return false; end if;
 if nargis_private.v5_is_super_admin() then return true; end if;
 if not exists(select 1 from public.admin_members m where m.user_id=auth.uid()) then return false; end if;
 select b.owner_id into owner_uid from public.businesses b where b.id=p_business;
 if owner_uid is null then return false; end if;
 if exists(select 1 from nargis_private.owner_invitation i where i.claimed_by=owner_uid) then
  return exists(select 1 from nargis_private.protected_business_control_allowlist a where a.business_id=p_business);
 end if;
 return true;
end
$function$;
revoke all on function nargis_private.can_manage_business_v1(uuid) from public,anon,authenticated;

create or replace function nargis_private.admin_businesses_control_v1(p_query text,p_offset integer)
returns table(business_id uuid,name text,owner_id uuid,owner_email text,status text,paused boolean,
 admin_paused boolean,admin_paused_until timestamptz,admin_pause_reason text,deleted_at timestamptz,
 deleted_reason text,review_revision bigint,merchant_deleted_at timestamptz)
language plpgsql stable security definer set search_path to ''
as $function$
declare is_super boolean;
begin
 perform nargis_private.require_active_session();
 if auth.uid() is null then raise exception 'admin access required' using errcode='42501'; end if;
 is_super:=nargis_private.v5_is_super_admin();
 if not is_super and not exists(select 1 from public.admin_members m where m.user_id=auth.uid()) then
  raise exception 'admin access required' using errcode='42501';
 end if;
 if p_offset is null or p_offset not between 0 and 240000 or char_length(coalesce(p_query,''))>254 then
  raise exception 'invalid query' using errcode='22023';
 end if;
 return query select b.id,b.name,b.owner_id,u.email::text,b.status,b.paused,b.admin_paused,b.admin_paused_until,
  b.admin_pause_reason,b.admin_deleted_at,b.admin_deleted_reason,b.review_revision,b.deleted_at
 from public.businesses b join auth.users u on u.id=b.owner_id
 where (is_super or not exists(select 1 from nargis_private.owner_invitation i where i.claimed_by=b.owner_id)
   or exists(select 1 from nargis_private.protected_business_control_allowlist a where a.business_id=b.id))
  and (coalesce(trim(p_query),'')='' or b.id::text=trim(p_query) or position(lower(trim(p_query)) in lower(b.name))>0
   or position(lower(trim(p_query)) in lower(coalesce(u.email,'')))>0)
 order by b.created_at desc,b.id desc limit 25 offset p_offset;
end
$function$;
