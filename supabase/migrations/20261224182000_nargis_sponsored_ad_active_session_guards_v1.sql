begin;

create or replace function nargis_ads_private.cancel_merchant_ad_request_v2(p_id uuid,p_reason text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); r public.ad_merchant_requests_v2%rowtype;
begin
  if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
  perform nargis_private.require_active_session();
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

create or replace function nargis_ads_private.cancel_merchant_ad_campaign_v2(p_campaign_id uuid,p_reason text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); c public.ad_campaigns_v1%rowtype;
begin
  if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
  perform nargis_private.require_active_session();
  if p_reason is not null and char_length(btrim(p_reason))>500 then raise exception 'invalid cancellation reason'; end if;
  select c0.* into c
  from public.ad_campaigns_v1 c0
  join public.businesses b on b.id=c0.business_id
  where c0.id=p_campaign_id and b.owner_id=uid
  for update of c0;
  if not found then raise exception 'campaign not found or not owned' using errcode='42501'; end if;
  if c.lifecycle_status='cancelled' then raise exception 'campaign already cancelled'; end if;
  if c.ends_at is null or c.ends_at<=now() then raise exception 'campaign already ended'; end if;
  perform set_config('nargis.ads_lifecycle_action','owner_cancel_campaign',true);
  update public.ad_campaigns_v1
    set lifecycle_status='cancelled',enabled=false,cancelled_at=now(),cancelled_by=uid,
        cancellation_reason=nullif(btrim(coalesce(p_reason,'')),'')
    where id=p_campaign_id;
  insert into public.ad_lifecycle_audit_v2(entity_type,entity_id,action,actor_id,reason,previous_state,new_state)
    values('campaign',p_campaign_id,'owner_cancel_campaign',uid,nullif(btrim(coalesce(p_reason,'')),''),c.lifecycle_status,'cancelled');
  return jsonb_build_object('campaign_id',p_campaign_id,'status','cancelled');
end $$;

create or replace function nargis_ads_private.admin_merchant_ad_campaign_action_v2(
  p_campaign_id uuid,p_action text,p_reason text default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); c public.ad_campaigns_v1%rowtype; next_state text;
begin
  if uid is null or not exists(select 1 from public.admin_members where user_id=uid) then
    raise exception 'admin required' using errcode='42501';
  end if;
  perform nargis_private.require_active_session();
  if p_action is null or p_action not in ('pause','resume','cancel') then
    raise exception 'invalid lifecycle action';
  end if;
  if p_action in ('pause','cancel') and (p_reason is null or char_length(btrim(p_reason)) not between 2 and 500) then
    raise exception 'lifecycle reason required';
  end if;
  select * into c from public.ad_campaigns_v1 where id=p_campaign_id for update;
  if not found then raise exception 'campaign not found'; end if;
  if c.lifecycle_status='cancelled' then raise exception 'cancelled campaign is terminal'; end if;
  if p_action='pause' then
    if c.lifecycle_status<>'active' then raise exception 'campaign is not active'; end if;
    if c.ends_at is null or c.ends_at<=now() then raise exception 'campaign already ended'; end if;
    next_state:='paused';
    perform set_config('nargis.ads_lifecycle_action','admin_pause',true);
    update public.ad_campaigns_v1 set lifecycle_status='paused',enabled=false,paused_at=now(),paused_by=uid,pause_reason=btrim(p_reason) where id=p_campaign_id;
  elsif p_action='resume' then
    if c.lifecycle_status<>'paused' then raise exception 'campaign is not paused'; end if;
    if c.approval_status is distinct from 'approved'
       or c.payment_status is distinct from 'confirmed'
       or c.ends_at is null or c.ends_at<=now() then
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

create or replace function nargis_ads_private.merchant_ad_requests_v2(p_admin boolean default false)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); rows jsonb;
begin
 if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
 perform nargis_private.require_active_session();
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
   'campaign_status',c.lifecycle_status,'campaign_pause_reason',c.pause_reason,'campaign_cancellation_reason',c.cancellation_reason,
   'campaign_starts_at',c.starts_at,'campaign_ends_at',c.ends_at,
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

commit;