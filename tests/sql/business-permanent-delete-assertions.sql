\set ON_ERROR_STOP on
begin;

do $$ begin
 if not has_function_privilege('authenticated','public.delete_business_permanently_v1(uuid,text,text,bigint)','EXECUTE') then raise exception 'authenticated role cannot execute guarded RPC'; end if;
 if has_function_privilege('anon','public.delete_business_permanently_v1(uuid,text,text,bigint)','EXECUTE') then raise exception 'anon role can execute guarded RPC'; end if;
 if has_table_privilege('authenticated','nargis_private.business_deletion_audit','SELECT') then raise exception 'authenticated role can read private deletion audit'; end if;
 if has_table_privilege('authenticated','nargis_private.business_deletion_audit','INSERT') then raise exception 'authenticated role can write private deletion audit'; end if;
 if has_table_privilege('authenticated','public.businesses','DELETE') then raise exception 'authenticated role can bypass the guarded delete RPC'; end if;
end $$;

create or replace function pg_temp.set_actor(p_user uuid,p_admin boolean default false)
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub',p_user::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('session_id','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')::text,true);
  perform set_config('nargis.test_admin',case when p_admin then 'true' else 'false' end,true);
end $$;

select pg_temp.set_actor('10000000-0000-4000-8000-000000000001',false);

insert into auth.users(id) values
 ('10000000-0000-4000-8000-000000000001'),
 ('10000000-0000-4000-8000-000000000002'),
 ('10000000-0000-4000-8000-000000000003'),
 ('10000000-0000-4000-8000-000000000004');

insert into public.businesses(id,owner_id,name,status,paused,review_revision) values
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','نشاط تجريبي','approved',false,7),
 ('20000000-0000-4000-8000-000000000010','10000000-0000-4000-8000-000000000001','نشاط آخر يبقى','approved',false,2),
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','نشاط طلب إعلان','approved',false,1),
 ('20000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','نشاط دفعة معلقة','approved',false,1),
 ('20000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000001','نشاط حجز قائم','approved',false,1),
 ('20000000-0000-4000-8000-000000000005','10000000-0000-4000-8000-000000000001','نشاط إعلان مرتبط','approved',false,1),
 ('20000000-0000-4000-8000-000000000006','10000000-0000-4000-8000-000000000001','نشاط مكافأة','approved',false,1),
 ('20000000-0000-4000-8000-000000000007','10000000-0000-4000-8000-000000000004','نشاط محمي','approved',false,1),
 ('20000000-0000-4000-8000-000000000008','10000000-0000-4000-8000-000000000001','نشاط ارتباط إضافي','approved',false,1),
 ('20000000-0000-4000-8000-000000000009','10000000-0000-4000-8000-000000000001','نشاط إداري','approved',false,3),
 ('20000000-0000-4000-8000-000000000011','10000000-0000-4000-8000-000000000004','نشاط مسموح للمشرف','approved',false,1),
 ('20000000-0000-4000-8000-000000000012','10000000-0000-4000-8000-000000000002','نشاط مملوك للمشرف','approved',false,1);

insert into public.catalog_items(id,business_id,name) values
 ('50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','منتج مؤقت');
insert into public.offers(id,business_id,title) values
 ('60000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','عرض مؤقت');
insert into public.reports(id,reporter_id,business_id,reason,status)
values ('71000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','بلاغ عن النشاط يحتاج مراجعة','pending');
insert into public.reports(id,reporter_id,offer_id,reason,status)
values ('71000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','بلاغ عن العرض يحتاج مراجعة','pending');
insert into public.reports(id,reporter_id,catalog_id,reason,status)
values ('71000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','بلاغ عن المنتج يحتاج مراجعة','pending');
insert into public.listing_photos_v5(id,catalog_id,offer_id) values
 ('61000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001',null),
 ('61000000-0000-4000-8000-000000000002',null,'60000000-0000-4000-8000-000000000001');
insert into public.entity_photos(id,business_id,image_b64) values
 ('62000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','aW1hZ2U=');
