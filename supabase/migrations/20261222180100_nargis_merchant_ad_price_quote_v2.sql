begin;
create or replace function nargis_ads_private.merchant_ad_price_v2(p_placements text[],p_duration_days integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare total numeric(12,2); details jsonb;
begin
 if auth.uid() is null then raise exception 'authentication required' using errcode='42501'; end if;
 if p_duration_days is null or p_duration_days not between 1 and 90 or p_placements is null or cardinality(p_placements)<1 or cardinality(p_placements)>9 then raise exception 'invalid quote request'; end if;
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
commit;