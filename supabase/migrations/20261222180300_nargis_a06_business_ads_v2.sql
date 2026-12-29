-- Allow ordinary merchant campaigns in A06 while preserving offer-targeted campaigns.
begin;
alter table public.ad_merchant_requests_v2 drop constraint if exists ad_merchant_requests_v2_placements_check;
alter table public.ad_merchant_requests_v2 add constraint ad_merchant_requests_v2_placements_check
 check(cardinality(placements) between 1 and 9 and array_position(placements,null) is null
 and placements <@ array['A01','A02','A03','A04','A05','A06','A07','A08','A09','A10']::text[]);

create or replace function nargis_ads_private.create_merchant_ad_request_v2(
 p_business_id uuid,p_idempotency_key uuid,p_title text,p_placements text[],p_duration_days integer,
 p_creative_type text,p_creative_b64 text,p_transfer_number text,p_proof_type text,p_proof_b64 text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); existing public.ad_merchant_requests_v2%rowtype; amount numeric(12,2); new_id uuid;
begin
 if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
 if p_idempotency_key is null then raise exception 'missing idempotency key'; end if;
 if p_title is null or char_length(btrim(p_title)) not between 2 and 80 then raise exception 'invalid title'; end if;
 if p_duration_days is null or p_duration_days not between 1 and 90 then raise exception 'invalid duration'; end if;
 if p_placements is null or cardinality(p_placements) not between 1 and 9 or array_position(p_placements,null) is not null
    or cardinality(p_placements)<>cardinality(array(select distinct unnest(p_placements)))
    or not(p_placements <@ array['A01','A02','A03','A04','A05','A06','A07','A08','A09','A10']::text[]) then raise exception 'invalid placements'; end if;
 if p_creative_type not in ('image/jpeg','image/png','image/webp') or p_creative_b64 is null or char_length(p_creative_b64) not between 4 and 2000000 or p_creative_b64 !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'invalid creative'; end if;
 if p_proof_type not in ('image/jpeg','image/png','image/webp') or p_proof_b64 is null or char_length(p_proof_b64) not between 4 and 2000000 or p_proof_b64 !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'invalid transfer proof'; end if;
 if p_transfer_number is null or char_length(btrim(p_transfer_number)) not between 6 and 30 then raise exception 'invalid transfer number'; end if;
 if not exists(select 1 from public.businesses b where b.id=p_business_id and b.owner_id=uid and b.status='approved' and not b.paused and b.deleted_at is null) then raise exception 'business unavailable' using errcode='42501'; end if;
 select coalesce(sum(p.price_per_day),0)*p_duration_days into amount from public.ad_placement_pricing_v2 p where p.placement_id=any(p_placements) and p.enabled;
 if (select count(*) from public.ad_placement_pricing_v2 p where p.placement_id=any(p_placements) and p.enabled)<>cardinality(p_placements) then raise exception 'placement unavailable'; end if;
 if amount<=0 then raise exception 'pricing not configured'; end if;
 if not exists(select 1 from public.ad_payment_settings_v2 s where s.singleton=true and length(btrim(s.wallet_number))>=6) then raise exception 'wallet not configured'; end if;
 insert into public.ad_merchant_requests_v2(requester_id,business_id,idempotency_key,title,placements,duration_days,total_amount,creative_type,creative_b64,transfer_number,proof_type,proof_b64)
 values(uid,p_business_id,p_idempotency_key,btrim(p_title),p_placements,p_duration_days,amount,p_creative_type,p_creative_b64,btrim(p_transfer_number),p_proof_type,p_proof_b64)
 on conflict(requester_id,idempotency_key) do nothing returning id into new_id;
 if new_id is null then
   select * into existing from public.ad_merchant_requests_v2 where requester_id=uid and idempotency_key=p_idempotency_key;
   if existing.business_id<>p_business_id or existing.title<>btrim(p_title) or existing.placements<>p_placements or existing.duration_days<>p_duration_days or existing.creative_type<>p_creative_type or existing.creative_b64<>p_creative_b64 or existing.transfer_number<>btrim(p_transfer_number) or existing.proof_type<>p_proof_type or existing.proof_b64<>p_proof_b64 then raise exception 'idempotency key reused'; end if;
   return jsonb_build_object('id',existing.id,'status',existing.status,'total_amount',existing.total_amount,'duplicate',true);
 end if;
 return jsonb_build_object('id',new_id,'status','pending','total_amount',amount,'duplicate',false);
end $$;

create or replace function nargis_ads_private.update_merchant_ad_settings_v2(p_wallet text,p_prices jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); item jsonb; pid text; price numeric; v_enabled boolean; mode text; note text;
begin
 if uid is null or not exists(select 1 from public.admin_members where user_id=uid) then raise exception 'admin required' using errcode='42501'; end if;
 if p_wallet is null or char_length(btrim(p_wallet)) not between 6 and 30 then raise exception 'invalid wallet number'; end if;
 if p_prices is null or jsonb_typeof(p_prices)<>'array' then raise exception 'invalid placement pricing'; end if;
 update public.ad_payment_settings_v2 set wallet_number=btrim(p_wallet),updated_at=now() where singleton=true;
 for item in select value from jsonb_array_elements(p_prices) loop
  pid:=item->>'id'; price:=nullif(item->>'price_per_day','')::numeric; v_enabled:=coalesce((item->>'enabled')::boolean,false);
  mode:=coalesce(item->>'rotation_mode','shared'); note:=coalesce(item->>'rotation_note','');
  if pid not in ('A01','A02','A03','A04','A05','A06','A07','A08','A09','A10') or price is null or price<0 or (v_enabled and price<=0) or price>999999 or mode not in ('exclusive','shared') or char_length(note)>250 then raise exception 'invalid placement configuration'; end if;
  update public.ad_placement_pricing_v2 set price_per_day=price,enabled=v_enabled,rotation_mode=mode,rotation_note=note,updated_at=now() where placement_id=pid;
  if not found then raise exception 'unknown placement'; end if;
 end loop;
 return true;
end $$;
create or replace function nargis_ads_private.merchant_ad_form_v2()
returns jsonb language plpgsql stable security definer set search_path='' as $a06form$
declare uid uuid:=auth.uid(); result jsonb;
begin
 if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
 select jsonb_build_object(
   'wallet_number',s.wallet_number,
   'placements',coalesce((select jsonb_agg(jsonb_build_object('id',p.placement_id,'name',case p.placement_id
     when 'A01' then 'أعلى الرئيسية' when 'A02' then 'بعد الأقسام' when 'A03' then 'قبل مجتمع النرجس'
     when 'A04' then 'أعلى نتائج البحث' when 'A05' then 'وسط نتائج البحث'
     when 'A06' then 'صفحة العروض'
     when 'A07' then 'داخل الأقسام' when 'A08' then 'تفاصيل النشاط أو المنتج'
     when 'A09' then 'مجتمع النرجس' when 'A10' then 'مين عنده؟' else p.placement_id end,
     'price_per_day',p.price_per_day,'enabled',p.enabled,'rotation_mode',p.rotation_mode,'rotation_note',p.rotation_note)
     order by p.placement_id) from public.ad_placement_pricing_v2 p), '[]'::jsonb)
 ) into result
 from public.ad_payment_settings_v2 s where s.singleton=true;
 return coalesce(result,'{"wallet_number":"","placements":[]} '::jsonb);
end $a06form$;

commit;