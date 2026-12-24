begin;

-- Explicit lifecycle for merchant-sponsored requests and campaigns.
alter table public.ad_merchant_requests_v2
  drop constraint if exists ad_merchant_requests_v2_status_check;
alter table public.ad_merchant_requests_v2
  add constraint ad_merchant_requests_v2_status_check
  check (status in ('pending','approved','rejected','expired','cancelled'));

alter table public.ad_merchant_requests_v2
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancelled_by uuid references auth.users(id) on delete restrict,
  add column if not exists cancellation_reason text;

alter table public.ad_campaigns_v1
  add column if not exists lifecycle_status text not null default 'active',
  add column if not exists paused_at timestamptz,
  add column if not exists paused_by uuid references auth.users(id) on delete restrict,
  add column if not exists pause_reason text,
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancelled_by uuid references auth.users(id) on delete restrict,
  add column if not exists cancellation_reason text;

alter table public.ad_campaigns_v1
  drop constraint if exists ad_campaigns_v1_lifecycle_status_check;
alter table public.ad_campaigns_v1
  add constraint ad_campaigns_v1_lifecycle_status_check
  check (lifecycle_status in ('active','paused','cancelled'));
alter table public.ad_merchant_requests_v2
  drop constraint if exists ad_merchant_requests_v2_cancellation_reason_check;
alter table public.ad_merchant_requests_v2
  add constraint ad_merchant_requests_v2_cancellation_reason_check
  check (cancellation_reason is null or char_length(cancellation_reason)<=500);

create table if not exists public.ad_lifecycle_audit_v2 (
  id bigint generated always as identity primary key,
  entity_type text not null check (entity_type in ('request','campaign')),
  entity_id uuid not null,
  action text not null check (action in ('owner_cancel_request','owner_cancel_campaign','admin_pause','admin_resume','admin_cancel')),
  actor_id uuid not null references auth.users(id) on delete restrict,
  reason text,
  previous_state text not null,
  new_state text not null,
  created_at timestamptz not null default now()
);
create index if not exists ad_lifecycle_audit_v2_entity_idx
  on public.ad_lifecycle_audit_v2(entity_type,entity_id,created_at desc);
alter table public.ad_lifecycle_audit_v2 enable row level security;
revoke all on public.ad_lifecycle_audit_v2 from public,anon,authenticated;

-- Prevent direct table writes from bypassing a paused or terminal campaign.
create or replace function nargis_ads_private.guard_campaign_lifecycle_v2()
returns trigger language plpgsql set search_path='' as $$
declare action text:=coalesce(current_setting('nargis.ads_lifecycle_action',true),'');
begin
  if old.lifecycle_status='cancelled' then
    if new.lifecycle_status<>'cancelled' or new.enabled then
      raise exception 'cancelled campaign is terminal';
    end if;
  end if;
  if old.lifecycle_status='paused' and new.lifecycle_status<>'paused' and action<>'admin_resume' then
    raise exception 'paused campaign requires lifecycle resume action';
  end if;
  if old.lifecycle_status='active' and new.lifecycle_status in ('paused','cancelled')
     and action not in ('admin_pause','admin_cancel','owner_cancel_campaign') then
    raise exception 'lifecycle action required';
  end if;
  if new.lifecycle_status in ('paused','cancelled') then new.enabled:=false; end if;
  if old.lifecycle_status='paused' and new.enabled and action<>'admin_resume' then
    raise exception 'paused campaign cannot be enabled directly';
  end if;
  if old.lifecycle_status='cancelled' and new.enabled then
    raise exception 'cancelled campaign is terminal';
  end if;
  return new;
end $$;
drop trigger if exists ad_campaign_lifecycle_guard_v2 on public.ad_campaigns_v1;
create trigger ad_campaign_lifecycle_guard_v2
before update on public.ad_campaigns_v1
for each row execute function nargis_ads_private.guard_campaign_lifecycle_v2();

