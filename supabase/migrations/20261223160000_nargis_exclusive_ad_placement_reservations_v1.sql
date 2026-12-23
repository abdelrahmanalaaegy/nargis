begin;
alter table public.ad_merchant_requests_v2 add column if not exists reservation_expires_at timestamptz;
update public.ad_merchant_requests_v2 set reservation_expires_at=created_at+interval '24 hours' where reservation_expires_at is null;
alter table public.ad_merchant_requests_v2 alter column reservation_expires_at set default (now()+interval '24 hours');
alter table public.ad_merchant_requests_v2 alter column reservation_expires_at set not null;
create or replace function nargis_ads_private.merchant_ad_placement_conflicts_v2(p_placements text[],p_duration_days integer,p_exclude_request_id uuid default null)
returns jsonb language sql stable security definer set search_path='' set row_security=off as $function$
 select coalesce(jsonb_agg(jsonb_build_object('placement_id',p.placement_id,'mode',p.rotation_mode,
   'reason',case when exists(select 1 from public.ad_campaigns_v1 c where c.enabled and c.approval_status='approved' and c.payment_status='confirmed' and c.starts_at<now()+make_interval(days=>p_duration_days) and c.ends_at>now() and p.placement_id=any(c.placements)) then 'active' else 'pending' end
 ) order by p.placement_id),'[]'::jsonb)
 from public.ad_placement_pricing_v2 p
 where p.placement_id=any(p_placements) and p.rotation_mode='exclusive'
 and (exists(select 1 from public.ad_campaigns_v1 c where c.enabled and c.approval_status='approved' and c.payment_status='confirmed' and c.starts_at<now()+make_interval(days=>p_duration_days) and c.ends_at>now() and p.placement_id=any(c.placements))
 or exists(select 1 from public.ad_merchant_requests_v2 r where r.status='pending' and r.id is distinct from p_exclude_request_id and r.reservation_expires_at>now() and p.placement_id=any(r.placements)));
$function$;
revoke all on function nargis_ads_private.merchant_ad_placement_conflicts_v2(text[],integer,uuid) from public,anon,authenticated;

create or replace function nargis_ads_private.guard_exclusive_campaign_placement_v2()
returns trigger language plpgsql security definer set search_path='' set row_security=off as $function$
declare excluded_request uuid;
begin
 if not (new.enabled and new.approval_status='approved' and new.payment_status='confirmed') then return new; end if;
 perform 1 from public.ad_placement_pricing_v2 p
  where p.placement_id=any(new.placements) and p.rotation_mode='exclusive'
  order by p.placement_id for update;
 excluded_request:=nullif(current_setting('nargis.ads_request_id',true),'')::uuid;
 if exists(
   select 1 from public.ad_placement_pricing_v2 p
   where p.placement_id=any(new.placements) and p.rotation_mode='exclusive'
     and (
       exists(select 1 from public.ad_campaigns_v1 c
        where c.id is distinct from new.id and c.enabled and c.approval_status='approved' and c.payment_status='confirmed'
          and c.starts_at<new.ends_at and c.ends_at>new.starts_at and p.placement_id=any(c.placements))
       or exists(select 1 from public.ad_merchant_requests_v2 r
        where r.status='pending' and r.id is distinct from excluded_request
          and r.reservation_expires_at>now() and p.placement_id=any(r.placements))
     )
 ) then raise exception 'exclusive placement unavailable for campaign period'; end if;
 return new;
end $function$;
revoke all on function nargis_ads_private.guard_exclusive_campaign_placement_v2() from public,anon,authenticated;
drop trigger if exists guard_exclusive_campaign_placement_v2 on public.ad_campaigns_v1;
create trigger guard_exclusive_campaign_placement_v2
before insert or update of placements,starts_at,ends_at,enabled,approval_status,payment_status
on public.ad_campaigns_v1
for each row execute function nargis_ads_private.guard_exclusive_campaign_placement_v2();

