begin;

-- Persist the merchant's campaign intent so the admin reviewer sees the same context.
alter table public.ad_merchant_requests_v2
  add column if not exists ad_kind text not null default 'brand';
alter table public.ad_merchant_requests_v2
  drop constraint if exists ad_merchant_requests_v2_ad_kind_check;
alter table public.ad_merchant_requests_v2
  add constraint ad_merchant_requests_v2_ad_kind_check
  check (ad_kind in ('brand','product','offer','service'));

-- A06 is the dedicated offers placement. Keep all ten active placement IDs valid.
alter table public.ad_merchant_requests_v2
  drop constraint if exists ad_merchant_requests_v2_placements_check;
alter table public.ad_merchant_requests_v2
  add constraint ad_merchant_requests_v2_placements_valid
  check (
    cardinality(placements) between 1 and 10
    and array_position(placements,null) is null
    and cardinality(placements)=cardinality(array(select distinct unnest(placements)))
    and placements <@ array['A01','A02','A03','A04','A05','A06','A07','A08','A09','A10']::text[]
  );

create or replace function nargis_ads_private.merchant_ad_price_v2(p_placements text[],p_duration_days integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare total numeric(12,2); details jsonb;
begin
 if auth.uid() is null then raise exception 'authentication required' using errcode='42501'; end if;
 if p_duration_days is null or p_duration_days not between 1 and 90 or p_placements is null or cardinality(p_placements)<1 or cardinality(p_placements)>10 then raise exception 'invalid quote request'; end if;
 if cardinality(p_placements)<>cardinality(array(select distinct unnest(p_placements))) then raise exception 'duplicate placement'; end if;
 select coalesce(sum(price_per_day)*p_duration_days,0),
        coalesce(jsonb_agg(jsonb_build_object('id',placement_id,'price_per_day',price_per_day,'subtotal',price_per_day*p_duration_days) order by placement_id),'[]'::jsonb)
 into total,details from public.ad_placement_pricing_v2
 where placement_id=any(p_placements) and enabled;
 if jsonb_array_length(details)<>cardinality(p_placements) then raise exception 'placement unavailable'; end if;
 return jsonb_build_object('total_amount',total,'duration_days',p_duration_days,'items',details);
end $$;

create or replace function public.merchant_ad_price_v2(p_placements text[],p_duration_days integer)
returns jsonb language sql security invoker set search_path='' as $$
 select nargis_ads_private.merchant_ad_price_v2(p_placements,p_duration_days)
$$;
revoke all on function nargis_ads_private.merchant_ad_price_v2(text[],integer) from public,anon,authenticated;
grant execute on function nargis_ads_private.merchant_ad_price_v2(text[],integer) to authenticated;
revoke all on function public.merchant_ad_price_v2(text[],integer) from public,anon,authenticated;
grant execute on function public.merchant_ad_price_v2(text[],integer) to authenticated;

-- New overload carries the ad intent; the old signature remains available for compatibility.
create or replace function nargis_ads_private.create_merchant_ad_request_v2(
 p_business_id uuid,p_idempotency_key uuid,p_title text,p_ad_kind text,p_placements text[],p_duration_days integer,
 p_creative_type text,p_creative_b64 text,p_transfer_number text,p_proof_type text,p_proof_b64 text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); existing public.ad_merchant_requests_v2%rowtype; amount numeric(12,2); new_id uuid;
begin
 if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
 if p_idempotency_key is null then raise exception 'missing idempotency key'; end if;
 if p_title is null or char_length(btrim(p_title)) not between 2 and 80 then raise exception 'invalid title'; end if;
 if p_ad_kind is null or p_ad_kind not in ('brand','product','offer','service') then raise exception 'invalid ad kind'; end if;
 if p_duration_days is null or p_duration_days not between 1 and 90 then raise exception 'invalid duration'; end if;
 if p_placements is null or cardinality(p_placements) not between 1 and 10 or array_position(p_placements,null) is not null
    or cardinality(p_placements)<>cardinality(array(select distinct unnest(p_placements)))
    or not(p_placements <@ array['A01','A02','A03','A04','A05','A06','A07','A08','A09','A10']::text[]) then raise exception 'invalid placements'; end if;
 if p_creative_type not in ('image/jpeg','image/png','image/webp') or p_creative_b64 is null or char_length(p_creative_b64) not between 4 and 2000000 or p_creative_b64 !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'invalid creative'; end if;
 if p_proof_type not in ('image/jpeg','image/png','image/webp') or p_proof_b64 is null or char_length(p_proof_b64) not between 4 and 2000000 or p_proof_b64 !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'invalid transfer proof'; end if;
 if p_transfer_number is null or char_length(btrim(p_transfer_number)) not between 6 and 30 then raise exception 'invalid transfer number'; end if;
 if not exists(select 1 from public.businesses b where b.id=p_business_id and b.owner_id=uid and b.status='approved' and not b.paused and b.deleted_at is null) then raise exception 'business unavailable' using errcode='42501'; end if;
 select coalesce(sum(p.price_per_day),0)*p_duration_days into amount
 from public.ad_placement_pricing_v2 p where p.placement_id=any(p_placements) and p.enabled;
 if (select count(*) from public.ad_placement_pricing_v2 p where p.placement_id=any(p_placements) and p.enabled)<>cardinality(p_placements) then raise exception 'placement unavailable'; end if;
 if amount<=0 then raise exception 'pricing not configured'; end if;
 if not exists(select 1 from public.ad_payment_settings_v2 s where s.singleton=true and length(btrim(s.wallet_number))>=6) then raise exception 'wallet not configured'; end if;
 insert into public.ad_merchant_requests_v2(requester_id,business_id,idempotency_key,title,ad_kind,placements,duration_days,total_amount,creative_type,creative_b64,transfer_number,proof_type,proof_b64)
 values(uid,p_business_id,p_idempotency_key,btrim(p_title),p_ad_kind,p_placements,p_duration_days,amount,p_creative_type,p_creative_b64,btrim(p_transfer_number),p_proof_type,p_proof_b64)
 on conflict(requester_id,idempotency_key) do nothing returning id into new_id;
 if new_id is null then
   select * into existing from public.ad_merchant_requests_v2 where requester_id=uid and idempotency_key=p_idempotency_key;
   if existing.business_id<>p_business_id or existing.title<>btrim(p_title) or existing.ad_kind<>p_ad_kind or existing.placements<>p_placements or existing.duration_days<>p_duration_days or existing.creative_type<>p_creative_type or existing.creative_b64<>p_creative_b64 or existing.transfer_number<>btrim(p_transfer_number) or existing.proof_type<>p_proof_type or existing.proof_b64<>p_proof_b64 then raise exception 'idempotency key reused'; end if;
   return jsonb_build_object('id',existing.id,'status',existing.status,'total_amount',existing.total_amount,'duplicate',true);
 end if;
 return jsonb_build_object('id',new_id,'status','pending','total_amount',amount,'duplicate',false);
end $$;

create or replace function public.create_merchant_ad_request_v2(
 p_business_id uuid,p_idempotency_key uuid,p_title text,p_ad_kind text,p_placements text[],p_duration_days integer,
 p_creative_type text,p_creative_b64 text,p_transfer_number text,p_proof_type text,p_proof_b64 text
) returns jsonb language sql security invoker set search_path='' as $$
 select nargis_ads_private.create_merchant_ad_request_v2(p_business_id,p_idempotency_key,p_title,p_ad_kind,p_placements,p_duration_days,p_creative_type,p_creative_b64,p_transfer_number,p_proof_type,p_proof_b64)
$$;
revoke all on function nargis_ads_private.create_merchant_ad_request_v2(uuid,uuid,text,text,text[],integer,text,text,text,text,text) from public,anon,authenticated;
grant execute on function nargis_ads_private.create_merchant_ad_request_v2(uuid,uuid,text,text,text[],integer,text,text,text,text,text) to authenticated;
revoke all on function public.create_merchant_ad_request_v2(uuid,uuid,text,text,text[],integer,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.create_merchant_ad_request_v2(uuid,uuid,text,text,text[],integer,text,text,text,text,text) to authenticated;

-- Include the selected intent in both the merchant's history and the admin review queue.
create or replace function nargis_ads_private.merchant_ad_requests_v2(p_admin boolean default false)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); rows jsonb;
begin
 if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
 if p_admin and not exists(select 1 from public.admin_members where user_id=uid) then raise exception 'admin required' using errcode='42501'; end if;
 select coalesce(jsonb_agg(jsonb_build_object(
   'id',r.id,'business_id',r.business_id,'business_name',b.name,'title',r.title,'ad_kind',r.ad_kind,'placements',r.placements,
   'duration_days',r.duration_days,'total_amount',r.total_amount,'creative_type',r.creative_type,'creative_b64',r.creative_b64,
   'transfer_number',r.transfer_number,'proof_type',r.proof_type,'proof_b64',r.proof_b64,
   'status',r.status,'rejection_reason',r.rejection_reason,'campaign_id',r.campaign_id,'created_at',r.created_at,
   'decided_at',r.decided_at
 ) order by case when r.status='pending' then 0 else 1 end,r.created_at desc),'[]'::jsonb)
 into rows
 from public.ad_merchant_requests_v2 r join public.businesses b on b.id=r.business_id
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

commit;