-- Owners may withdraw a request only while it is awaiting review.
create or replace function nargis_ads_private.cancel_merchant_ad_request_v2(p_id uuid,p_reason text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); r public.ad_merchant_requests_v2%rowtype;
begin
  if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
  select * into r from public.ad_merchant_requests_v2 where id=p_id and requester_id=uid for update;
  if not found then raise exception 'request not found or not owned' using errcode='42501'; end if;
  if r.status<>'pending' then raise exception 'only pending requests can be cancelled'; end if;
  if p_reason is not null and char_length(btrim(p_reason))>500 then raise exception 'invalid cancellation reason'; end if;
  update public.ad_merchant_requests_v2
    set status='cancelled',cancelled_at=now(),cancelled_by=uid,cancellation_reason=nullif(btrim(coalesce(p_reason,'')),'')
    where id=p_id;
  insert into public.ad_lifecycle_audit_v2(entity_type,entity_id,action,actor_id,reason,previous_state,new_state)
    values('request',p_id,'owner_cancel_request',uid,nullif(btrim(coalesce(p_reason,'')),''),'pending','cancelled');
  return jsonb_build_object('id',p_id,'status','cancelled');
end $$;
create or replace function public.cancel_merchant_ad_request_v2(p_id uuid,p_reason text default null)
returns jsonb language sql security invoker set search_path='' as $$
  select nargis_ads_private.cancel_merchant_ad_request_v2(p_id,p_reason)
$$;
revoke all on function nargis_ads_private.cancel_merchant_ad_request_v2(uuid,text) from public,anon,authenticated;
grant execute on function nargis_ads_private.cancel_merchant_ad_request_v2(uuid,text) to authenticated;
revoke all on function public.cancel_merchant_ad_request_v2(uuid,text) from public,anon,authenticated;
grant execute on function public.cancel_merchant_ad_request_v2(uuid,text) to authenticated;

-- Owners may cancel their own approved campaign; payment and reporting rows remain intact.
create or replace function nargis_ads_private.cancel_merchant_ad_campaign_v2(p_campaign_id uuid,p_reason text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); c public.ad_campaigns_v1%rowtype;
begin
  if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
  if p_reason is not null and char_length(btrim(p_reason))>500 then raise exception 'invalid cancellation reason'; end if;
  select c0.* into c
  from public.ad_campaigns_v1 c0
  join public.businesses b on b.id=c0.business_id
  where c0.id=p_campaign_id and b.owner_id=uid
  for update of c0;
  if not found then raise exception 'campaign not found or not owned' using errcode='42501'; end if;
  if c.lifecycle_status='cancelled' then raise exception 'campaign already cancelled'; end if;
  if c.ends_at<=now() then raise exception 'campaign already ended'; end if;
  perform set_config('nargis.ads_lifecycle_action','owner_cancel_campaign',true);
  update public.ad_campaigns_v1
    set lifecycle_status='cancelled',enabled=false,cancelled_at=now(),cancelled_by=uid,
        cancellation_reason=nullif(btrim(coalesce(p_reason,'')),'')
    where id=p_campaign_id;
  insert into public.ad_lifecycle_audit_v2(entity_type,entity_id,action,actor_id,reason,previous_state,new_state)
    values('campaign',p_campaign_id,'owner_cancel_campaign',uid,nullif(btrim(coalesce(p_reason,'')),''),c.lifecycle_status,'cancelled');
  return jsonb_build_object('campaign_id',p_campaign_id,'status','cancelled');
end $$;
create or replace function public.cancel_merchant_ad_campaign_v2(p_campaign_id uuid,p_reason text default null)
returns jsonb language sql security invoker set search_path='' as $$
  select nargis_ads_private.cancel_merchant_ad_campaign_v2(p_campaign_id,p_reason)
