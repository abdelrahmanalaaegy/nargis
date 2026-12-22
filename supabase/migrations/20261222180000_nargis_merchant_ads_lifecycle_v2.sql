-- Unified merchant advertising requests. Additive only: legacy requests and campaigns remain untouched.
begin;

create table public.ad_placement_pricing_v2 (
  placement_id text primary key references public.ad_placements_v1(id) on delete restrict,
  price_per_day numeric(12,2) not null default 0 check(price_per_day>=0),
  enabled boolean not null default false,
  rotation_mode text not null default 'exclusive' check(rotation_mode in ('exclusive','shared')),
  rotation_note text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.ad_placement_pricing_v2(placement_id,price_per_day,enabled,rotation_mode,rotation_note)
select p.id,0,(p.id<>'A06'),case when p.id in ('A01','A02','A03','A04','A05','A07','A08','A09','A10') then 'shared' else 'exclusive' end,
case when p.id in ('A01','A02','A03','A04','A05','A07','A08','A09','A10') then 'قد يتبادل الإعلان الظهور مع إعلانات أخرى حسب سياق العرض.' else 'ظهور غير دوّار.' end
from public.ad_placements_v1 p
on conflict (placement_id) do nothing;

create table public.ad_payment_settings_v2 (
  singleton boolean primary key default true check(singleton),
  wallet_number text not null default '',
  updated_at timestamptz not null default now()
);
insert into public.ad_payment_settings_v2(singleton,wallet_number) values(true,'') on conflict(singleton) do nothing;

create table public.ad_merchant_requests_v2 (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  business_id uuid not null references public.businesses(id) on delete restrict,
  idempotency_key uuid not null,
  title text not null check(char_length(btrim(title)) between 2 and 80),
  placements text[] not null check(cardinality(placements) between 1 and 9 and array_position(placements,null) is null and placements <@ array['A01','A02','A03','A04','A05','A07','A08','A09','A10']::text[]),
  duration_days integer not null check(duration_days between 1 and 90),
  total_amount numeric(12,2) not null check(total_amount>0),
  creative_type text not null check(creative_type in ('image/jpeg','image/png','image/webp')),
  creative_b64 text not null check(char_length(creative_b64) between 4 and 2000000 and creative_b64 ~ '^[A-Za-z0-9+/]+={0,2}$'),
  transfer_number text not null check(char_length(btrim(transfer_number)) between 6 and 30),
  proof_type text not null check(proof_type in ('image/jpeg','image/png','image/webp')),
  proof_b64 text not null check(char_length(proof_b64) between 4 and 2000000 and proof_b64 ~ '^[A-Za-z0-9+/]+={0,2}$'),
  status text not null default 'pending' check(status in ('pending','approved','rejected','expired')),
  rejection_reason text check(rejection_reason is null or char_length(rejection_reason)<=500),
  campaign_id uuid unique references public.ad_campaigns_v1(id) on delete restrict,
  decided_by uuid references auth.users(id) on delete restrict,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  unique(requester_id,idempotency_key),
  check((status='rejected' and length(btrim(coalesce(rejection_reason,'')))>0) or status<>'rejected'),
  check((status='approved' and campaign_id is not null and decided_at is not null) or status<>'approved')
);
create index ad_merchant_requests_owner_v2 on public.ad_merchant_requests_v2(requester_id,created_at desc);
create index ad_merchant_requests_queue_v2 on public.ad_merchant_requests_v2(status,created_at asc);

alter table public.ad_placement_pricing_v2 enable row level security;
alter table public.ad_payment_settings_v2 enable row level security;
alter table public.ad_merchant_requests_v2 enable row level security;
revoke all on public.ad_placement_pricing_v2,public.ad_payment_settings_v2,public.ad_merchant_requests_v2 from public,anon,authenticated;
-- All reads and writes pass through narrowly scoped SECURITY DEFINER RPCs.
grant usage on schema public to authenticated;

create or replace function nargis_ads_private.merchant_ad_form_v2()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); result jsonb;
begin
 if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
 select jsonb_build_object(
   'wallet_number',s.wallet_number,
   'placements',coalesce((select jsonb_agg(jsonb_build_object('id',p.placement_id,'name',case p.placement_id
     when 'A01' then 'أعلى الرئيسية' when 'A02' then 'بعد الأقسام' when 'A03' then 'قبل مجتمع النرجس'
     when 'A04' then 'أعلى نتائج البحث' when 'A05' then 'وسط نتائج البحث'
     when 'A07' then 'داخل الأقسام' when 'A08' then 'تفاصيل النشاط أو المنتج'
     when 'A09' then 'مجتمع النرجس' when 'A10' then 'مين عنده؟' else p.placement_id end,
     'price_per_day',p.price_per_day,'enabled',p.enabled,'rotation_mode',p.rotation_mode,'rotation_note',p.rotation_note)
     order by p.placement_id) from public.ad_placement_pricing_v2 p), '[]'::jsonb)
 ) into result
 from public.ad_payment_settings_v2 s where s.singleton=true;
 return coalesce(result,'{"wallet_number":"","placements":[]} '::jsonb);
end $$;

create or replace function public.merchant_ad_form_v2()
returns jsonb language sql stable security invoker set search_path='' as $$
 select nargis_ads_private.merchant_ad_form_v2()