insert into public.business_availability values ('63000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001');
insert into public.business_directory_sections values ('64000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001');
insert into public.business_events values ('65000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001');
insert into public.business_verifications values ('66000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001');
insert into public.favorites values ('67000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001');
insert into public.group_campaigns values ('68000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001');
insert into public.loyalty_programs values ('69000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001');
insert into public.request_replies values ('6b000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001');
insert into public.verification_details values ('6c000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001');
insert into public.account_notices(recipient_id,entity_type,entity_id,new_status) values
 ('10000000-0000-4000-8000-000000000001','businesses','20000000-0000-4000-8000-000000000001','approved'),
 ('10000000-0000-4000-8000-000000000001','offers','60000000-0000-4000-8000-000000000001','approved'),
 ('10000000-0000-4000-8000-000000000001','catalog_items','50000000-0000-4000-8000-000000000001','approved'),
 ('10000000-0000-4000-8000-000000000001','request_replies','6b000000-0000-4000-8000-000000000001','approved'),
 ('10000000-0000-4000-8000-000000000001','entity_photos','62000000-0000-4000-8000-000000000001','approved');
insert into nargis_private.business_ratings values ('6d000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001');
insert into nargis_private.protected_business_control_allowlist values ('6e000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001');

insert into nargis_private.admin_control_audit(actor_id,target_type,target_id,action,reason,before_state,after_state)
values ('10000000-0000-4000-8000-000000000002','business','20000000-0000-4000-8000-000000000001','business_soft_delete','سبب قديم يحتوي تفاصيل النشاط','{}','{}');

insert into nargis_private.business_taxonomy_review_queue
(review_id,business_id,issue_type,confidence,rationale,state,snapshot_revision)
values ('70000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','category','high','بيانات داخلية للنشاط','pending',7);
insert into nargis_private.business_taxonomy_admin_change_audit(review_id,business_id,actor_id,reason)
values ('70000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','سبب مراجعة يتضمن تفاصيل');
insert into nargis_private.business_taxonomy_review_audit(review_id,business_id,reviewer_id,decision,reason)
values ('70000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','approved','سبب مراجعة يتضمن تفاصيل');
insert into nargis_private.catalog_item_admin_archive_audit(catalog_item_id,business_id,action,reason,previous_status,new_status,previous_available,new_available)
values ('50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','archive','سبب يحتوي على تفاصيل المنتج','approved','archived',true,false);
insert into nargis_private.catalog_item_auto_review_audit(catalog_item_id,business_id,decision,reason_code,reason,engine_version)
values ('50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','reject','unsafe','وصف منتج حساس','test-v1');

insert into public.ad_campaigns_v1
(id,business_id,title,target_kind,target_value,enabled,approval_status,payment_status,lifecycle_status,placements,topics,keywords,areas,paused_at,paused_by,pause_reason)
values ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','اسم حملة النشاط','business','20000000-0000-4000-8000-000000000001',true,'approved','confirmed','active',array['A02'],array['food'],array['business-keyword'],array['n1'],now(),'10000000-0000-4000-8000-000000000002','سبب إيقاف خاص بالنشاط');
insert into public.ad_merchant_requests_v2
(id,business_id,campaign_id,status,title,placements,creative_b64,creative_type,transfer_number,proof_type,proof_b64,total_amount,decided_at)
values ('40000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','approved','اسم الإعلان',array['A02'],'Y3JlYXRpdmU=','image/png','01012345678','image/png','cHJvb2Y=',500,now());
insert into public.ad_merchant_requests_v2
(id,business_id,status,title,placements,creative_b64,creative_type,transfer_number,proof_type,proof_b64,total_amount,rejection_reason)
values ('40000000-0000-4000-8000-000000000010','20000000-0000-4000-8000-000000000001','rejected','إعلان مرفوض',array['A02'],'Y3JlYXRpdmU=','image/png','01012345678','image/png','cHJvb2Y=',250,'سبب رفض يتضمن تفاصيل النشاط');
insert into public.ad_requests_v1(id,business_id,campaign_id,status)
values ('41000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',null,'rejected');
insert into public.ad_bookings_v1(campaign_id,agreed_amount,received_amount,currency,status,confirmed_at)
values ('30000000-0000-4000-8000-000000000001',500,500,'EGP','confirmed',now());
insert into public.ad_daily_stats_v1(campaign_id,placement_id,day,impressions,clicks)
values ('30000000-0000-4000-8000-000000000001','home','2026-12-25',12,3);
insert into public.ad_creatives_v1(id,campaign_id,media_type,media_b64)
values ('42000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','image/png','Y3JlYXRpdmU=');
insert into nargis_ads_private.event_receipts_v1(campaign_id,day,placement_id,session_nonce,event)
values ('30000000-0000-4000-8000-000000000001','2026-12-25','home','43000000-0000-4000-8000-000000000001','click');