$$;
revoke all on function nargis_ads_private.cancel_merchant_ad_campaign_v2(uuid,text) from public,anon,authenticated;
grant execute on function nargis_ads_private.cancel_merchant_ad_campaign_v2(uuid,text) to authenticated;
revoke all on function public.cancel_merchant_ad_campaign_v2(uuid,text) from public,anon,authenticated;
grant execute on function public.cancel_merchant_ad_campaign_v2(uuid,text) to authenticated;

-- Admin pause/resume/cancel is restricted to admin_members and records every transition.
create or replace function nargis_ads_private.admin_merchant_ad_campaign_action_v2(
  p_campaign_id uuid,p_action text,p_reason text default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); c public.ad_campaigns_v1%rowtype; next_state text;
begin
  if uid is null or not exists(select 1 from public.admin_members where user_id=uid) then
    raise exception 'admin required' using errcode='42501';
  end if;
  if p_action not in ('pause','resume','cancel') then raise exception 'invalid lifecycle action'; end if;
  if p_action in ('pause','cancel') and (p_reason is null or char_length(btrim(p_reason)) not between 2 and 500) then
    raise exception 'lifecycle reason required';
  end if;
  select * into c from public.ad_campaigns_v1 where id=p_campaign_id for update;
  if not found then raise exception 'campaign not found'; end if;
  if c.lifecycle_status='cancelled' then raise exception 'cancelled campaign is terminal'; end if;
  if p_action='pause' then
    if c.lifecycle_status<>'active' then raise exception 'campaign is not active'; end if;
    next_state:='paused';
    perform set_config('nargis.ads_lifecycle_action','admin_pause',true);
    update public.ad_campaigns_v1 set lifecycle_status='paused',enabled=false,paused_at=now(),paused_by=uid,pause_reason=btrim(p_reason) where id=p_campaign_id;
  elsif p_action='resume' then
    if c.lifecycle_status<>'paused' then raise exception 'campaign is not paused'; end if;
    if c.approval_status<>'approved' or c.payment_status<>'confirmed' or c.ends_at<=now() then
      raise exception 'campaign is not eligible to resume';
    end if;
    next_state:='active';
    perform set_config('nargis.ads_lifecycle_action','admin_resume',true);
    update public.ad_campaigns_v1 set lifecycle_status='active',enabled=true,paused_at=null,paused_by=null,pause_reason=null where id=p_campaign_id;
  else
    next_state:='cancelled';
    perform set_config('nargis.ads_lifecycle_action','admin_cancel',true);
    update public.ad_campaigns_v1 set lifecycle_status='cancelled',enabled=false,cancelled_at=now(),cancelled_by=uid,cancellation_reason=btrim(p_reason) where id=p_campaign_id;
  end if;
  insert into public.ad_lifecycle_audit_v2(entity_type,entity_id,action,actor_id,reason,previous_state,new_state)
    values('campaign',p_campaign_id,case p_action when 'pause' then 'admin_pause' when 'resume' then 'admin_resume' else 'admin_cancel' end,
      uid,nullif(btrim(coalesce(p_reason,'')),''),c.lifecycle_status,next_state);
  return jsonb_build_object('campaign_id',p_campaign_id,'status',next_state,'action',p_action);
end $$;
create or replace function public.admin_merchant_ad_campaign_action_v2(p_campaign_id uuid,p_action text,p_reason text default null)
returns jsonb language sql security invoker set search_path='' as $$
  select nargis_ads_private.admin_merchant_ad_campaign_action_v2(p_campaign_id,p_action,p_reason)
$$;
revoke all on function nargis_ads_private.admin_merchant_ad_campaign_action_v2(uuid,text,text) from public,anon,authenticated;
grant execute on function nargis_ads_private.admin_merchant_ad_campaign_action_v2(uuid,text,text) to authenticated;
revoke all on function public.admin_merchant_ad_campaign_action_v2(uuid,text,text) from public,anon,authenticated;
grant execute on function public.admin_merchant_ad_campaign_action_v2(uuid,text,text) to authenticated;