$$;
revoke all on function nargis_ads_private.merchant_ad_form_v2() from public,anon,authenticated;
grant usage on schema nargis_ads_private to authenticated;
grant execute on function nargis_ads_private.merchant_ad_form_v2() to authenticated;
revoke all on function public.merchant_ad_form_v2() from public,anon,authenticated;
grant execute on function public.merchant_ad_form_v2() to authenticated;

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
    or not(p_placements <@ array['A01','A02','A03','A04','A05','A07','A08','A09','A10']::text[]) then raise exception 'invalid placements'; end if;
 if p_creative_type not in ('image/jpeg','image/png','image/webp') or p_creative_b64 is null or char_length(p_creative_b64) not between 4 and 2000000 or p_creative_b64 !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'invalid creative'; end if;
 if p_proof_type not in ('image/jpeg','image/png','image/webp') or p_proof_b64 is null or char_length(p_proof_b64) not between 4 and 2000000 or p_proof_b64 !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'invalid transfer proof'; end if;
 if p_transfer_number is null or char_length(btrim(p_transfer_number)) not between 6 and 30 then raise exception 'invalid transfer number'; end if;
 if not exists(select 1 from public.businesses b where b.id=p_business_id and b.owner_id=uid and b.status='approved' and not b.paused and b.deleted_at is null) then raise exception 'business unavailable' using errcode='42501'; end if;
 select coalesce(sum(p.price_per_day),0)*p_duration_days into amount
 from public.ad_placement_pricing_v2 p where p.placement_id=any(p_placements) and p.enabled;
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

create or replace function public.create_merchant_ad_request_v2(
 p_business_id uuid,p_idempotency_key uuid,p_title text,p_placements text[],p_duration_days integer,
 p_creative_type text,p_creative_b64 text,p_transfer_number text,p_proof_type text,p_proof_b64 text
) returns jsonb language sql security invoker set search_path='' as $$
 select nargis_ads_private.create_merchant_ad_request_v2(p_business_id,p_idempotency_key,p_title,p_placements,p_duration_days,p_creative_type,p_creative_b64,p_transfer_number,p_proof_type,p_proof_b64)
$$;
revoke all on function nargis_ads_private.create_merchant_ad_request_v2(uuid,uuid,text,text[],integer,text,text,text,text,text) from public,anon,authenticated;
grant execute on function nargis_ads_private.create_merchant_ad_request_v2(uuid,uuid,text,text[],integer,text,text,text,text,text) to authenticated;
revoke all on function public.create_merchant_ad_request_v2(uuid,uuid,text,text[],integer,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.create_merchant_ad_request_v2(uuid,uuid,text,text[],integer,text,text,text,text,text) to authenticated;

create or replace function nargis_ads_private.merchant_ad_requests_v2(p_admin boolean default false)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); rows jsonb;
begin
 if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
 if p_admin and not exists(select 1 from public.admin_members where user_id=uid) then raise exception 'admin required' using errcode='42501'; end if;
 select coalesce(jsonb_agg(jsonb_build_object(
   'id',r.id,'business_id',r.business_id,'business_name',b.name,'title',r.title,'placements',r.placements,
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

create or replace function nargis_ads_private.decide_merchant_ad_request_v2(p_id uuid,p_approve boolean,p_reason text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); r public.ad_merchant_requests_v2%rowtype; b public.businesses%rowtype;
 topics text[]; category_name text; subcategory_name text; activity_text text; start_time timestamptz:=now(); campaign uuid; end_time timestamptz;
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
end $$;
create or replace function public.decide_merchant_ad_request_v2(p_id uuid,p_approve boolean,p_reason text default null)
returns jsonb language sql security invoker set search_path='' as $$
 select nargis_ads_private.decide_merchant_ad_request_v2(p_id,p_approve,p_reason)
$$;
revoke all on function nargis_ads_private.decide_merchant_ad_request_v2(uuid,boolean,text) from public,anon,authenticated;
grant execute on function nargis_ads_private.decide_merchant_ad_request_v2(uuid,boolean,text) to authenticated;
revoke all on function public.decide_merchant_ad_request_v2(uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.decide_merchant_ad_request_v2(uuid,boolean,text) to authenticated;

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
  if pid not in ('A01','A02','A03','A04','A05','A07','A08','A09','A10') or price is null or price<0 or (v_enabled and price<=0) or price>999999 or mode not in ('exclusive','shared') or char_length(note)>250 then raise exception 'invalid placement configuration'; end if;
  update public.ad_placement_pricing_v2 set price_per_day=price,enabled=v_enabled,rotation_mode=mode,rotation_note=note,updated_at=now() where placement_id=pid;
  if not found then raise exception 'unknown placement'; end if;
 end loop;
 return true;
end $$;
create or replace function public.update_merchant_ad_settings_v2(p_wallet text,p_prices jsonb)
returns boolean language sql security invoker set search_path='' as $$
 select nargis_ads_private.update_merchant_ad_settings_v2(p_wallet,p_prices)
$$;
revoke all on function nargis_ads_private.update_merchant_ad_settings_v2(text,jsonb) from public,anon,authenticated;
grant execute on function nargis_ads_private.update_merchant_ad_settings_v2(text,jsonb) to authenticated;
revoke all on function public.update_merchant_ad_settings_v2(text,jsonb) from public,anon,authenticated;
grant execute on function public.update_merchant_ad_settings_v2(text,jsonb) to authenticated;

commit;