create table public.hard_delete_restrict_fixture(
  business_id uuid not null references public.businesses(id) on delete restrict
);
insert into public.hard_delete_restrict_fixture values ('20000000-0000-4000-8000-000000000008');

-- The owner cannot delete another merchant's activity.
select pg_temp.set_actor('10000000-0000-4000-8000-000000000003',false);
do $$ declare r jsonb; begin
  r:=public.delete_business_permanently_v1('20000000-0000-4000-8000-000000000001','نشاط تجريبي',null,7);
  if r->>'state'<>'unauthorized' then raise exception 'expected unauthorized, got %',r; end if;
end $$;

-- Exact-name and optimistic-revision confirmation are enforced by the server.
select pg_temp.set_actor('10000000-0000-4000-8000-000000000001',false);
do $$ declare r jsonb; begin
  r:=public.delete_business_permanently_v1('20000000-0000-4000-8000-000000000001','اسم خاطئ',null,7);
  if r->>'state'<>'name_mismatch' then raise exception 'expected name_mismatch, got %',r; end if;
  r:=public.delete_business_permanently_v1('20000000-0000-4000-8000-000000000001','نشاط تجريبي',null,6);
  if r->>'state'<>'stale' then raise exception 'expected stale, got %',r; end if;
end $$;

-- A paid campaign is detached and cancelled, its private media is removed, and
-- its financial booking/statistics remain. The business and ordinary child data are deleted.
do $$ declare r jsonb; begin
  r:=public.delete_business_permanently_v1('20000000-0000-4000-8000-000000000001','نشاط تجريبي',null,7);
  if r->>'state'<>'deleted' then raise exception 'expected deleted, got %',r; end if;
  if coalesce(current_setting('nargis.ads_lifecycle_action',true),'')<>'' then raise exception 'privileged campaign action leaked beyond deletion'; end if;
end $$;