CREATE OR REPLACE FUNCTION nargis_ads_private.create_merchant_ad_request_v2(p_business_id uuid, p_idempotency_key uuid, p_title text, p_ad_kind text, p_placements text[], p_duration_days integer, p_creative_type text, p_creative_b64 text, p_transfer_number text, p_proof_type text, p_proof_b64 text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid:=auth.uid(); existing public.ad_merchant_requests_v2%rowtype; amount numeric(12,2); new_id uuid; conflicts jsonb;
begin
 if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
 if p_idempotency_key is null then raise exception 'missing idempotency key'; end if;
 if p_title is null or char_length(btrim(p_title)) not between 2 and 80 then raise exception 'invalid title'; end if;
 if p_ad_kind is null or p_ad_kind not in ('brand','product','offer','service') then raise exception 'invalid ad kind'; end if;
 if p_duration_days is null or p_duration_days not between 1 and 90 then raise exception 'invalid duration'; end if;
 if p_placements is null or cardinality(p_placements) not between 1 and 10 or array_position(p_placements,null) is not null
    or cardinality(p_placements)<>cardinality(array(select distinct unnest(p_placements)))
    or not(p_placements <@ array['A01','A02','A03','A04','A05','A06','A07','A08','A09','A10']::text[]) then raise exception 'invalid placements'; end if;
 perform 1 from public.ad_placement_pricing_v2 p where p.placement_id=any(p_placements) order by p.placement_id for update;
 -- Return an idempotent retry before evaluating its own existing reservation.
 select * into existing from public.ad_merchant_requests_v2 where requester_id=uid and idempotency_key=p_idempotency_key;
 if found then
   if existing.business_id<>p_business_id or existing.title<>btrim(p_title) or existing.ad_kind<>p_ad_kind or existing.placements<>p_placements or existing.duration_days<>p_duration_days or existing.creative_type<>p_creative_type or existing.creative_b64<>p_creative_b64 or existing.transfer_number<>btrim(p_transfer_number) or existing.proof_type<>p_proof_type or existing.proof_b64<>p_proof_b64 then raise exception 'idempotency key reused'; end if;
   return jsonb_build_object('id',existing.id,'status',existing.status,'total_amount',existing.total_amount,'duplicate',true,'reservation_expires_at',existing.reservation_expires_at);
 end if;


 conflicts:=nargis_ads_private.merchant_ad_placement_conflicts_v2(p_placements,p_duration_days,null);
 if jsonb_array_length(conflicts)>0 then raise exception 'exclusive placement unavailable: %',conflicts::text; end if;
 if p_creative_type not in ('image/jpeg','image/png','image/webp') or p_creative_b64 is null or char_length(p_creative_b64) not between 4 and 2000000 or p_creative_b64 !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'invalid creative'; end if;
 if p_proof_type not in ('image/jpeg','image/png','image/webp') or p_proof_b64 is null or char_length(p_proof_b64) not between 4 and 2000000 or p_proof_b64 !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'invalid transfer proof'; end if;
 if p_transfer_number is null or char_length(btrim(p_transfer_number)) not between 6 and 30 then raise exception 'invalid transfer number'; end if;
 if not exists(select 1 from public.businesses b where b.id=p_business_id and b.owner_id=uid and b.status='approved' and not b.paused and b.deleted_at is null) then raise exception 'business unavailable' using errcode='42501'; end if;
 select coalesce(sum(p.price_per_day),0)*p_duration_days into amount
 from public.ad_placement_pricing_v2 p where p.placement_id=any(p_placements) and p.enabled;
 if (select count(*) from public.ad_placement_pricing_v2 p where p.placement_id=any(p_placements) and p.enabled)<>cardinality(p_placements) then raise exception 'placement unavailable'; end if;
 if amount<=0 then raise exception 'pricing not configured'; end if;
 if not exists(select 1 from public.ad_payment_settings_v2 s where s.singleton=true and length(btrim(s.wallet_number))>=6) then raise exception 'wallet not configured'; end if;
 insert into public.ad_merchant_requests_v2(requester_id,business_id,idempotency_key,title,ad_kind,placements,duration_days,total_amount,creative_type,creative_b64,transfer_number,proof_type,proof_b64,reservation_expires_at)
 values(uid,p_business_id,p_idempotency_key,btrim(p_title),p_ad_kind,p_placements,p_duration_days,amount,p_creative_type,p_creative_b64,btrim(p_transfer_number),p_proof_type,p_proof_b64,now()+interval '24 hours')
 on conflict(requester_id,idempotency_key) do nothing returning id into new_id;
 if new_id is null then
   select * into existing from public.ad_merchant_requests_v2 where requester_id=uid and idempotency_key=p_idempotency_key;
   if existing.business_id<>p_business_id or existing.title<>btrim(p_title) or existing.ad_kind<>p_ad_kind or existing.placements<>p_placements or existing.duration_days<>p_duration_days or existing.creative_type<>p_creative_type or existing.creative_b64<>p_creative_b64 or existing.transfer_number<>btrim(p_transfer_number) or existing.proof_type<>p_proof_type or existing.proof_b64<>p_proof_b64 then raise exception 'idempotency key reused'; end if;
   return jsonb_build_object('id',existing.id,'status',existing.status,'total_amount',existing.total_amount,'duplicate',true,'reservation_expires_at',existing.reservation_expires_at);
 end if;
 return jsonb_build_object('id',new_id,'status','pending','total_amount',amount,'duplicate',false,'reservation_expires_at',now()+interval '24 hours');
end $function$;

CREATE OR REPLACE FUNCTION nargis_ads_private.decide_merchant_ad_request_v2(p_id uuid, p_approve boolean, p_reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid:=auth.uid(); r public.ad_merchant_requests_v2%rowtype; b public.businesses%rowtype;
 topics text[]; category_name text; subcategory_name text; activity_text text; start_time timestamptz:=now(); campaign uuid; end_time timestamptz; conflicts jsonb;
begin
 if uid is null or not exists(select 1 from public.admin_members where user_id=uid) then raise exception 'admin required' using errcode='42501'; end if;
 select * into r from public.ad_merchant_requests_v2 where id=p_id for update;
 if not found then raise exception 'request not found'; end if;
 if r.status<>'pending' then raise exception 'request already decided'; end if;
 if not p_approve and (p_reason is null or char_length(btrim(p_reason)) not between 2 and 500) then raise exception 'rejection reason required'; end if;
 if not p_approve then
   update public.ad_merchant_requests_v2 set status='rejected',rejection_reason=btrim(p_reason),decided_by=uid,decided_at=now() where id=p_id;
   return jsonb_build_object('id',p_id,'status','rejected');
 end if;
 select * into b from public.businesses where id=r.business_id and status='approved' and not paused and deleted_at is null for update;
 if not found then raise exception 'business unavailable'; end if;
 perform 1 from public.ad_placement_pricing_v2 p where p.placement_id=any(r.placements) order by p.placement_id for update;
 conflicts:=nargis_ads_private.merchant_ad_placement_conflicts_v2(r.placements,r.duration_days,p_id);
 if jsonb_array_length(conflicts)>0 then raise exception 'exclusive placement unavailable at approval: %',conflicts::text; end if;
 perform set_config('nargis.ads_request_id',p_id::text,true);
 select c.name,s.name into category_name,subcategory_name
 from public.categories c left join public.business_subcategories s
   on s.id=b.subcategory_id and s.category_id=b.category_id
 where c.id=b.category_id;
 activity_text:=lower(coalesce(subcategory_name,'')||' '||coalesce(category_name,''));
 topics:=case
   when activity_text similar to '%(بيتزا|بيتسه|pizza)%' then array['pizza']
   when activity_text similar to '%(مطعم|مطاعم|اكل|وجبات|كافيه|كافيهات|restaurant|dining|cafe)%' then array['restaurant']
   when activity_text similar to '%(حلويات|تورت|عصير|عصائر|dessert)%' then array['dessert']
   when activity_text similar to '%(سوبر ماركت|ماركت|بقاله|market|grocery)%' then array['market']
   when activity_text similar to '%(خضار|فاكهه|produce)%' then array['produce']
   when activity_text similar to '%(تكييف|تكيف|مكيف|مكيفات|صيانة تكييف|تصليح تكييف|ac)%' then array['ac']
   when activity_text similar to '%(اجهزه كهربائيه|اجهزه منزليه|ثلاجه|ثلاجات|غساله|غسالات|ديب فريزر|appliance)%' then array['appliance']
   when activity_text similar to '%(كهربائي|كهرباء|electric)%' then array['electrician']
   when activity_text similar to '%(سباك|سباكه|تسريب مياه|plumb)%' then array['plumbing']
   when activity_text similar to '%(ادوات صحيه|مواسير|sanitary)%' then array['sanitary']
   when activity_text similar to '%(جيم|رياضه|gym|fitness)%' then array['fitness']
   when activity_text similar to '%(ملابس رياضيه|لبس رياضي|sportswear)%' then array['sportswear']
   when activity_text similar to '%(حضانه|حضانات|nursery)%' then array['nursery']
   when activity_text similar to '%(ملابس اطفال|لبس اطفال|kidswear)%' then array['kidswear']
   when activity_text similar to '%(مكتبه|ادوات مدرسيه|stationery)%' then array['stationery']
   when activity_text similar to '%(اثاث|عفش|موبيليا|furniture)%' then array['furniture']
   when activity_text similar to '%(نقل عفش|نقل اثاث|moving)%' then array['moving']
   when activity_text similar to '%(ستاير|ستائر|تفصيل ستائر|curtain)%' then array['curtain']
   when activity_text similar to '%(كوافير حريمي|صالون تجميل|women salon)%' then array['salonWomen']
   when activity_text similar to '%(كوافير رجالي|حلاق|men salon)%' then array['salonMen']
   when activity_text similar to '%(مستحضرات تجميل|ميكب|cosmetics)%' then array['cosmetics']
   when activity_text similar to '%(صيدليه|صيدليات|pharmacy)%' then array['pharmacy']
   when b.category_id='food' then array['restaurant']
   when b.category_id='grocery' then array['market','produce']
   when b.category_id='beauty' then array['salonWomen','salonMen','cosmetics']
   when b.category_id='health' then array['pharmacy']
   when b.category_id='education' then array['nursery','stationery']
   when b.category_id in ('services','home_services','homebiz','delivery','car_services','games') then array['services']
   else array['services'] end;
 end_time:=start_time+make_interval(days=>r.duration_days);
 insert into public.ad_campaigns_v1(business_id,title,target_kind,target_value,placements,topics,keywords,areas,starts_at,ends_at,enabled,approval_status,payment_status,priority,quality)
 values(r.business_id,r.title,'business',r.business_id::text,r.placements,topics,array[]::text[],array['all'],start_time,end_time,true,'approved','confirmed',50,50)
 returning id into campaign;
 insert into public.ad_creatives_v1(campaign_id,media_type,media_b64) values(campaign,r.creative_type,r.creative_b64);
 insert into public.ad_bookings_v1(campaign_id,agreed_amount,received_amount,currency,status,confirmed_at)
 values(campaign,r.total_amount,r.total_amount,'EGP','confirmed',start_time);
 update public.ad_merchant_requests_v2 set status='approved',campaign_id=campaign,decided_by=uid,decided_at=start_time where id=p_id;
 return jsonb_build_object('id',p_id,'status','approved','campaign_id',campaign,'starts_at',start_time,'ends_at',end_time);
end $function$;

CREATE OR REPLACE FUNCTION nargis_ads_private.merchant_ad_price_v2(p_placements text[], p_duration_days integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare total numeric(12,2); details jsonb; conflicts jsonb;
begin
 if auth.uid() is null then raise exception 'authentication required' using errcode='42501'; end if;
 if p_duration_days is null or p_duration_days not between 1 and 90 or p_placements is null or cardinality(p_placements)<1 or cardinality(p_placements)>10 then raise exception 'invalid quote request'; end if;
 if cardinality(p_placements)<>cardinality(array(select distinct unnest(p_placements))) then raise exception 'duplicate placement'; end if;
 conflicts:=nargis_ads_private.merchant_ad_placement_conflicts_v2(p_placements,p_duration_days,null);
 select coalesce(sum(price_per_day)*p_duration_days,0),
        coalesce(jsonb_agg(jsonb_build_object('id',placement_id,'price_per_day',price_per_day,'subtotal',price_per_day*p_duration_days) order by placement_id),'[]'::jsonb)
 into total,details from public.ad_placement_pricing_v2
 where placement_id=any(p_placements) and enabled;
 if jsonb_array_length(details)<>cardinality(p_placements) then raise exception 'placement unavailable'; end if;
 return jsonb_build_object('total_amount',total,'duration_days',p_duration_days,'items',details,'available',jsonb_array_length(conflicts)=0,'conflicts',conflicts);
end $function$;

CREATE OR REPLACE FUNCTION nargis_ads_private.merchant_ad_requests_v2(p_admin boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid:=auth.uid(); rows jsonb;
begin
 if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
 if p_admin and not exists(select 1 from public.admin_members where user_id=uid) then raise exception 'admin required' using errcode='42501'; end if;
 select coalesce(jsonb_agg(jsonb_build_object(
   'id',r.id,'business_id',r.business_id,'business_name',b.name,'title',r.title,'ad_kind',r.ad_kind,'placements',r.placements,
   'duration_days',r.duration_days,'total_amount',r.total_amount,'creative_type',r.creative_type,'creative_b64',r.creative_b64,
   'transfer_number',r.transfer_number,'proof_type',r.proof_type,'proof_b64',r.proof_b64,
   'status',r.status,'rejection_reason',r.rejection_reason,'campaign_id',r.campaign_id,'created_at',r.created_at,
   'decided_at',r.decided_at,'reservation_expires_at',r.reservation_expires_at
 ) order by case when r.status='pending' then 0 else 1 end,r.created_at desc),'[]'::jsonb)
 into rows
 from public.ad_merchant_requests_v2 r join public.businesses b on b.id=r.business_id
 where (p_admin and exists(select 1 from public.admin_members where user_id=uid)) or (not p_admin and r.requester_id=uid);
 return rows;
end $function$;

-- Keep the older RPC signature safe: route it through the same reservation-aware implementation.
create or replace function nargis_ads_private.create_merchant_ad_request_v2(
 p_business_id uuid,p_idempotency_key uuid,p_title text,p_placements text[],p_duration_days integer,
 p_creative_type text,p_creative_b64 text,p_transfer_number text,p_proof_type text,p_proof_b64 text
) returns jsonb language sql security definer set search_path='' as $function$
 select nargis_ads_private.create_merchant_ad_request_v2(
  p_business_id,p_idempotency_key,p_title,'brand',p_placements,p_duration_days,
  p_creative_type,p_creative_b64,p_transfer_number,p_proof_type,p_proof_b64
 )
$function$;
revoke all on function nargis_ads_private.create_merchant_ad_request_v2(uuid,uuid,text,text[],integer,text,text,text,text,text) from public,anon,authenticated;
grant execute on function nargis_ads_private.create_merchant_ad_request_v2(uuid,uuid,text,text[],integer,text,text,text,text,text) to authenticated;

create or replace function public.merchant_ad_price_v2(p_placements text[],p_duration_days integer)
returns jsonb language sql security invoker set search_path='' as $function$
 select nargis_ads_private.merchant_ad_price_v2(p_placements,p_duration_days)
$function$;
revoke all on function public.merchant_ad_price_v2(text[],integer) from public,anon,authenticated;
grant execute on function public.merchant_ad_price_v2(text[],integer) to authenticated;
commit;
