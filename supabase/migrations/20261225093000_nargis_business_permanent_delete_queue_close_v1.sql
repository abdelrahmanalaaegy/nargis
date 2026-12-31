-- Retire pending taxonomy review work when its business is permanently deleted.
-- Keep moderation reports as audit evidence while detaching every business-owned target.
alter table public.reports drop constraint if exists reports_check;
alter table public.reports
  add constraint reports_check check (
    num_nonnulls(business_id,post_id,offer_id,catalog_id)=1
    or (num_nonnulls(business_id,post_id,offer_id,catalog_id)=0 and status in ('resolved','dismissed'))
  );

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
  v_previous_ads_action text := current_setting('nargis.ads_lifecycle_action',true);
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

  v_actor_role := case when v_is_admin and (v_business.owner_id <> v_actor or p_reason is not null) then 'admin' else 'merchant' end;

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
         placements = ARRAY['A01']::text[],
         creative_b64 = null,
         creative_type = null,
         transfer_number = null,
         proof_type = null,
         proof_b64 = null,
         rejection_reason = case when status = 'rejected' then 'تم حذف النشاط نهائيًا' else null end,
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
         placements = ARRAY['A01']::text[],
         topics = '{}',
         keywords = '{}',
         areas = ARRAY['all']::text[],
         enabled = false,
         paused_at = null,
         paused_by = null,
         pause_reason = null,
         lifecycle_status = 'cancelled',
         cancelled_at = coalesce(cancelled_at, now()),
         cancelled_by = coalesce(cancelled_by, v_actor),
         cancellation_reason = 'تم حذف النشاط نهائيًا'
   where business_id = p_business_id;

  perform set_config('nargis.ads_lifecycle_action',coalesce(v_previous_ads_action,''),true);

  -- Preserve moderation evidence, but detach deleted business/product/offer targets.
  update public.reports r
     set business_id = null,
         offer_id = null,
         catalog_id = null,
         status = 'resolved',
         review_reason = case when r.status = 'resolved' then r.review_reason else null end,
         review_revision = r.review_revision + 1
   where r.business_id = p_business_id
      or r.offer_id in (select o.id from public.offers o where o.business_id = p_business_id)
      or r.catalog_id in (select c.id from public.catalog_items c where c.business_id = p_business_id);

  -- Preserve taxonomy audit history, but remove the business link.
  update nargis_private.business_taxonomy_review_queue
     set business_id = null,
         rationale = 'تم حذف النشاط نهائيًا',
         state = 'deferred',
         reviewed_at = now(),
         reviewed_by = null,
         updated_at = now()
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

  -- Remove stale notices whose target rows are about to be deleted.
  -- Keep report notices: the report itself is retained as moderation evidence.
  delete from public.account_notices n
   where (n.entity_type = 'businesses' and n.entity_id = p_business_id)
      or (n.entity_type = 'offers' and n.entity_id in (
            select o.id from public.offers o where o.business_id = p_business_id
         ))
      or (n.entity_type = 'catalog_items' and n.entity_id in (
            select c.id from public.catalog_items c where c.business_id = p_business_id
         ))
      or (n.entity_type = 'request_replies' and n.entity_id in (
            select rr.id from public.request_replies rr where rr.business_id = p_business_id
         ))
      or (n.entity_type = 'entity_photos' and n.entity_id in (
            select ep.id from public.entity_photos ep where ep.business_id = p_business_id
         ));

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

  insert into nargis_private.admin_control_audit
    (actor_id, target_type, target_id, action, reason, before_state, after_state)
  values
    (v_actor, 'business', p_business_id, 'business_hard_delete',
     case when v_actor_role = 'admin' then 'حذف نهائي للنشاط' else 'حذف نهائي بطلب صاحب النشاط' end,
     jsonb_build_object('status',v_business.status,'paused',v_business.paused,
                        'admin_deleted_at',v_business.admin_deleted_at),
     jsonb_build_object('deleted',true,'actor_role',v_actor_role));

  return jsonb_build_object('state','deleted','actor_role',v_actor_role);
exception
  when foreign_key_violation then
    -- Any unclassified restrictive dependency aborts the entire operation.
    return jsonb_build_object('state','blocked_dependency');
end;
$function$;
