-- Permanent business deletion with strict ownership, financial retention, and audit controls.
-- This migration intentionally keeps paid campaign/booking ledgers while detaching them
-- from the deleted business and removing creative/payment-identifying payloads.

create table if not exists nargis_private.business_deletion_audit (
  id bigint generated always as identity primary key,
  business_id uuid not null,
  actor_id uuid not null references auth.users(id) on delete restrict,
  actor_role text not null check (actor_role in ('merchant','admin')),
  reason text,
  deleted_at timestamptz not null default now(),
  constraint business_deletion_audit_reason_check
    check (reason is null or char_length(btrim(reason)) between 5 and 500)
);

alter table nargis_private.business_deletion_audit enable row level security;
revoke all on table nargis_private.business_deletion_audit from public, anon, authenticated;

-- Preserve the ad payment/booking ledger without retaining the deleted business identity.
alter table public.ad_campaigns_v1
  drop constraint if exists ad_campaigns_v1_business_id_fkey;
alter table public.ad_campaigns_v1
  add constraint ad_campaigns_v1_business_id_fkey
  foreign key (business_id) references public.businesses(id) on delete set null;

alter table public.ad_merchant_requests_v2
  alter column business_id drop not null,
  alter column creative_b64 drop not null,
  alter column creative_type drop not null,
  alter column transfer_number drop not null,
  alter column proof_type drop not null,
  alter column proof_b64 drop not null;
alter table public.ad_merchant_requests_v2
  drop constraint if exists ad_merchant_requests_v2_business_id_fkey;
alter table public.ad_merchant_requests_v2
  add constraint ad_merchant_requests_v2_business_id_fkey
  foreign key (business_id) references public.businesses(id) on delete set null;

-- Taxonomy review history remains available to administrators, but no longer points
-- at the deleted business. The queue row is retained with an opaque, null business link.
alter table nargis_private.business_taxonomy_review_queue
  alter column business_id drop not null;
alter table nargis_private.business_taxonomy_admin_change_audit
  alter column business_id drop not null;
alter table nargis_private.business_taxonomy_review_audit
  alter column business_id drop not null;

-- Catalog audit rows are intentionally retained, but their deleted item/business
-- identifiers and free-text content are removed.
alter table nargis_private.catalog_item_admin_archive_audit
  alter column catalog_item_id drop not null,
  alter column business_id drop not null;
alter table nargis_private.catalog_item_auto_review_audit
  alter column catalog_item_id drop not null,
  alter column business_id drop not null;

alter table nargis_private.business_taxonomy_admin_change_audit
  drop constraint if exists business_taxonomy_admin_change_audit_business_id_fkey;
alter table nargis_private.business_taxonomy_admin_change_audit
  add constraint business_taxonomy_admin_change_audit_business_id_fkey
  foreign key (business_id) references public.businesses(id) on delete set null;

alter table nargis_private.business_taxonomy_review_audit
  drop constraint if exists business_taxonomy_review_audit_business_id_fkey;
alter table nargis_private.business_taxonomy_review_audit
  add constraint business_taxonomy_review_audit_business_id_fkey
  foreign key (business_id) references public.businesses(id) on delete set null;

