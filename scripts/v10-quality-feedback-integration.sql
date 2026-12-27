\set ON_ERROR_STOP on
\ir ../supabase/v5/007_v10_remaining_integration.sql
\ir ../supabase/migrations/20261211023019_nargis_quality_feedback_v1.sql
-- Isolated harness stub for the project-wide session guard. Production provides
-- the real implementation in the earlier session-guard migration.
create or replace function nargis_private.require_active_session()
returns void language plpgsql security definer set search_path=''
as $test_guard$
begin
 if auth.uid() is null
    or coalesce(current_setting('nargis.test_session_active',true),'true') <> 'true' then
  raise exception 'active session required' using errcode='42501';
 end if;
end
$test_guard$;
-- The base V10 fixture omits this namespace; production creates it in an earlier
-- tracked migration. Create only the empty schema required by PR #264's functions.
create schema if not exists nargis_public_lookup;
-- The compact V10 fixture predates this production column; model it explicitly
-- so PR #264's real deleted-business lookup compiles against the same contract.
alter table public.businesses
  add column if not exists deleted_at timestamptz,
  add column if not exists admin_deleted_at timestamptz,
  add column if not exists paused boolean not null default false,
  add column if not exists admin_paused boolean not null default false,
  add column if not exists admin_paused_until timestamptz;
-- The compact fixture also omits two related production tables guarded by PR #264.
create table if not exists public.ad_campaigns_v1 (
  id uuid primary key default gen_random_uuid(),
  business_id uuid
);
create table if not exists public.listing_photos_v5 (
  id uuid primary key default gen_random_uuid(),
  catalog_id uuid,
  offer_id uuid
);
create table if not exists public.app_sections (
  id uuid primary key default gen_random_uuid(),
  is_enabled boolean not null default true
);
create table if not exists public.business_directory_sections (
  business_id uuid not null,
  section_id uuid not null
);
-- Apply the actual PR #264 migration before PR #266. The workflow fetches this
-- exact migration from feat/merchant-terms-acceptance-v1 into the isolated checkout.
\ir ../supabase/migrations/20261227160000_nargis_merchant_terms_acceptance_v1.sql
\ir ../supabase/migrations/20261227190000_nargis_rating_privacy_reports_v1.sql
begin;
do $feedback_contract$begin
 if (select provolatile from pg_proc where oid='public.business_rating_feedback(uuid,integer)'::regprocedure)<>'s' then raise exception 'feedback RPC must be STABLE'; end if;
 if (select prosecdef from pg_proc where oid='public.business_rating_feedback(uuid,integer)'::regprocedure) then raise exception 'feedback RPC wrapper must remain SECURITY INVOKER'; end if;
 if (select provolatile from pg_proc where oid='public.business_rating_quality_metrics(uuid)'::regprocedure)<>'s' then raise exception 'quality metrics RPC must be STABLE'; end if;
 if (select prosecdef from pg_proc where oid='public.business_rating_quality_metrics(uuid)'::regprocedure) then raise exception 'quality metrics RPC wrapper must remain SECURITY INVOKER'; end if;
end $feedback_contract$;
do $session_guard_tests$
declare
 v_signature text;
begin
 foreach v_signature in array array[
  'nargis_private.report_business_rating(uuid,uuid,text)',
  'nargis_private.admin_business_rating_reports(uuid,integer)',
  'nargis_private.resolve_business_rating_report(uuid,text)'
 ]
 loop
  if not (select prosecdef from pg_proc where oid=to_regprocedure(v_signature)) then
   raise exception 'rating report implementation must remain SECURITY DEFINER: %',v_signature;
  end if;
  if position('PERFORM nargis_private.require_active_session();' in pg_get_functiondef(to_regprocedure(v_signature)))=0 then
   raise exception 'rating report implementation lacks active-session guard: %',v_signature;
  end if;
 end loop;
end
$session_guard_tests$;
insert into auth.users(id,email,email_confirmed_at) values
 ('20000000-0000-4000-8000-000000000001','quality-admin@example.invalid',now()),
 ('20000000-0000-4000-8000-000000000002','quality-owner@example.invalid',now()),
 ('20000000-0000-4000-8000-000000000003','quality-resident@example.invalid',now()),
 ('20000000-0000-4000-8000-000000000004','quality-outsider@example.invalid',now()),
 ('20000000-0000-4000-8000-000000000005','quality-resident2@example.invalid',now());
