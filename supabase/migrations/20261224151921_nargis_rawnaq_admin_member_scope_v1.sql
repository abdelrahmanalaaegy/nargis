-- Permit ordinary admin members to manage only the explicitly allowlisted Rawnaq activity.
-- Verified super-admin behavior remains unchanged for all other businesses.
create or replace function nargis_private.can_manage_business_v1(p_business uuid)
returns boolean language plpgsql stable security definer set search_path to ''
as $function$
begin
 if auth.uid() is null then return false; end if;
 if nargis_private.v5_is_super_admin() then return true; end if;
 return exists(select 1 from public.admin_members m where m.user_id=auth.uid())
  and exists(select 1 from nargis_private.protected_business_control_allowlist a where a.business_id=p_business);
end
$function$;
revoke all on function nargis_private.can_manage_business_v1(uuid) from public,anon,authenticated;

create or replace function nargis_private.set_business_control_v1(p_business uuid,p_action text,p_reason text,p_until timestamptz,p_revision bigint)
returns boolean language plpgsql security definer set search_path to ''
as $function$
declare b public.businesses%rowtype; owner_uid uuid; next_status text;
begin
 perform nargis_private.require_active_session();
 if p_business is null or not nargis_private.can_manage_business_v1(p_business) then
  raise exception 'business admin access required' using errcode='42501';
 end if;
 if p_action is null or p_action not in ('pause','resume','delete','restore') or p_reason is null
  or char_length(btrim(p_reason)) not between 5 and 500 or p_revision is null or p_revision<1
  or (p_action='pause' and p_until is not null and p_until<=now()) then
  raise exception 'invalid decision' using errcode='22023';
 end if;
 select * into b from public.businesses where id=p_business for update;
 if not found or b.review_revision<>p_revision then return false; end if;
 select owner_id into owner_uid from public.businesses where id=p_business;
 if exists(select 1 from nargis_private.owner_invitation i where i.claimed_by=owner_uid)
  and not exists(select 1 from nargis_private.protected_business_control_allowlist a where a.business_id=p_business) then
  raise exception 'protected owner activity' using errcode='42501';
 end if;
 if b.admin_deleted_at is not null and p_action in ('pause','resume') then raise exception 'business deleted' using errcode='42501'; end if;
 if p_action='pause' then
  if b.admin_paused and b.admin_paused_until is not distinct from p_until then return false; end if;
  update public.businesses set admin_paused=true,admin_paused_until=p_until,admin_pause_reason=btrim(p_reason) where id=p_business;
 elsif p_action='resume' then
  if not b.admin_paused then return false; end if;
  update public.businesses set admin_paused=false,admin_paused_until=null,admin_pause_reason=null where id=p_business;
 elsif p_action='delete' then
  if b.admin_deleted_at is not null then return false; end if;
  update public.businesses set admin_deleted_at=now(),admin_deleted_by=auth.uid(),admin_deleted_reason=btrim(p_reason),
   admin_deleted_previous_status=b.status,admin_deleted_previous_paused=b.paused,
   admin_deleted_previous_admin_paused=b.admin_paused,admin_deleted_previous_admin_paused_until=b.admin_paused_until,
   status='suspended',paused=true,review_reason=btrim(p_reason) where id=p_business;
 elsif p_action='restore' then
  if b.admin_deleted_at is null then return false; end if;
  next_status:=coalesce(b.admin_deleted_previous_status,'pending');
  update public.businesses set status=next_status,paused=coalesce(b.admin_deleted_previous_paused,false),
   admin_paused=coalesce(b.admin_deleted_previous_admin_paused,false),
   admin_paused_until=b.admin_deleted_previous_admin_paused_until,admin_deleted_at=null,admin_deleted_by=null,
   admin_deleted_reason=null,admin_deleted_previous_status=null,admin_deleted_previous_paused=null,
   admin_deleted_previous_admin_paused=null,admin_deleted_previous_admin_paused_until=null,review_reason=null where id=p_business;
 end if;
 insert into nargis_private.admin_control_audit(actor_id,target_type,target_id,action,reason,before_state,after_state)
 values(auth.uid(),'business',p_business,
  case p_action when 'pause' then 'business_pause' when 'resume' then 'business_resume' when 'delete' then 'business_soft_delete' else 'business_restore' end,
  btrim(p_reason),jsonb_build_object('status',b.status,'paused',b.paused,'admin_paused',b.admin_paused,'admin_paused_until',b.admin_paused_until,'deleted_at',b.admin_deleted_at),
  jsonb_build_object('status',case when p_action='delete' then 'suspended' when p_action='restore' then next_status else b.status end,
   'admin_paused',case when p_action='pause' then true when p_action='resume' then false when p_action='delete' then b.admin_paused else coalesce(b.admin_deleted_previous_admin_paused,false) end,
   'admin_paused_until',case when p_action='pause' then p_until when p_action='resume' then null else b.admin_paused_until end,
   'deleted_at',case when p_action='delete' then now() when p_action='restore' then null else b.admin_deleted_at end));
 return true;