create or replace function nargis_private.delete_business_permanently_v1(
  p_business_id uuid,
  p_confirmation_name text,
  p_reason text default null,
  p_expected_revision bigint default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := (select auth.uid());
  v_session uuid := nullif((select auth.jwt())->>'session_id','')::uuid;
  v_business public.businesses%rowtype;
  v_is_admin boolean := false;
  v_actor_role text;
begin
  if v_actor is null then
    raise exception 'active user session required' using errcode = '42501';
  end if;

  perform nargis_private.require_active_session();

  if not nargis_private.is_account_access_allowed(v_actor, v_session) then
    raise exception 'active user session required' using errcode = '42501';
  end if;

  select *
    into v_business
    from public.businesses
   where id = p_business_id
   for update;

  if not found then
    return jsonb_build_object('state','not_found');
  end if;

  v_is_admin := nargis_private.v5_is_super_admin();
  if v_business.owner_id <> v_actor and not v_is_admin then
    return jsonb_build_object('state','unauthorized');
  end if;

  v_actor_role := case when v_is_admin then 'admin' else 'merchant' end;

  if p_confirmation_name is null or btrim(p_confirmation_name) is distinct from v_business.name then
    return jsonb_build_object('state','name_mismatch');
  end if;

  if p_expected_revision is not null and p_expected_revision <> v_business.review_revision then
    return jsonb_build_object('state','stale');
  end if;

  if exists (
    select 1 from nargis_private.owner_invitation i
     where i.claimed_by = v_business.owner_id
  ) and not exists (
    select 1 from nargis_private.protected_business_control_allowlist a
     where a.business_id = p_business_id
  ) then
    return jsonb_build_object('state','protected_owner');
  end if;

  -- A trial award is a retained entitlement record. Do not orphan or erase it.
  if exists (
    select 1 from nargis_growth_private.trial_awards_v2 a
     where a.business_id = p_business_id
  ) then
    return jsonb_build_object('state','blocked_trial_award');
  end if;

  -- Pending ad requests or unconfirmed payments must be resolved first.
  if exists (
    select 1 from public.ad_merchant_requests_v2 r
     where r.business_id = p_business_id and r.status = 'pending'
  ) then
    return jsonb_build_object('state','blocked_pending_ads');
  end if;

  if exists (
    select 1 from public.ad_campaigns_v1 c
     where c.business_id = p_business_id and c.payment_status = 'pending'
  ) then
    return jsonb_build_object('state','blocked_pending_payment');
  end if;

  if exists (
    select 1 from public.ad_requests_v1 r
     where r.business_id = p_business_id and r.status = 'linked'
  ) then
    return jsonb_build_object('state','blocked_linked_ad_request');
  end if;

  if exists (
    select 1
      from public.ad_bookings_v1 b
      join public.ad_campaigns_v1 c on c.id = b.campaign_id
     where c.business_id = p_business_id and b.status = 'reserved'
  ) then
    return jsonb_build_object('state','blocked_pending_booking');
  end if;

  if v_actor_role = 'admin'
     and (p_reason is null or char_length(btrim(p_reason)) not between 5 and 500) then
    return jsonb_build_object('state','reason_required');
  end if;

  -- Remove only the creatives and event-level session receipts belonging to
  -- this business's campaigns. Keep financial bookings and aggregate statistics.
  delete from public.ad_creatives_v1
   where campaign_id in (
     select id from public.ad_campaigns_v1 where business_id = p_business_id
   );

  delete from nargis_ads_private.event_receipts_v1
   where campaign_id in (
     select id from public.ad_campaigns_v1 where business_id = p_business_id
   );

  -- Keep only the approved advertising payment ledger. Remove its creative and
  -- payment-identifying payload, then sever its business relationship.
  update public.ad_merchant_requests_v2
     set business_id = null,
         title = 'سجل إعلان لنشاط محذوف',
         creative_b64 = null,
         creative_type = null,
         transfer_number = null,
         proof_type = null,
         proof_b64 = null,
         rejection_reason = null,
         cancellation_reason = null
   where business_id = p_business_id;

  -- Retain financial campaign, booking, and aggregate statistics, but make the
  -- campaign inert and remove its creative/event-level session identifiers.
  perform set_config('nargis.ads_lifecycle_action','admin_cancel',true);

  update public.ad_campaigns_v1
     set business_id = null,
         title = 'حملة لنشاط محذوف',
         target_kind = 'external',
         target_value = 'https://deleted.invalid/',
         enabled = false,
         lifecycle_status = 'cancelled',
         cancelled_at = coalesce(cancelled_at, now()),
         cancelled_by = coalesce(cancelled_by, v_actor),
         cancellation_reason = 'تم حذف النشاط نهائيًا'
   where business_id = p_business_id;

  -- Preserve taxonomy audit history, but remove the business link.
  update nargis_private.business_taxonomy_review_queue
     set business_id = null,
         rationale = 'تم حذف النشاط نهائيًا'
   where business_id = p_business_id;
  update nargis_private.business_taxonomy_admin_change_audit
     set business_id = null,
         reason = 'تم حذف النشاط نهائيًا'
   where business_id = p_business_id;
  update nargis_private.business_taxonomy_review_audit
     set business_id = null,
         reason = 'تم حذف النشاط نهائيًا'
   where business_id = p_business_id;

  update nargis_private.catalog_item_admin_archive_audit
     set catalog_item_id = null,
         business_id = null,
         reason = 'تم حذف النشاط نهائيًا'
   where business_id = p_business_id;
  update nargis_private.catalog_item_auto_review_audit
     set catalog_item_id = null,
         business_id = null,
         reason = null
   where business_id = p_business_id;

  -- Existing admin decisions remain auditable, but free-text reasons can
  -- contain business-specific details and are replaced with a neutral marker.
  update nargis_private.admin_control_audit
     set reason = 'تم حذف النشاط نهائيًا'
   where target_type = 'business' and target_id = p_business_id;

  insert into nargis_private.business_deletion_audit
    (business_id, actor_id, actor_role, reason)
  values
    (p_business_id, v_actor, v_actor_role, case when v_actor_role = 'admin' then btrim(p_reason) else null end);

  delete from public.businesses where id = p_business_id;

  if v_actor_role = 'admin' then
    insert into nargis_private.admin_control_audit
      (actor_id, target_type, target_id, action, reason, before_state, after_state)
    values
      (v_actor, 'business', p_business_id, 'business_hard_delete', 'حذف نهائي للنشاط',
       jsonb_build_object('status',v_business.status,'paused',v_business.paused,
                          'admin_deleted_at',v_business.admin_deleted_at),
       jsonb_build_object('deleted',true));
  end if;

  return jsonb_build_object('state','deleted','actor_role',v_actor_role);
exception
  when foreign_key_violation then
    -- Any unclassified restrictive dependency aborts the entire operation.
    return jsonb_build_object('state','blocked_dependency');
end;
$function$;

revoke all on function nargis_private.delete_business_permanently_v1(uuid,text,text,bigint)
  from public, anon, authenticated;
grant execute on function nargis_private.delete_business_permanently_v1(uuid,text,text,bigint)
  to authenticated;

create or replace function public.delete_business_permanently_v1(
  p_business_id uuid,
  p_confirmation_name text,
  p_reason text default null,
  p_expected_revision bigint default null
)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select nargis_private.delete_business_permanently_v1(
    p_business_id, p_confirmation_name, p_reason, p_expected_revision
  );
$function$;

revoke all on function public.delete_business_permanently_v1(uuid,text,text,bigint)
  from public, anon, authenticated;
grant execute on function public.delete_business_permanently_v1(uuid,text,text,bigint)
  to authenticated;
