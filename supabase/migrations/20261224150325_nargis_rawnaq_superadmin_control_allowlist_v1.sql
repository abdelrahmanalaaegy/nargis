-- Permit the verified super-admin to control the canonical published Rawnaq record only.
-- Protected-owner restrictions remain in force for every other activity.
create table if not exists nargis_private.protected_business_control_allowlist (
  business_id uuid primary key references public.businesses(id) on delete cascade,
  rationale text not null check (char_length(btrim(rationale)) between 10 and 500),
  created_at timestamptz not null default now()
);
revoke all on table nargis_private.protected_business_control_allowlist from public, anon, authenticated;
insert into nargis_private.protected_business_control_allowlist (business_id, rationale)
values ('690b7849-de04-476a-b608-a85b610df24e', 'Explicitly authorized staging repair: allow verified super-admin control of the canonical published Rawnaq activity.')
on conflict (business_id) do update set rationale=excluded.rationale;

create or replace function nargis_private.set_business_control_v1(
  p_business uuid, p_action text, p_reason text, p_until timestamptz, p_revision bigint
) returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
declare
  b public.businesses%rowtype;
  owner_uid uuid;
  next_status text;
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null or not nargis_private.v5_is_super_admin() then
    raise exception 'super admin required' using errcode='42501';
  end if;
  if p_business is null or p_action is null or p_action not in ('pause','resume','delete','restore')
    or p_reason is null or char_length(btrim(p_reason)) not between 5 and 500
    or p_revision is null or p_revision<1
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
  if b.admin_deleted_at is not null and p_action in ('pause','resume') then
    raise exception 'business deleted' using errcode='42501';
  end if;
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
      admin_paused=coalesce(b.admin_deleted_previous_admin_paused,false),admin_paused_until=b.admin_deleted_previous_admin_paused_until,
      admin_deleted_at=null,admin_deleted_by=null,admin_deleted_reason=null,
      admin_deleted_previous_status=null,admin_deleted_previous_paused=null,admin_deleted_previous_admin_paused=null,
      admin_deleted_previous_admin_paused_until=null,review_reason=null where id=p_business;
  end if;
  insert into nargis_private.admin_control_audit(actor_id,target_type,target_id,action,reason,before_state,after_state)
  values(auth.uid(),'business',p_business,
    case p_action when 'pause' then 'business_pause' when 'resume' then 'business_resume'
      when 'delete' then 'business_soft_delete' else 'business_restore' end,
    btrim(p_reason),
    jsonb_build_object('status',b.status,'paused',b.paused,'admin_paused',b.admin_paused,
      'admin_paused_until',b.admin_paused_until,'deleted_at',b.admin_deleted_at),
    jsonb_build_object('status',case when p_action='delete' then 'suspended' when p_action='restore' then next_status else b.status end,
      'admin_paused',case when p_action='pause' then true when p_action='resume' then false when p_action='delete' then b.admin_paused else coalesce(b.admin_deleted_previous_admin_paused,false) end,
      'admin_paused_until',case when p_action='pause' then p_until when p_action='resume' then null else b.admin_paused_until end,
      'deleted_at',case when p_action='delete' then now() when p_action='restore' then null else b.admin_deleted_at end));
  return true;
end
$function$;