do $$ begin
  if exists(select 1 from public.businesses where id='20000000-0000-4000-8000-000000000001') then raise exception 'business row survived'; end if;
  if not exists(select 1 from public.businesses where id='20000000-0000-4000-8000-000000000010') then raise exception 'unrelated business was changed'; end if;
  if exists(select 1 from public.catalog_items where business_id='20000000-0000-4000-8000-000000000001') then raise exception 'catalog item survived'; end if;
  if exists(select 1 from public.offers where business_id='20000000-0000-4000-8000-000000000001') then raise exception 'offer survived'; end if;
  if exists(select 1 from public.entity_photos where business_id='20000000-0000-4000-8000-000000000001') then raise exception 'entity photo survived'; end if;
  if (select count(*) from public.reports where id in ('71000000-0000-4000-8000-000000000001','71000000-0000-4000-8000-000000000002','71000000-0000-4000-8000-000000000003') and status='resolved' and business_id is null and offer_id is null and catalog_id is null and post_id is null and review_reason is null and review_revision=2)=3 then null; else raise exception 'moderation reports were not retained and detached'; end if;
  if exists(select 1 from public.account_notices where entity_type in ('businesses','offers','catalog_items','request_replies','entity_photos') and (entity_id in ('20000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','6b000000-0000-4000-8000-000000000001','62000000-0000-4000-8000-000000000001'))) then raise exception 'stale activity notices survived'; end if;
  if (select count(*) from public.account_notices where entity_type='reports' and entity_id in ('71000000-0000-4000-8000-000000000001','71000000-0000-4000-8000-000000000002','71000000-0000-4000-8000-000000000003') and new_status='resolved')<>3 then raise exception 'reporter notices were not created'; end if;
  if (select count(*) from public.moderation_audit where entity_type='reports' and entity_id in ('71000000-0000-4000-8000-000000000001','71000000-0000-4000-8000-000000000002','71000000-0000-4000-8000-000000000003') and previous_status='pending' and new_status='resolved')<>3 then raise exception 'report moderation audit was not recorded'; end if;
  if exists(select 1 from public.listing_photos_v5 where id in ('61000000-0000-4000-8000-000000000001','61000000-0000-4000-8000-000000000002')) then raise exception 'listing photo survived'; end if;
  if not exists(select 1 from public.ad_campaigns_v1 where id='30000000-0000-4000-8000-000000000001' and business_id is null and title='حملة لنشاط محذوف' and target_kind='external' and target_value='https://deleted.invalid/' and not enabled and lifecycle_status='cancelled' and cardinality(placements)=1 and placements[1]='A01' and cardinality(topics)=0 and cardinality(keywords)=0 and cardinality(areas)=1 and areas[1]='all' and paused_at is null and paused_by is null and pause_reason is null) then raise exception 'campaign ledger was not detached and cancelled'; end if;
  if not exists(select 1 from public.ad_merchant_requests_v2 where id='40000000-0000-4000-8000-000000000001' and business_id is null and creative_b64 is null and proof_b64 is null and transfer_number is null and cardinality(placements)=1 and placements[1]='A01' and title='سجل إعلان لنشاط محذوف') then raise exception 'ad request was not redacted'; end if;
  if not exists(select 1 from public.ad_merchant_requests_v2 where id='40000000-0000-4000-8000-000000000010' and business_id is null and rejection_reason='تم حذف النشاط نهائيًا' and creative_b64 is null) then raise exception 'rejected ad request was not safely redacted'; end if;
  if not exists(select 1 from public.ad_bookings_v1 where campaign_id='30000000-0000-4000-8000-000000000001' and status='confirmed' and received_amount=500) then raise exception 'paid booking ledger was lost'; end if;
  if not exists(select 1 from public.ad_daily_stats_v1 where campaign_id='30000000-0000-4000-8000-000000000001' and impressions=12) then raise exception 'aggregate ad stats were lost'; end if;
  if exists(select 1 from public.ad_creatives_v1 where campaign_id='30000000-0000-4000-8000-000000000001') then raise exception 'ad creative survived'; end if;
  if exists(select 1 from nargis_ads_private.event_receipts_v1 where campaign_id='30000000-0000-4000-8000-000000000001') then raise exception 'event-level session receipt survived'; end if;
  if exists(select 1 from public.ad_requests_v1 where id='41000000-0000-4000-8000-000000000001') then raise exception 'unlinked ad request did not cascade'; end if;
  if not exists(select 1 from nargis_private.business_taxonomy_review_queue where review_id='70000000-0000-4000-8000-000000000001' and business_id is null and rationale='تم حذف النشاط نهائيًا' and state='deferred' and reviewed_at is not null and reviewed_by is null) then raise exception 'taxonomy queue was not detached/redacted/deferred'; end if;
  if not exists(select 1 from nargis_private.business_taxonomy_admin_change_audit where review_id='70000000-0000-4000-8000-000000000001' and business_id is null and reason='تم حذف النشاط نهائيًا') then raise exception 'taxonomy admin audit was not retained safely'; end if;
  if not exists(select 1 from nargis_private.business_taxonomy_review_audit where review_id='70000000-0000-4000-8000-000000000001' and business_id is null and reason='تم حذف النشاط نهائيًا') then raise exception 'taxonomy review audit was not retained safely'; end if;
  if not exists(select 1 from nargis_private.catalog_item_admin_archive_audit where business_id is null and catalog_item_id is null and reason='تم حذف النشاط نهائيًا') then raise exception 'catalog admin audit was not scrubbed'; end if;
  if not exists(select 1 from nargis_private.catalog_item_auto_review_audit where business_id is null and catalog_item_id is null and reason is null) then raise exception 'catalog auto-review audit was not scrubbed'; end if;
  if not exists(select 1 from nargis_private.business_deletion_audit where business_id='20000000-0000-4000-8000-000000000001' and actor_role='merchant' and reason is null) then raise exception 'merchant deletion audit missing'; end if;
  if not exists(select 1 from nargis_private.admin_control_audit where target_id='20000000-0000-4000-8000-000000000001' and action='business_soft_delete' and reason='تم حذف النشاط نهائيًا') then raise exception 'old admin reason was not scrubbed'; end if;
  if not exists(select 1 from nargis_private.admin_control_audit where target_id='20000000-0000-4000-8000-000000000001' and action='business_hard_delete' and reason='حذف نهائي بطلب صاحب النشاط') then raise exception 'merchant hard deletion is missing from admin audit'; end if;
end $$;

