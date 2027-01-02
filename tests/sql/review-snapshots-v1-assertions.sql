\set ON_ERROR_STOP on
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
insert into public.businesses(id,owner_id,name,description,status)
values('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001','Snapshot Shop','First version','pending');
update public.businesses set description='Second version',review_revision=2
where id='10000000-0000-0000-0000-000000000001';
insert into public.catalog_items(id,business_id,name,description,status)
values('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Snapshot Item','Pending item','pending');
insert into public.offers(id,business_id,title,description,status)
values('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Snapshot Offer','Pending offer','pending');
insert into public.entity_photos(business_id,photo_kind,image_b64,status)
values('10000000-0000-0000-0000-000000000001','cover','UklGR'||repeat('A',20),'pending');
insert into public.listing_photos_v5(catalog_id,image_b64,status)
values('20000000-0000-0000-0000-000000000001','UklGR'||repeat('B',20),'pending');
do $snapshot_assertions$
declare v_count integer; v_data jsonb; v_images jsonb;
begin
 select count(*) into v_count from public.moderation_review_snapshots_v1;
 if v_count<6 then raise exception 'expected business revisions and all pending entity/photo snapshots, got %',v_count; end if;
 select after_data into v_data from public.moderation_review_snapshots_v1
 where entity_type='businesses' and entity_id='10000000-0000-0000-0000-000000000001' and review_revision=2;
 if v_data->>'description'<>'Second version' then raise exception 'snapshot did not retain exact submitted business revision'; end if;
 select after_images into v_images from public.moderation_review_snapshots_v1
 where entity_type='entity_photos' and entity_id=(select id from public.entity_photos limit 1);
 if jsonb_array_length(v_images)<>1 or v_images->0->>'image_b64'<>'UklGR'||repeat('A',20) then
   raise exception 'entity photo snapshot did not preserve the exact submitted image bytes';
 end if;
 update public.businesses set status='approved' where id='10000000-0000-0000-0000-000000000001';
 if (select count(*) from public.moderation_review_snapshots_v1 where entity_type='businesses' and entity_id='10000000-0000-0000-0000-000000000001')<>2 then
   raise exception 'non-pending approval unexpectedly created a new review snapshot';
 end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='moderation_review_snapshots_v1'
   and policyname='moderation_review_snapshots_active_session_guard_v1' and permissive='RESTRICTIVE') then
   raise exception 'snapshot active-session policy is not restrictive';
 end if;
end
$snapshot_assertions$;
-- An active administrator can read the audit trail.
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $active_snapshot_read$
begin
 if (select count(*) from public.moderation_review_snapshots_v1)=0 then
  raise exception 'active administrator cannot read review snapshots';
 end if;
end
$active_snapshot_read$;
reset role;
update nargis_private.test_active_sessions set active=false where user_id='00000000-0000-0000-0000-000000000002';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $revoked_snapshot_read$
begin
 if (select count(*) from public.moderation_review_snapshots_v1)<>0 then
  raise exception 'revoked administrator session can still read review snapshots';
 end if;
end
$revoked_snapshot_read$;
reset role;
