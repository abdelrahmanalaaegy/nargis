begin;
create or replace function nargis_ads_private.admin_merchant_ad_campaign_action_v2(
  p_campaign_id uuid,p_action text,p_reason text default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); c public.ad_campaigns_v1%rowtype; next_state text;
begin
  if uid is null or not exists(select 1 from public.admin_members where user_id=uid) then
    raise exception 'admin required' using errcode='42501';
  end if;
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
commit;