-- Every unresolved ad or award obligation fails closed without deleting the business.
insert into public.ad_merchant_requests_v2(id,business_id,status,title,creative_b64,creative_type,transfer_number,proof_type,proof_b64)
values ('40000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','pending','طلب معلق','YQ==','image/png','01012345678','image/png','Yg==');
do $$ declare r jsonb; begin
 r:=public.delete_business_permanently_v1('20000000-0000-4000-8000-000000000002','نشاط طلب إعلان',null,1);
 if r->>'state'<>'blocked_pending_ads' then raise exception 'expected blocked_pending_ads, got %',r; end if;
 if not exists(select 1 from public.businesses where id='20000000-0000-4000-8000-000000000002') then raise exception 'pending ad request business was deleted'; end if;
end $$;

insert into public.ad_campaigns_v1(id,business_id,title,target_kind,target_value,payment_status,lifecycle_status)
values ('30000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000003','دفعة معلقة','business','20000000-0000-4000-8000-000000000003','pending','active');
do $$ declare r jsonb; begin
 r:=public.delete_business_permanently_v1('20000000-0000-4000-8000-000000000003','نشاط دفعة معلقة',null,1);
 if r->>'state'<>'blocked_pending_payment' then raise exception 'expected blocked_pending_payment, got %',r; end if;
end $$;

insert into public.ad_campaigns_v1(id,business_id,title,target_kind,target_value,payment_status,lifecycle_status)
values ('30000000-0000-4000-8000-000000000004','20000000-0000-4000-8000-000000000004','حجز قائم','business','20000000-0000-4000-8000-000000000004','confirmed','active');
insert into public.ad_bookings_v1(campaign_id,agreed_amount,received_amount,status)
values ('30000000-0000-4000-8000-000000000004',100,0,'reserved');
do $$ declare r jsonb; begin
 r:=public.delete_business_permanently_v1('20000000-0000-4000-8000-000000000004','نشاط حجز قائم',null,1);
 if r->>'state'<>'blocked_pending_booking' then raise exception 'expected blocked_pending_booking, got %',r; end if;
end $$;

insert into public.ad_campaigns_v1(id,business_id,title,target_kind,target_value,payment_status,lifecycle_status)
values ('30000000-0000-4000-8000-000000000005','20000000-0000-4000-8000-000000000005','طلب مرتبط','business','20000000-0000-4000-8000-000000000005','confirmed','active');
insert into public.ad_requests_v1(id,business_id,campaign_id,status)
values ('41000000-0000-4000-8000-000000000005','20000000-0000-4000-8000-000000000005','30000000-0000-4000-8000-000000000005','linked');
do $$ declare r jsonb; begin
 r:=public.delete_business_permanently_v1('20000000-0000-4000-8000-000000000005','نشاط إعلان مرتبط',null,1);
 if r->>'state'<>'blocked_linked_ad_request' then raise exception 'expected blocked_linked_ad_request, got %',r; end if;
end $$;

insert into public.ad_campaigns_v1(id,business_id,title,target_kind,target_value,payment_status,lifecycle_status)
values ('30000000-0000-4000-8000-000000000006','20000000-0000-4000-8000-000000000006','مكافأة','business','20000000-0000-4000-8000-000000000006','confirmed','active');
insert into public.ad_requests_v1(id,business_id,campaign_id,status)
values ('41000000-0000-4000-8000-000000000006','20000000-0000-4000-8000-000000000006','30000000-0000-4000-8000-000000000006','linked');
insert into nargis_growth_private.trial_awards_v2(request_id,campaign_id,business_id,requester_id)
values ('41000000-0000-4000-8000-000000000006','30000000-0000-4000-8000-000000000006','20000000-0000-4000-8000-000000000006','10000000-0000-4000-8000-000000000001');
do $$ declare r jsonb; begin
 r:=public.delete_business_permanently_v1('20000000-0000-4000-8000-000000000006','نشاط مكافأة',null,1);
 if r->>'state'<>'blocked_trial_award' then raise exception 'expected blocked_trial_award, got %',r; end if;
end $$;

insert into nargis_private.owner_invitation(claimed_by) values ('10000000-0000-4000-8000-000000000004');
select pg_temp.set_actor('10000000-0000-4000-8000-000000000004',false);
do $$ declare r jsonb; begin
 r:=public.delete_business_permanently_v1('20000000-0000-4000-8000-000000000007','نشاط محمي',null,1);
 if r->>'state'<>'protected_owner' then raise exception 'expected protected_owner, got %',r; end if;
