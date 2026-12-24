-- Secure super-admin activity detail/edit endpoints.
-- Status, owner, category, specialty, moderation flags, photos and catalog relations are intentionally immutable here.
create or replace function nargis_private.admin_business_detail_v1(p_business uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare b public.businesses%rowtype;
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null or not nargis_private.v5_is_super_admin() then
    raise exception 'super admin required' using errcode='42501';
  end if;
  if p_business is null then raise exception 'business id required' using errcode='22023'; end if;
  select * into b from public.businesses where id=p_business;
  if not found then raise exception 'business not found' using errcode='P0002'; end if;
  return jsonb_build_object(
    'business_id',b.id,'name',b.name,'description',b.description,'area_id',b.area_id,
    'public_phone',b.public_phone,'contact_consent',b.contact_consent,
    'public_location',b.public_location,'hours_text',b.hours_text,
    'service_mode',b.service_mode,'social_links',b.social_links,
    'status',b.status,'paused',b.paused,'admin_paused',b.admin_paused,
    'deleted_at',b.deleted_at,'admin_deleted_at',b.admin_deleted_at,
    'category_id',b.category_id,'subcategory_id',b.subcategory_id,
    'review_revision',b.review_revision
  );
end
$function$;

create or replace function nargis_private.admin_business_update_v1(
  p_business uuid, p_payload jsonb, p_reason text, p_expected_revision bigint
) returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  b public.businesses%rowtype;
  v_name text;
  v_description text;
  v_phone text;
  v_location text;
  v_hours text;
  v_service text;
  v_social jsonb;
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null or not nargis_private.v5_is_super_admin() then
    raise exception 'super admin required' using errcode='42501';
  end if;
  if p_business is null or p_payload is null or jsonb_typeof(p_payload)<>'object'
    or p_reason is null or char_length(btrim(p_reason)) not between 5 and 500
    or p_expected_revision is null or p_expected_revision<1 then
    raise exception 'invalid business update' using errcode='22023';
  end if;
  if exists (
    select 1 from jsonb_object_keys(p_payload) k
    where k not in ('name','description','public_phone','public_location','hours_text','service_mode','social_links')
  ) then
    raise exception 'unsupported business fields' using errcode='22023';
  end if;
  select * into b from public.businesses where id=p_business for update;
  if not found then raise exception 'business not found' using errcode='P0002'; end if;
  if b.review_revision<>p_expected_revision then
    raise exception 'business changed; refresh before saving' using errcode='40001';
  end if;
  if b.deleted_at is not null or b.admin_deleted_at is not null then
    raise exception 'archived business cannot be edited' using errcode='42501';
  end if;

  v_name:=btrim(coalesce(p_payload->>'name',b.name));
  v_description:=btrim(coalesce(p_payload->>'description',b.description));
  v_phone:=btrim(coalesce(p_payload->>'public_phone',b.public_phone));
  v_location:=nullif(btrim(coalesce(p_payload->>'public_location',b.public_location)), '');
  v_hours:=nullif(btrim(coalesce(p_payload->>'hours_text',b.hours_text)), '');
  v_service:=coalesce(p_payload->>'service_mode',b.service_mode);
  v_social:=coalesce(p_payload->'social_links',b.social_links);

  if char_length(v_name) not between 2 and 80
    or char_length(v_description) not between 5 and 500
    or v_phone !~ '^01[0125][0-9]{8}$'
    or (v_location is not null and char_length(v_location)>120)
    or (v_hours is not null and char_length(v_hours)>120)
    or v_service not in ('contact','visit','delivery','home_visit','appointment')
    or jsonb_typeof(v_social)<>'object' then
    raise exception 'invalid business fields' using errcode='22023';
  end if;

  update public.businesses set
    name=v_name,description=v_description,public_phone=v_phone,
    public_location=v_location,hours_text=v_hours,service_mode=v_service,
    social_links=v_social
  where id=p_business;

  select * into b from public.businesses where id=p_business;
  insert into nargis_private.admin_control_audit(
    actor_id,target_type,target_id,action,reason,before_state,after_state
  ) values (
    auth.uid(),'business',p_business,'business_admin_edit',btrim(p_reason),
    jsonb_build_object('name', (select name from public.businesses where id=p_business),
      'description',(select description from public.businesses where id=p_business),
      'public_phone',(select public_phone from public.businesses where id=p_business)),
    jsonb_build_object('name',b.name,'description',b.description,'public_phone',b.public_phone,
      'public_location',b.public_location,'hours_text',b.hours_text,'service_mode',b.service_mode)
  );
  return jsonb_build_object('state','saved','business_id',b.id,'review_revision',b.review_revision,
    'status',b.status,'name',b.name);
end
$function$;

create or replace function public.admin_business_detail_v1(p_business uuid)
returns jsonb
language sql
stable
set search_path to ''
as $function$
  select nargis_private.admin_business_detail_v1(p_business)
$function$;

create or replace function public.admin_business_update_v1(
  p_business uuid, p_payload jsonb, p_reason text, p_expected_revision bigint
) returns jsonb
language sql
set search_path to ''
as $function$
  select nargis_private.admin_business_update_v1(p_business,p_payload,p_reason,p_expected_revision)
$function$;

revoke all on function nargis_private.admin_business_detail_v1(uuid) from public,anon,authenticated;
revoke all on function nargis_private.admin_business_update_v1(uuid,jsonb,text,bigint) from public,anon,authenticated;
revoke all on function public.admin_business_detail_v1(uuid) from public,anon,authenticated;
revoke all on function public.admin_business_update_v1(uuid,jsonb,text,bigint) from public,anon,authenticated;
grant execute on function public.admin_business_detail_v1(uuid) to authenticated;
grant execute on function public.admin_business_update_v1(uuid,jsonb,text,bigint) to authenticated;