insert into public.admin_members(user_id) values('20000000-0000-4000-8000-000000000001');
insert into public.businesses(id,owner_id,name,description,category_id,area_id,public_phone,contact_consent,status)
values('20000000-0000-4000-8000-000000000010','20000000-0000-4000-8000-000000000002','نشاط جودة اختباري','وصف نشاط اختباري','shops','n1','01012345678',true,'approved');
set role authenticated;
-- Simulate revoked/no-active sessions. All three private callees must stop at
-- the shared guard before ownership/admin checks or any private data access.
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000002',false);
select set_config('nargis.test_session_active','false',false);
do $revoked_session_tests$
begin
 begin
  perform public.report_business_rating('20000000-0000-4000-8000-000000000010','20000000-0000-4000-8000-000000000003','بلاغ اختباري');
  raise exception 'report RPC accepted a revoked session';
 exception when insufficient_privilege then null; end;
 begin
  perform * from public.admin_business_rating_reports(null,0);
  raise exception 'admin queue accepted a revoked session';
 exception when insufficient_privilege then null; end;
 begin
  perform public.resolve_business_rating_report('20000000-0000-4000-8000-000000000099','dismiss');
  raise exception 'report resolution accepted a revoked session';
 exception when insufficient_privilege then null; end;
end
$revoked_session_tests$;
select set_config('nargis.test_session_active','true',false);
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000003',false);
select public.submit_business_rating('20000000-0000-4000-8000-000000000010',5,'');
do $$begin
 begin perform public.submit_business_rating('20000000-0000-4000-8000-000000000010',4,'تقييم مكرر'); raise exception 'duplicate rating was accepted';
 exception when unique_violation then null; end;
end$$;
do $$begin
 if exists(select 1 from public.business_rating_public_comments('20000000-0000-4000-8000-000000000010',20)) then raise exception 'private review leaked publicly'; end if;
end$$;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000002',false);
do $$begin
 if not exists(select 1 from public.business_rating_feedback('20000000-0000-4000-8000-000000000010',0) where reviewer_id='20000000-0000-4000-8000-000000000003' and stars=5 and reason='') then raise exception 'owner cannot read complete private feedback'; end if;
end$$;
select public.reply_business_rating('20000000-0000-4000-8000-000000000010','20000000-0000-4000-8000-000000000003','شكرًا لملاحظتك، نعمل على التحسين.');
do $$begin
 begin perform public.reply_business_rating('20000000-0000-4000-8000-000000000010','20000000-0000-4000-8000-000000000003','محاولة تعديل الرد'); raise exception 'second owner reply accepted';
 exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false);
 if (select count(*) from public.moderation_audit where entity_type='business_rating_reply')<>1 then raise exception 'owner reply audit missing or duplicated'; end if;
 perform set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000002',false);
end$$;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000005',false);
select public.submit_business_rating('20000000-0000-4000-8000-000000000010',4,'الخدمة تحتاج إلى تحسين سرعة التنفيذ');
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000002',false);
do $$begin
 if not exists(select 1 from public.business_rating_quality_metrics('20000000-0000-4000-8000-000000000010') where total_reviews=2 and average_stars=4.5 and low_reviews=0 and pending_comments=1 and approved_comments=0) then raise exception 'owner quality metrics are incorrect'; end if;
end$$;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false);
do $$begin
 if (select count(*) from public.business_rating_feedback(null,0))<>2 then raise exception 'admin cannot read all private quality feedback'; end if;
 if not exists(select 1 from public.business_rating_quality_metrics(null) where business_id='20000000-0000-4000-8000-000000000010' and total_reviews=2 and average_stars=4.5 and low_reviews=0 and pending_comments=1 and approved_comments=0) then raise exception 'admin quality metrics are incorrect'; end if;
