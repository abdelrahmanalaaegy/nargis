\set ON_ERROR_STOP on
-- Configure prices and wallet as the administrator.
set role authenticated;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',false);
select public.update_merchant_ad_settings_v2(
 '01000000000',
 '[{"id":"A01","price_per_day":5,"enabled":true,"rotation_mode":"shared","rotation_note":"يتبادل الظهور"},{"id":"A02","price_per_day":10,"enabled":true,"rotation_mode":"shared","rotation_note":"يتبادل الظهور"},{"id":"A06","price_per_day":15,"enabled":true,"rotation_mode":"shared","rotation_note":"إعلان تجاري في صفحة العروض"}]'::jsonb
);
reset role;

-- Merchant price quote and request creation.
set role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
do $$
declare quote jsonb; first_result jsonb; duplicate_result jsonb; request_id uuid; mine jsonb;
begin
 quote:=public.merchant_ad_price_v2(array['A01','A02'],3);
 if (quote->>'total_amount')::numeric<>45 then raise exception 'wrong server price: %',quote; end if;
 first_result:=public.create_merchant_ad_request_v2(
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','99999999-9999-4999-8999-999999999999',
  'عرض المطعم',array['A01','A02'],3,'image/webp','AAAA','01012345678','image/webp','BBBB'
 );
 request_id:=(first_result->>'id')::uuid;
 if (first_result->>'total_amount')::numeric<>45 then raise exception 'wrong saved total'; end if;
 duplicate_result:=public.create_merchant_ad_request_v2(
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','99999999-9999-4999-8999-999999999999',
  'عرض المطعم',array['A01','A02'],3,'image/webp','AAAA','01012345678','image/webp','BBBB'
 );
 if (duplicate_result->>'id')::uuid<>request_id or duplicate_result->>'duplicate'<>'true' then raise exception 'idempotency failed'; end if;
 mine:=public.merchant_ad_requests_v2(false);
 if not (mine::text like '%'||request_id::text||'%') or mine::text not like '%BBBB%' then raise exception 'owner cannot read own proof'; end if;
 if has_table_privilege('authenticated','public.ad_merchant_requests_v2','select') then raise exception 'authenticated role has direct request table read'; end if;
end $$;
reset role;

-- A different merchant cannot read another merchant's transfer proof.
set role authenticated;
select set_config('request.jwt.claim.sub','33333333-3333-4333-8333-333333333333',false);
do $$ declare rows jsonb; begin rows:=public.merchant_ad_requests_v2(false); if jsonb_array_length(rows)<>0 then raise exception 'cross-owner request leak'; end if; end $$;
reset role;

-- Only an administrator can approve; approval publishes and starts the campaign atomically.
set role authenticated;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',false);
do $$
declare queue jsonb; request_id uuid; decision jsonb; v_campaign_id uuid; campaign public.ad_campaigns_v1%rowtype; booking public.ad_bookings_v1%rowtype;
begin
 queue:=public.merchant_ad_requests_v2(true);
 request_id:=(queue->0->>'id')::uuid;
 if queue::text not like '%01012345678%' or queue::text not like '%BBBB%' then raise exception 'admin cannot see payment proof'; end if;
 decision:=public.decide_merchant_ad_request_v2(request_id,true,null);
 v_campaign_id:=(decision->>'campaign_id')::uuid;
 select * into campaign from public.ad_campaigns_v1 where id=v_campaign_id;
 select * into booking from public.ad_bookings_v1 where ad_bookings_v1.campaign_id=v_campaign_id;
 if not campaign.enabled or campaign.approval_status<>'approved' or campaign.payment_status<>'confirmed' then raise exception 'campaign not published'; end if;
 if not ('restaurant'=any(campaign.topics)) then raise exception 'automatic merchant category targeting missing: %',campaign.topics; end if;
 if campaign.starts_at<now()-interval '5 seconds' or campaign.ends_at<=campaign.starts_at then raise exception 'campaign dates invalid'; end if;
 if booking.status<>'confirmed' or booking.received_amount<>45 then raise exception 'booking not confirmed'; end if;
end $$;
reset role;
update public.ad_campaigns_v1 set ends_at=now()-interval '1 second' where id=(select campaign_id from public.ad_merchant_requests_v2 where title='عرض المطعم');

-- A06 accepts and publishes a regular business campaign independently of offers.
set role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
do $a06quote$ declare q jsonb; begin q:=public.merchant_ad_price_v2(array['A06'],2); if (q->>'total_amount')::numeric<>30 then raise exception 'A06 quote incorrect: %',q; end if; end $a06quote$;
select public.create_merchant_ad_request_v2(
 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','77777777-7777-4777-8777-777777777777',
 'إعلان نشاط في صفحة العروض',array['A06'],2,'image/webp','AAAA','01012345678','image/webp','BBBB'
);
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',false);
do $a06approval$ declare rows jsonb; rid uuid; decision jsonb; campaign public.ad_campaigns_v1%rowtype;
begin
 rows:=public.merchant_ad_requests_v2(true);
 select (value->>'id')::uuid into rid from jsonb_array_elements(rows) where value->>'title'='إعلان نشاط في صفحة العروض';
 decision:=public.decide_merchant_ad_request_v2(rid,true,null);
 select * into campaign from public.ad_campaigns_v1 where id=(decision->>'campaign_id')::uuid;
 if campaign.target_kind<>'business' or not ('A06'=any(campaign.placements)) then raise exception 'A06 business campaign was not published'; end if;
end $a06approval$;
reset role;

-- Expiration is derived without a scheduled destructive update.
set role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
do $expiry$ declare rows jsonb; status_value text; begin rows:=public.merchant_ad_requests_v2(false); select value->>'status' into status_value from jsonb_array_elements(rows) where value->>'title'='عرض المطعم'; if status_value<>'expired' then raise exception 'expired state not derived: %',rows; end if; end $expiry$;
reset role;

-- Rejection requires a reason and keeps the request record.
set role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
select public.create_merchant_ad_request_v2(
 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','88888888-8888-4888-8888-888888888888',
 'إعلان آخر',array['A01'],2,'image/webp','AAAA','01012345678','image/webp','BBBB'
);
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',false);
do $$ declare rows jsonb; result jsonb; rid uuid; begin rows:=public.merchant_ad_requests_v2(true); select (value->>'id')::uuid into rid from jsonb_array_elements(rows) where value->>'title'='إعلان آخر'; result:=public.decide_merchant_ad_request_v2(rid,false,'بيانات الإعلان غير واضحة'); if result->>'status'<>'rejected' then raise exception 'reject failed'; end if; end $$;
reset role;

do $$ begin
 if (select count(*) from public.ad_merchant_requests_v2)<>3 then raise exception 'legacy-safe request records missing'; end if;
 if exists(select 1 from public.ad_merchant_requests_v2 where status='rejected' and length(btrim(coalesce(rejection_reason,'')))=0) then raise exception 'rejection reason missing'; end if;
end $$;