end
$function$;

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
 where (is_super or exists(select 1 from nargis_private.protected_business_control_allowlist a where a.business_id=b.id))
  and (coalesce(trim(p_query),'')='' or b.id::text=trim(p_query) or position(lower(trim(p_query)) in lower(b.name))>0
   or position(lower(trim(p_query)) in lower(coalesce(u.email,'')))>0)
 order by b.created_at desc,b.id desc limit 25 offset p_offset;
end
$function$;

create or replace function nargis_private.admin_business_detail_v1(p_business uuid)
returns jsonb language plpgsql stable security definer set search_path to ''
as $function$
declare b public.businesses%rowtype;
begin
 perform nargis_private.require_active_session();
 if p_business is null or not nargis_private.can_manage_business_v1(p_business) then raise exception 'business admin access required' using errcode='42501'; end if;
 select * into b from public.businesses where id=p_business;
 if not found then raise exception 'business not found' using errcode='P0002'; end if;
 return jsonb_build_object('business_id',b.id,'name',b.name,'description',b.description,'area_id',b.area_id,
  'public_phone',b.public_phone,'contact_consent',b.contact_consent,'public_location',b.public_location,
  'hours_text',b.hours_text,'service_mode',b.service_mode,'social_links',b.social_links,
  'status',b.status,'paused',b.paused,'admin_paused',b.admin_paused,'deleted_at',b.deleted_at,
  'admin_deleted_at',b.admin_deleted_at,'category_id',b.category_id,'subcategory_id',b.subcategory_id,'review_revision',b.review_revision);
end
$function$;

create or replace function nargis_private.admin_business_update_v1(p_business uuid,p_payload jsonb,p_reason text,p_expected_revision bigint)
returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare b public.businesses%rowtype; v_before jsonb; v_name text; v_description text; v_phone text; v_location text; v_hours text; v_service text; v_social jsonb;
begin
 perform nargis_private.require_active_session();
 if p_business is null or not nargis_private.can_manage_business_v1(p_business) then raise exception 'business admin access required' using errcode='42501'; end if;
 if p_payload is null or jsonb_typeof(p_payload)<>'object' or p_reason is null or char_length(btrim(p_reason)) not between 5 and 500
  or p_expected_revision is null or p_expected_revision<1 then raise exception 'invalid business update' using errcode='22023'; end if;
 if exists(select 1 from jsonb_object_keys(p_payload) as keys(key_name)
  where key_name not in ('name','description','public_phone','public_location','hours_text','service_mode','social_links')) then
  raise exception 'unsupported business fields' using errcode='22023';
 end if;
 select * into b from public.businesses where id=p_business for update;
 if not found then raise exception 'business not found' using errcode='P0002'; end if;
 if b.review_revision<>p_expected_revision then raise exception 'business changed; refresh before saving' using errcode='40001'; end if;
 if b.deleted_at is not null or b.admin_deleted_at is not null then raise exception 'archived business cannot be edited' using errcode='42501'; end if;
 v_before:=jsonb_build_object('name',b.name,'description',b.description,'public_phone',b.public_phone,
  'public_location',b.public_location,'hours_text',b.hours_text,'service_mode',b.service_mode,'social_links',b.social_links);
 v_name:=btrim(coalesce(p_payload->>'name',b.name)); v_description:=btrim(coalesce(p_payload->>'description',b.description));
 v_phone:=btrim(coalesce(p_payload->>'public_phone',b.public_phone)); v_location:=nullif(btrim(coalesce(p_payload->>'public_location',b.public_location)),'');
 v_hours:=nullif(btrim(coalesce(p_payload->>'hours_text',b.hours_text)),''); v_service:=coalesce(p_payload->>'service_mode',b.service_mode);
 v_social:=coalesce(p_payload->'social_links',b.social_links);
 if char_length(v_name) not between 2 and 80 or char_length(v_description) not between 5 and 500
  or v_phone !~ '^01[0125][0-9]{8}$' or (v_location is not null and char_length(v_location)>120)
  or (v_hours is not null and char_length(v_hours)>120) or v_service not in ('contact','visit','delivery','home_visit','appointment')
  or jsonb_typeof(v_social)<>'object' then raise exception 'invalid business fields' using errcode='22023'; end if;
 update public.businesses set name=v_name,description=v_description,public_phone=v_phone,public_location=v_location,
  hours_text=v_hours,service_mode=v_service,social_links=v_social where id=p_business;
 select * into b from public.businesses where id=p_business;
 insert into nargis_private.admin_control_audit(actor_id,target_type,target_id,action,reason,before_state,after_state)
 values(auth.uid(),'business',p_business,'business_admin_edit',btrim(p_reason),v_before,
  jsonb_build_object('name',b.name,'description',b.description,'public_phone',b.public_phone,'public_location',b.public_location,
   'hours_text',b.hours_text,'service_mode',b.service_mode,'social_links',b.social_links));
 return jsonb_build_object('state','saved','business_id',b.id,'review_revision',b.review_revision,'status',b.status,'name',b.name);
end
$function$;