-- Public visibility is revoked immediately for paused/cancelled campaigns.
create or replace function nargis_ads_private.is_campaign_public_v2(p_campaign_id uuid)
returns boolean language sql stable security definer set search_path='' set row_security='off' as $$
 select exists(
  select 1 from public.ad_campaigns_v1 c
  where c.id=p_campaign_id and c.lifecycle_status='active' and c.enabled
    and c.approval_status='approved' and c.payment_status='confirmed'
    and c.starts_at<=now() and c.ends_at>now()
    and (c.business_id is null or exists(
      select 1 from nargis_public_lookup.visible_business_ids v where v.business_id=c.business_id
    ))
    and case c.target_kind
      when 'business' then exists(select 1 from nargis_public_lookup.visible_business_ids v where v.business_id=c.target_value::uuid)
      when 'product' then exists(select 1 from public.catalog_items i join nargis_public_lookup.visible_business_ids v on v.business_id=i.business_id where i.id=c.target_value::uuid and i.status='approved' and i.available)
      when 'offer' then exists(select 1 from public.offers o join nargis_public_lookup.visible_business_ids v on v.business_id=o.business_id where o.id=c.target_value::uuid and o.status='approved' and o.starts_at<=now() and o.ends_at>now() and exists(select 1 from public.app_sections s where s.id='offers' and s.is_enabled))
      when 'post' then exists(select 1 from public.community_posts p where p.id=c.target_value::uuid and p.status='approved' and not p.closed and p.expires_at>now() and (p.contact_phone is null or p.contact_consent) and p.kind<>'urgent_service' and exists(select 1 from public.app_sections s where s.id=case p.kind when 'request' then 'requests' when 'urgent_service' then 'requests' when 'news' then 'news' when 'lost' then 'lost' when 'found' then 'lost' when 'used' then 'used' when 'job' then 'jobs' when 'initiative' then 'community' else null end and s.is_enabled))
      when 'external' then true
      else false
    end
 );
$$;
revoke all on function nargis_ads_private.is_campaign_public_v2(uuid) from public,anon,authenticated;
grant execute on function nargis_ads_private.is_campaign_public_v2(uuid) to anon,authenticated;

-- Include lifecycle state and the relevant owner/admin action history in request cards.
create or replace function nargis_ads_private.merchant_ad_requests_v2(p_admin boolean default false)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); rows jsonb;
begin
 if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
 if p_admin and not exists(select 1 from public.admin_members where user_id=uid) then raise exception 'admin required' using errcode='42501'; end if;
 select coalesce(jsonb_agg(jsonb_build_object(
   'id',r.id,'business_id',r.business_id,'business_name',b.name,'title',r.title,'ad_kind',r.ad_kind,'placements',r.placements,
   'duration_days',r.duration_days,'total_amount',r.total_amount,'creative_type',case when r.status='pending' and p_admin then r.creative_type else null end,
   'creative_b64',case when r.status='pending' and p_admin then r.creative_b64 else null end,
   'transfer_number',r.transfer_number,'proof_type',case when r.status='pending' and p_admin then r.proof_type else null end,
   'proof_b64',case when r.status='pending' and p_admin then r.proof_b64 else null end,
   'status',case when r.status='approved' and c.ends_at<=now() then 'expired' else r.status end,
   'rejection_reason',r.rejection_reason,'campaign_id',r.campaign_id,'created_at',r.created_at,
   'decided_at',r.decided_at,'reservation_expires_at',r.reservation_expires_at,
   'campaign_status',c.lifecycle_status,'campaign_pause_reason',c.pause_reason,'campaign_cancellation_reason',c.cancellation_reason,\n   'campaign_starts_at',c.starts_at,'campaign_ends_at',c.ends_at,
   'cancelled_at',r.cancelled_at,'cancellation_reason',r.cancellation_reason,
   'lifecycle_audit',coalesce((select jsonb_agg(jsonb_build_object('action',a.action,'reason',a.reason,'previous_state',a.previous_state,'new_state',a.new_state,'created_at',a.created_at) order by a.created_at desc)
     from public.ad_lifecycle_audit_v2 a where a.entity_type='request' and a.entity_id=r.id
       or a.entity_type='campaign' and a.entity_id=r.campaign_id),'[]'::jsonb)
 ) order by case when r.status='pending' then 0 else 1 end,r.created_at desc),'[]'::jsonb)
 into rows
 from public.ad_merchant_requests_v2 r join public.businesses b on b.id=r.business_id
 left join public.ad_campaigns_v1 c on c.id=r.campaign_id
 where (p_admin and exists(select 1 from public.admin_members where user_id=uid)) or (not p_admin and r.requester_id=uid);
 return rows;