end $$;

-- A protected owner can only remove an activity explicitly allowlisted by control.
insert into nargis_private.protected_business_control_allowlist(id,business_id)
values ('6f000000-0000-4000-8000-000000000011','20000000-0000-4000-8000-000000000011');
select pg_temp.set_actor('10000000-0000-4000-8000-000000000004',false);
do $$ declare r jsonb; begin
 r:=public.delete_business_permanently_v1('20000000-0000-4000-8000-000000000011','نشاط مسموح للمشرف',null,1);
 if r->>'state'<>'deleted' then raise exception 'allowlisted protected activity should be deletable, got %',r; end if;
end $$;

select pg_temp.set_actor('10000000-0000-4000-8000-000000000001',false);
do $$ declare r jsonb; begin
 r:=public.delete_business_permanently_v1('20000000-0000-4000-8000-000000000008','نشاط ارتباط إضافي',null,1);
 if r->>'state'<>'blocked_dependency' then raise exception 'expected blocked_dependency, got %',r; end if;
 if not exists(select 1 from public.businesses where id='20000000-0000-4000-8000-000000000008') then raise exception 'blocked dependency business was deleted'; end if;
 if exists(select 1 from nargis_private.business_deletion_audit where business_id='20000000-0000-4000-8000-000000000008') then raise exception 'failed delete wrote audit row'; end if;
end $$;

-- A super-admin deleting their own merchant activity through the merchant flow
-- is still treated as the owner, so the merchant UI does not require an admin reason.
select pg_temp.set_actor('10000000-0000-4000-8000-000000000002',true);
do $$ declare r jsonb; begin
 r:=public.delete_business_permanently_v1('20000000-0000-4000-8000-000000000012','نشاط مملوك للمشرف',null,1);
 if r->>'state'<>'deleted' or r->>'actor_role'<>'merchant' then raise exception 'super-admin owner should use merchant flow, got %',r; end if;
 if not exists(select 1 from nargis_private.admin_control_audit where target_id='20000000-0000-4000-8000-000000000012' and action='business_hard_delete' and after_state->>'actor_role'='merchant') then raise exception 'super-admin owner deletion missing from admin audit as merchant'; end if;
end $$;

-- Super-admin deletion requires a reason and writes both private and admin audit records.
select pg_temp.set_actor('10000000-0000-4000-8000-000000000002',true);
do $$ declare r jsonb; begin
 r:=public.delete_business_permanently_v1('20000000-0000-4000-8000-000000000009','نشاط إداري',null,3);
 if r->>'state'<>'reason_required' then raise exception 'expected reason_required, got %',r; end if;
 r:=public.delete_business_permanently_v1('20000000-0000-4000-8000-000000000009','نشاط إداري','قرار إداري موثق',3);
 if r->>'state'<>'deleted' then raise exception 'expected admin deleted, got %',r; end if;
end $$;

do $$ begin
 if not exists(select 1 from nargis_private.business_deletion_audit where business_id='20000000-0000-4000-8000-000000000009' and actor_role='admin' and reason='قرار إداري موثق') then raise exception 'admin deletion audit missing'; end if;
 if not exists(select 1 from nargis_private.admin_control_audit where target_id='20000000-0000-4000-8000-000000000009' and action='business_hard_delete') then raise exception 'admin control audit missing'; end if;
 delete from auth.users where id='10000000-0000-4000-8000-000000000002';
 if not exists(select 1 from nargis_private.business_deletion_audit where business_id='20000000-0000-4000-8000-000000000009' and actor_role='admin' and actor_id is null) then raise exception 'account deletion was blocked or actor was not anonymized'; end if;
 if not exists(select 1 from nargis_private.business_deletion_audit where business_id='20000000-0000-4000-8000-000000000012' and actor_role='merchant' and actor_id is null) then raise exception 'super-admin owner audit was not anonymized'; end if;
 if not exists(select 1 from nargis_private.admin_control_audit where target_id='20000000-0000-4000-8000-000000000009' and action='business_hard_delete' and actor_id is null) then raise exception 'admin audit actor was not anonymized'; end if;
 if not exists(select 1 from nargis_private.admin_control_audit where target_id='20000000-0000-4000-8000-000000000012' and action='business_hard_delete' and actor_id is null) then raise exception 'merchant audit actor was not anonymized'; end if;
end $$;

rollback;
