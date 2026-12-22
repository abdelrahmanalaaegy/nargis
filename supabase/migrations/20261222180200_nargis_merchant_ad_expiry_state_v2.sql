begin;
create or replace function nargis_ads_private.merchant_ad_requests_v2(p_admin boolean default false)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); rows jsonb;
begin
 if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
 if p_admin and not exists(select 1 from public.admin_members where user_id=uid) then raise exception 'admin required' using errcode='42501'; end if;
 select coalesce(jsonb_agg(jsonb_build_object(
   'id',r.id,'business_id',r.business_id,'business_name',b.name,'title',r.title,'placements',r.placements,
   'duration_days',r.duration_days,'total_amount',r.total_amount,'creative_type',case when r.status='pending' then r.creative_type else null end,'creative_b64',case when r.status='pending' then r.creative_b64 else null end,
   'transfer_number',r.transfer_number,'proof_type',case when r.status='pending' then r.proof_type else null end,'proof_b64',case when r.status='pending' then r.proof_b64 else null end,
   'status',case when r.status='approved' and c.ends_at<=now() then 'expired' else r.status end,
   'rejection_reason',r.rejection_reason,'campaign_id',r.campaign_id,'created_at',r.created_at,
   'decided_at',r.decided_at,'starts_at',c.starts_at,'ends_at',c.ends_at
 ) order by case when r.status='pending' then 0 else 1 end,r.created_at desc),'[]'::jsonb)
 into rows
 from public.ad_merchant_requests_v2 r join public.businesses b on b.id=r.business_id
 left join public.ad_campaigns_v1 c on c.id=r.campaign_id
 where (p_admin and exists(select 1 from public.admin_members where user_id=uid)) or (not p_admin and r.requester_id=uid);
 return rows;
end $$;
commit;