-- Finalize protected-owner scope: super-admins manage ordinary activities; any admin member can manage the one allowlisted Rawnaq record.
create or replace function nargis_private.can_manage_business_v1(p_business uuid)
returns boolean language plpgsql stable security definer set search_path to ''
as $function$
declare owner_uid uuid; is_super boolean;
begin
 if auth.uid() is null or p_business is null then return false; end if;
 select b.owner_id into owner_uid from public.businesses b where b.id=p_business;
 if owner_uid is null then return false; end if;
 is_super:=nargis_private.v5_is_super_admin();
 if exists(select 1 from nargis_private.owner_invitation i where i.claimed_by=owner_uid) then
  return (is_super or exists(select 1 from public.admin_members m where m.user_id=auth.uid()))
   and exists(select 1 from nargis_private.protected_business_control_allowlist a where a.business_id=p_business);
 end if;
 return is_super;
end
$function$;
revoke all on function nargis_private.can_manage_business_v1(uuid) from public,anon,authenticated;

create or replace function nargis_private.admin_businesses_control_v1(p_query text,p_offset integer)
returns table(business_id uuid,name text,owner_id uuid,owner_email text,status text,paused boolean,
 admin_paused boolean,admin_paused_until timestamptz,admin_pause_reason text,deleted_at timestamptz,
 deleted_reason text,review_revision bigint,merchant_deleted_at timestamptz)
language plpgsql stable security definer set search_path to ''
as $function$
declare is_super boolean; is_admin boolean;
begin
 perform nargis_private.require_active_session();
 if auth.uid() is null then raise exception 'admin access required' using errcode='42501'; end if;
 is_super:=nargis_private.v5_is_super_admin();
 is_admin:=exists(select 1 from public.admin_members m where m.user_id=auth.uid());
 if not is_super and not is_admin then raise exception 'admin access required' using errcode='42501'; end if;
 if p_offset is null or p_offset not between 0 and 240000 or char_length(coalesce(p_query,''))>254 then
  raise exception 'invalid query' using errcode='22023';
 end if;
 return query select b.id,b.name,b.owner_id,case when is_super then u.email::text else null::text end,
  b.status,b.paused,b.admin_paused,b.admin_paused_until,b.admin_pause_reason,b.admin_deleted_at,
  b.admin_deleted_reason,b.review_revision,b.deleted_at
 from public.businesses b join auth.users u on u.id=b.owner_id
 where (exists(select 1 from nargis_private.protected_business_control_allowlist a where a.business_id=b.id)
   or (is_super and not exists(select 1 from nargis_private.owner_invitation i where i.claimed_by=b.owner_id)))
  and (coalesce(trim(p_query),'')='' or b.id::text=trim(p_query)
   or position(lower(trim(p_query)) in lower(b.name))>0
   or (is_super and position(lower(trim(p_query)) in lower(coalesce(u.email,'')))>0))
 order by b.created_at desc,b.id desc limit 25 offset p_offset;
end
$function$;