end$$;
select public.moderate_business_rating('20000000-0000-4000-8000-000000000010','20000000-0000-4000-8000-000000000005','approved');
do $test$ begin
 if exists(select 1 from public.business_rating_public_comments('20000000-0000-4000-8000-000000000010',20)) then raise exception 'approved comments must remain private'; end if;
 if (select count(*) from public.moderation_audit where entity_type='business_rating')<>1 then raise exception 'moderation audit missing or duplicated'; end if;
end $test$;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000002',false);
select public.report_business_rating('20000000-0000-4000-8000-000000000010','20000000-0000-4000-8000-000000000003','التقييم لا يعكس تجربة العميل الفعلية');
select public.report_business_rating('20000000-0000-4000-8000-000000000010','20000000-0000-4000-8000-000000000005','التعليق يتضمن ادعاء غير صحيح عن الخدمة');
do $test$ begin
 begin perform public.report_business_rating('20000000-0000-4000-8000-000000000010','20000000-0000-4000-8000-000000000005','بلاغ مكرر'); raise exception 'duplicate rating report accepted';
 exception when unique_violation then null; end;
end $test$;
do $test$ begin
 begin perform * from public.admin_business_rating_reports(null,0); raise exception 'business owner read admin report queue';
 exception when insufficient_privilege then null; end;
 begin perform 1 from nargis_private.business_rating_reports; raise exception 'business owner read private report table directly';
 exception when insufficient_privilege then null; end;
end $test$;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false);
reset role;
-- Exercise the real PR #264 policy after its grace period, not a stub.
update nargis_private.merchant_terms_versions
set effective_at = now() - interval '15 days', grace_period_days = 14
where version = '2026-12-27-v1';
set role anon;
do $terms_expired$
begin
 if exists(select 1 from public.businesses where id='20000000-0000-4000-8000-000000000010') then
  raise exception 'unaccepted merchant remained publicly visible after the real grace period';
 end if;
 if exists(select 1 from public.business_rating_summaries(array['20000000-0000-4000-8000-000000000010'::uuid])) then
  raise exception 'batch rating aggregate ignored real merchant-terms visibility';
 end if;
 if exists(select 1 from public.business_rating_summary('20000000-0000-4000-8000-000000000010')) then
  raise exception 'single rating aggregate ignored real merchant-terms visibility';
 end if;
end
$terms_expired$;
reset role;
-- Seed the real acceptance row as the isolated database owner, then verify that
-- public business/rating visibility returns while written comments stay private.
insert into nargis_private.merchant_terms_acceptances(user_id, terms_version)
values ('20000000-0000-4000-8000-000000000002','2026-12-27-v1');
set role anon;
do $terms_accepted$
begin
 if not exists(select 1 from public.businesses where id='20000000-0000-4000-8000-000000000010') then
  raise exception 'accepted merchant did not become publicly visible';
 end if;
 if not exists(select 1 from public.business_rating_summary('20000000-0000-4000-8000-000000000010')) then
  raise exception 'accepted merchant rating aggregate did not become publicly visible';
 end if;
 if exists(select 1 from public.business_rating_public_comments('20000000-0000-4000-8000-000000000010',20)) then
  raise exception 'merchant acceptance exposed written rating comments';
 end if;