end $$;
create or replace function public.merchant_ad_requests_v2(p_admin boolean default false)
returns jsonb language sql stable security invoker set search_path='' as $$
 select nargis_ads_private.merchant_ad_requests_v2(p_admin)
$$;
revoke all on function nargis_ads_private.merchant_ad_requests_v2(boolean) from public,anon,authenticated;
grant execute on function nargis_ads_private.merchant_ad_requests_v2(boolean) to authenticated;
revoke all on function public.merchant_ad_requests_v2(boolean) from public,anon,authenticated;
grant execute on function public.merchant_ad_requests_v2(boolean) to authenticated;


-- Preserve the existing admin campaign payload while exposing lifecycle fields.
create or replace function nargis_growth_private.ad_admin_campaigns_read_v1(p_limit integer default 2001,p_offset integer default 0)
returns setof jsonb language plpgsql stable security definer set search_path='' as $admin_campaign_read$
begin
  perform nargis_private.require_active_session();
  return query
  with campaign_page as materialized (
    select c.* from public.ad_campaigns_v1 c
    order by c.created_at desc,c.id asc
    limit least(greatest(coalesce(p_limit,2001),1),2001)
    offset greatest(coalesce(p_offset,0),0)
  ), creative_rows as (
    select cr.campaign_id,jsonb_agg(jsonb_build_object('campaign_id',cr.campaign_id,'media_type',cr.media_type)) as items
    from public.ad_creatives_v1 cr join campaign_page cp on cp.id=cr.campaign_id group by cr.campaign_id
  ), booking_rows as (
    select b.campaign_id,jsonb_agg(jsonb_build_object('campaign_id',b.campaign_id,'agreed_amount',b.agreed_amount,
      'received_amount',b.received_amount,'status',b.status,'confirmed_at',b.confirmed_at,'currency',b.currency)) as items
    from public.ad_bookings_v1 b join campaign_page cp on cp.id=b.campaign_id group by b.campaign_id
  )
  select jsonb_build_object(
    'id',c.id,'business_id',c.business_id,'title',c.title,'target_kind',c.target_kind,'target_value',c.target_value,
    'placements',c.placements,'topics',c.topics,'keywords',c.keywords,'areas',c.areas,'starts_at',c.starts_at,
    'ends_at',c.ends_at,'enabled',c.enabled,'approval_status',c.approval_status,'payment_status',c.payment_status,
    'priority',c.priority,'quality',c.quality,'created_at',c.created_at,
    'lifecycle_status',c.lifecycle_status,'paused_at',c.paused_at,'pause_reason',c.pause_reason,
    'cancelled_at',c.cancelled_at,'cancellation_reason',c.cancellation_reason,
    'ad_creatives_v1',coalesce(cr.items,'[]'::jsonb),'ad_bookings_v1',coalesce(br.items,'[]'::jsonb)
  )
  from campaign_page c left join creative_rows cr on cr.campaign_id=c.id left join booking_rows br on br.campaign_id=c.id
  order by c.created_at desc,c.id asc;
end $admin_campaign_read$;

commit;