end
$terms_accepted$;
reset role;
set role authenticated;
do $test$ declare v_hide uuid; v_delete uuid; begin
 if (select count(*) from public.admin_business_rating_reports(null,0))<>2 then raise exception 'admin cannot read rating reports'; end if;
 select report_id into v_hide from public.admin_business_rating_reports(null,0) where reviewer_id='20000000-0000-4000-8000-000000000003';
 select report_id into v_delete from public.admin_business_rating_reports(null,0) where reviewer_id='20000000-0000-4000-8000-000000000005';
 perform public.resolve_business_rating_report(v_hide,'hide');
 if not exists(select 1 from public.business_rating_summaries(array['20000000-0000-4000-8000-000000000010'::uuid]) where rating_count=1 and average_stars=4.0) then raise exception 'hidden rating remained in public batch aggregate'; end if;
 if not exists(select 1 from public.business_rating_summary('20000000-0000-4000-8000-000000000010') where rating_count=1 and average_stars=4.0) then raise exception 'hidden rating remained in public single aggregate'; end if;
 perform public.resolve_business_rating_report(v_delete,'delete');
 if not exists(select 1 from public.business_rating_summaries(array['20000000-0000-4000-8000-000000000010'::uuid]) where rating_count=0) then raise exception 'deleted rating remains in public batch aggregate'; end if;
 if not exists(select 1 from public.business_rating_summary('20000000-0000-4000-8000-000000000010') where rating_count=0) then raise exception 'deleted rating remains in public single aggregate'; end if;
 if exists(select 1 from public.business_rating_public_comments('20000000-0000-4000-8000-000000000010',20)) then raise exception 'written comments must never be public'; end if;
 if not exists(select 1 from public.business_rating_feedback(null,0) where business_id='20000000-0000-4000-8000-000000000010' and reviewer_id='20000000-0000-4000-8000-000000000003' and public_status='private') then raise exception 'admin hide action removed private feedback'; end if;
 if exists(select 1 from public.business_rating_feedback(null,0) where business_id='20000000-0000-4000-8000-000000000010' and reviewer_id='20000000-0000-4000-8000-000000000005') then raise exception 'admin delete action did not delete rating'; end if;
 if (select count(*) from public.admin_business_rating_reports(null,0) where status='resolved')<>2 then raise exception 'report resolution history missing'; end if;
 if not exists(select 1 from public.admin_business_rating_reports(null,0) where report_id=v_hide and resolution_action='hide') then raise exception 'hide decision missing from report history'; end if;
 if not exists(select 1 from public.admin_business_rating_reports(null,0) where report_id=v_delete and resolution_action='delete') then raise exception 'delete decision missing from report history'; end if;
 if (select count(*) from public.moderation_audit where entity_type='business_rating_report')<>2 then raise exception 'rating report audit missing'; end if;
end $test$;
reset role;
set role anon;
do $$begin
 if exists(select 1 from public.business_rating_public_comments('20000000-0000-4000-8000-000000000010',20)) then raise exception 'written comments leaked to anon'; end if;
 begin perform * from nargis_rating_internal.business_rating_public_comments('20000000-0000-4000-8000-000000000010',20); raise exception 'anonymous caller executed private comment function';
 exception when insufficient_privilege then null; end;
 begin perform public.report_business_rating('20000000-0000-4000-8000-000000000010','20000000-0000-4000-8000-000000000003','anonymous report'); raise exception 'anonymous rating report was allowed';
 exception when insufficient_privilege then null; end;
 begin perform * from public.admin_business_rating_reports(null,0); raise exception 'anonymous report queue was allowed';
 exception when insufficient_privilege then null; end;
 begin perform * from public.business_rating_quality_metrics('20000000-0000-4000-8000-000000000010'); raise exception 'anonymous quality metrics were allowed';
 exception when insufficient_privilege then null; end;
 begin perform public.reply_business_rating('20000000-0000-4000-8000-000000000010','20000000-0000-4000-8000-000000000005','anonymous reply'); raise exception 'anonymous reply was allowed';
 exception when insufficient_privilege then null; end;
 begin perform public.moderate_business_rating('20000000-0000-4000-8000-000000000010','20000000-0000-4000-8000-000000000005','rejected'); raise exception 'anonymous moderation was allowed';
 exception when insufficient_privilege then null; end;
end$$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000004',false);
do $test$ begin
 begin perform * from public.business_rating_feedback('20000000-0000-4000-8000-000000000010',0); raise exception 'outsider read private feedback';
 exception when insufficient_privilege then null; end;
 begin perform * from public.business_rating_quality_metrics('20000000-0000-4000-8000-000000000010'); raise exception 'outsider read private quality metrics';
 exception when insufficient_privilege then null; end;
 begin perform public.report_business_rating('20000000-0000-4000-8000-000000000010','20000000-0000-4000-8000-000000000003','outsider report'); raise exception 'outsider reported a rating';
 exception when insufficient_privilege then null; end;
 begin perform * from public.admin_business_rating_reports(null,0); raise exception 'outsider read admin report queue';
 exception when insufficient_privilege then null; end;
end $test$;
reset role;
rollback;
\echo 'PASS quality feedback: optional rating, duplicate denial, private-by-default comment, owner immutable reply, private comments, merchant-only reports, admin moderation, outsider isolation'
