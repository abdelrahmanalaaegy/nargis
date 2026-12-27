do $$
declare
 v_ids uuid[];
 v_reasons text[];
 v_count integer;
 v_mall_id uuid;
 v_suggestion jsonb;
 v_suggestion_id uuid;
 v_saved public.commercial_venues;
 v_admin_feed jsonb;
 v_admin_saved jsonb;
 v_reverse_saved jsonb;
 v_dairy uuid;
 v_bakery uuid;
begin
 select count(*) into v_count from public.business_recommendation_relations;
 if v_count<40 then raise exception 'expected a curated recommendation map across core categories, got %',v_count; end if;
 if (select count(distinct s.category_id) from public.business_recommendation_relations r join public.business_subcategories s on s.id=r.source_subcategory_id)<7 then
  raise exception 'curated recommendation map must cover multiple business categories';
 end if;
 select count(*) into v_count from public.mall_directory_options_v1();
 if v_count<>5 then raise exception 'expected five initial approved malls, got %',v_count; end if;
 if exists(select 1 from public.commercial_venues where name in ('الحياة','اللؤلؤة','طيبة','جولدن بلازا','المعز') and created_by is not null) then
  raise exception 'system-seeded malls should not claim a user creator';
 end if;
 select id into v_mall_id from public.commercial_venues where name='الحياة';
 perform set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',true);
 begin
  perform public.business_recommendation_admin_feed_v1();
  raise exception 'non-admin authenticated users must not read recommendation management data';
 exception when sqlstate '42501' then
  null;
 end;
 select id into v_dairy from public.business_subcategories where name='ألبان وجبن';
 select id into v_bakery from public.business_subcategories where name='مخابز ومخبوزات';
 begin
  perform public.business_recommendation_admin_save_v1(null,v_dairy,v_bakery,'similar',5,true);
  raise exception 'non-admin authenticated users must not write recommendation relations';
 exception when sqlstate '42501' then
  null;
 end;
 perform set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
 v_suggestion:=public.mall_suggestion_submit_v1('مول اختبار',null,'اقتراح اختباري');
 v_suggestion_id:=(v_suggestion->>'id')::uuid;
 if v_suggestion->>'state'<>'submitted' then raise exception 'merchant mall suggestion was not submitted'; end if;
 select * into v_saved from public.mall_admin_save_v1(null,'مول الإدارة','عنوان اختباري','under_construction',true,60);
 if v_saved.created_by<>'10000000-0000-0000-0000-000000000001' then raise exception 'admin-created venue must record its creator'; end if;
 perform public.mall_suggestion_decide_v1(v_suggestion_id,'approve','under_construction');
 if not exists(select 1 from public.commercial_venues where name='مول اختبار' and operational_status='under_construction' and is_approved) then
  raise exception 'approved suggestion must enter the mall directory with its operational status';
 end if;
 update public.businesses set mall_place_id=v_mall_id where id='00000000-0000-0000-0000-000000000001';
 if not exists(select 1 from public.businesses where id='00000000-0000-0000-0000-000000000001' and mall_place_id=v_mall_id) then
  raise exception 'business-to-mall association must persist';
 end if;
 update public.businesses set mall_place_id=null where id='00000000-0000-0000-0000-000000000001';
 update public.commercial_venues set operational_status='temporarily_closed' where id=v_mall_id;
 select count(*) into v_count from public.mall_directory_options_v1();
 if v_count<>6 then raise exception 'temporarily closed mall must be excluded from public options'; end if;
 update public.businesses set created_at=now()-interval '200 days' where id='00000000-0000-0000-0000-000000000003';
 select array_agg(id order by ordinality),array_agg(match_reason order by ordinality),count(*)
 into v_ids,v_reasons,v_count
 from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000001') with ordinality as r(id,name,category_id,subcategory_id,subcategory_name,area_id,description,public_location,match_reason,ordinality);
 if v_count<>4 then raise exception 'expected exactly 4 eligible recommendations, got %',v_count; end if;
 if exists(select 1 from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000001') where id='00000000-0000-0000-0000-000000000011') then
  raise exception 'recommendations must never include activities outside Nargis 1 and 2';
 end if;
 if v_ids[1]<>'00000000-0000-0000-0000-000000000002' then raise exception 'same-subcategory activity must rank first'; end if;
 if v_ids[2]<>'00000000-0000-0000-0000-000000000012' then raise exception 'complete and fresh complementary activity must outrank older incomplete candidates'; end if;
 if v_ids[3]<>'00000000-0000-0000-0000-000000000003' then raise exception 'same-area preference must still rank an older incomplete candidate above a farther one'; end if;
 if v_ids[4]<>'00000000-0000-0000-0000-000000000004' then raise exception 'farther complementary activity should remain eligible after same-area items'; end if;
 if v_reasons[1]<>'نشاط مشابه' or v_reasons[2]<>'خدمة مكملة' then raise exception 'recommendation reasons are incorrect'; end if;

 -- Hidden or administratively paused candidates must never appear.
 update public.businesses set admin_deleted_at=now() where id='00000000-0000-0000-0000-000000000002';
 if exists(select 1 from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000001') where id='00000000-0000-0000-0000-000000000002') then
  raise exception 'admin-deleted candidates must not be recommended';
 end if;
 update public.businesses set admin_deleted_at=null,admin_paused=true,admin_paused_until=now()+interval '1 day' where id='00000000-0000-0000-0000-000000000002';
 if exists(select 1 from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000001') where id='00000000-0000-0000-0000-000000000002') then
  raise exception 'administratively paused candidates must not be recommended before pause expiry';
 end if;
 update public.businesses set admin_paused=true,admin_paused_until=null where id='00000000-0000-0000-0000-000000000002';
 if exists(select 1 from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000001') where id='00000000-0000-0000-0000-000000000002') then
  raise exception 'indefinitely administratively paused candidates must not be recommended';
 end if;
 update public.businesses set admin_paused=true,admin_paused_until=now()-interval '1 day' where id='00000000-0000-0000-0000-000000000002';
 if not exists(select 1 from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000001') where id='00000000-0000-0000-0000-000000000002') then
  raise exception 'expired administrative pauses must no longer hide candidates';
 end if;
 update public.businesses set admin_paused=false,admin_paused_until=null where id='00000000-0000-0000-0000-000000000002';

 -- A candidate without any enabled directory section is not public.
 delete from public.business_directory_sections where business_id='00000000-0000-0000-0000-000000000002';
 if exists(select 1 from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000001') where id='00000000-0000-0000-0000-000000000002') then
  raise exception 'candidates without directory-section membership must not be recommended';
 end if;
 insert into public.business_directory_sections(business_id,section_id) values('00000000-0000-0000-0000-000000000002','disabled-test');
 if exists(select 1 from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000001') where id='00000000-0000-0000-0000-000000000002') then
  raise exception 'candidates in disabled directory sections must not be recommended';
 end if;
 delete from public.business_directory_sections where business_id='00000000-0000-0000-0000-000000000002';
 insert into public.business_directory_sections(business_id,section_id) values('00000000-0000-0000-0000-000000000002','businesses');

 -- A source that is hidden, paused, or outside an enabled directory section
 -- must not be usable to enumerate its related businesses.
 update public.businesses set admin_deleted_at=now() where id='00000000-0000-0000-0000-000000000001';
 select count(*) into v_count from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000001');
 if v_count<>0 then raise exception 'admin-deleted source activities must return no recommendations'; end if;
 update public.businesses set admin_deleted_at=null,admin_paused=true,admin_paused_until=now()+interval '1 day' where id='00000000-0000-0000-0000-000000000001';
 select count(*) into v_count from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000001');
 if v_count<>0 then raise exception 'administratively paused source activities must return no recommendations'; end if;
 update public.businesses set admin_paused=true,admin_paused_until=now()-interval '1 day' where id='00000000-0000-0000-0000-000000000001';
 select count(*) into v_count from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000001');
 if v_count=0 then raise exception 'source activities must become eligible again after administrative pause expiry'; end if;
 update public.businesses set admin_paused=true,admin_paused_until=null where id='00000000-0000-0000-0000-000000000001';
 select count(*) into v_count from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000001');
 if v_count<>0 then raise exception 'indefinitely administratively paused source activities must return no recommendations'; end if;
 update public.businesses set admin_paused=false,admin_paused_until=null where id='00000000-0000-0000-0000-000000000001';
 delete from public.business_directory_sections where business_id='00000000-0000-0000-0000-000000000001';
 select count(*) into v_count from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000001');
 if v_count<>0 then raise exception 'source activities without directory-section membership must return no recommendations'; end if;
 insert into public.business_directory_sections(business_id,section_id) values('00000000-0000-0000-0000-000000000001','disabled-test');
 select count(*) into v_count from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000001');
 if v_count<>0 then raise exception 'source activities in disabled directory sections must return no recommendations'; end if;
 delete from public.business_directory_sections where business_id='00000000-0000-0000-0000-000000000001';
 insert into public.business_directory_sections(business_id,section_id) values('00000000-0000-0000-0000-000000000001','businesses');
 update public.businesses set mall_place_id=v_mall_id where id='00000000-0000-0000-0000-000000000003';
 select count(*) into v_count from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000001');
 if v_count<>3 then raise exception 'mall-linked activities must stay out of ordinary related-business recommendations'; end if;
 update public.businesses set mall_place_id=null where id='00000000-0000-0000-0000-000000000003';
 update public.businesses set mall_place_id=v_mall_id where id='00000000-0000-0000-0000-000000000001';
 select count(*) into v_count from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000001');
 if v_count<>0 then raise exception 'mall-linked source activities must not receive ordinary recommendations'; end if;
 update public.businesses set mall_place_id=null where id='00000000-0000-0000-0000-000000000001';
 if '00000000-0000-0000-0000-000000000001'=any(v_ids) then raise exception 'source activity must not recommend itself'; end if;
 update public.business_subcategories set enabled=false where name='خضار وفاكهة';
 select count(*) into v_count from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000001');
 if v_count<>2 then raise exception 'disabled target subcategories must not be recommended'; end if;
 update public.business_subcategories set enabled=true where name='خضار وفاكهة';
 update public.business_subcategories set category_id='shops' where name='ألبان وجبن';
 select count(*) into v_count from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000001');
 if exists(select 1 from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000001') where subcategory_id=v_dairy) then raise exception 'category/subcategory mismatches must not be recommended'; end if;
 update public.business_subcategories set category_id='grocery' where name='ألبان وجبن';

 if has_table_privilege('anon','public.business_recommendation_relations','SELECT') then raise exception 'anonymous users must not read the internal relation table directly'; end if;
 if not has_function_privilege('anon','public.business_related_recommendations_v1(uuid)','EXECUTE') then raise exception 'anonymous users need read-only recommendation RPC access'; end if;
 if has_function_privilege('anon','nargis_private.business_related_recommendations_v1(uuid)','EXECUTE') then raise exception 'anonymous users must not execute the private recommendation implementation'; end if;
 if has_function_privilege('authenticated','nargis_private.business_related_recommendations_v1(uuid)','EXECUTE') then raise exception 'authenticated users must not execute the private recommendation implementation'; end if;
 if not (select prosecdef from pg_proc where oid='public.business_related_recommendations_v1(uuid)'::regprocedure) then raise exception 'public recommendation RPC must execute through its narrowly scoped definer wrapper'; end if;
 if not has_function_privilege('anon','public.mall_directory_options_v1()','EXECUTE') then raise exception 'anonymous users need public mall directory RPC access'; end if;
 if not has_column_privilege('authenticated','public.businesses','mall_place_id','UPDATE') then raise exception 'authenticated merchants need mall association update permission'; end if;
 if not has_function_privilege('authenticated','public.business_recommendation_admin_feed_v1()','EXECUTE') then raise exception 'authenticated admins need relation feed RPC'; end if;
 if not has_function_privilege('authenticated','public.business_recommendation_admin_save_v1(uuid,uuid,uuid,text,integer,boolean)','EXECUTE') then raise exception 'authenticated admins need relation save RPC'; end if;
 if has_function_privilege('anon','public.business_recommendation_admin_feed_v1()','EXECUTE') then raise exception 'anonymous users must not read admin relation feed'; end if;
 if has_function_privilege('anon','public.business_recommendation_admin_save_v1(uuid,uuid,uuid,text,integer,boolean)','EXECUTE') then raise exception 'anonymous users must not write recommendation relations'; end if;
 if has_table_privilege('authenticated','public.business_recommendation_relations','SELECT') then raise exception 'authenticated users must not read relation table directly'; end if;
   v_admin_feed:=public.business_recommendation_admin_feed_v1();
  if jsonb_array_length(v_admin_feed->'subcategories')<8 then raise exception 'admin feed must expose enabled subcategories'; end if;
  select id into v_dairy from public.business_subcategories where name='ألبان وجبن';
  select id into v_bakery from public.business_subcategories where name='مخابز ومخبوزات';
  v_admin_saved:=public.business_recommendation_admin_save_v1(null,v_dairy,v_bakery,'complementary',15,true);
  if v_admin_saved->>'state'<>'saved' then raise exception 'admin must be able to create an explicit relation'; end if;
  if not exists(select 1 from public.business_recommendation_relations where id=(v_admin_saved->>'id')::uuid and is_active and relationship_type='complementary' and priority=15) then
   raise exception 'admin-created relation must persist with configured type and priority';
  end if;
  v_admin_saved:=public.business_recommendation_admin_save_v1((v_admin_saved->>'id')::uuid,v_dairy,v_bakery,'similar',5,true);
  v_reverse_saved:=public.business_recommendation_admin_save_v1(null,v_bakery,v_dairy,'similar',6,true);
  if v_reverse_saved->>'id'<>v_admin_saved->>'id' then
   raise exception 'reverse similar relation must update the existing symmetric relation';
  end if;
  select count(*) into v_count
  from public.business_recommendation_relations
  where relationship_type='similar'
    and is_active
    and least(source_subcategory_id,target_subcategory_id)=least(v_dairy,v_bakery)
    and greatest(source_subcategory_id,target_subcategory_id)=greatest(v_dairy,v_bakery);
  if v_count<>1 then raise exception 'only one active similar relation may exist for an unordered specialty pair'; end if;

  insert into public.business_recommendation_relations(source_subcategory_id,target_subcategory_id,relationship_type,priority,is_active)
  values(v_bakery,v_dairy,'complementary',20,true)
  on conflict(source_subcategory_id,target_subcategory_id) do update
    set relationship_type='complementary',priority=20,is_active=true,updated_at=now();

  insert into public.businesses(id,name,category_id,subcategory_id,area_id,status,paused,deleted_at)
   select '00000000-0000-0000-0000-000000000010','ألبان اختبار','grocery',id,'n1','approved',false,null
   from public.business_subcategories where id=v_dairy;
  insert into public.businesses(id,name,category_id,subcategory_id,area_id,status,paused,deleted_at)
   select '00000000-0000-0000-0000-000000000009','مخبز اختبار','food',id,'n1','approved',false,null
   from public.business_subcategories where id=v_bakery;
  insert into public.business_directory_sections(business_id,section_id)
  values('00000000-0000-0000-0000-000000000009','businesses'),
        ('00000000-0000-0000-0000-000000000010','businesses');
  if not exists(
   select 1 from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000009')
   where id='00000000-0000-0000-0000-000000000003' and match_reason='نشاط مشابه'
  ) then raise exception 'similar relationships must work in both directions'; end if;
  select count(*) into v_count
  from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000009')
  where id='00000000-0000-0000-0000-000000000003';
  if v_count<>1 then raise exception 'overlapping similar and complementary rules must not duplicate a business'; end if;
  if not exists(
   select 1 from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000009')
   where id='00000000-0000-0000-0000-000000000003' and match_reason='نشاط مشابه'
  ) then raise exception 'the strongest matching reason must win when multiple rules match'; end if;
  if not exists(
   select 1 from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000010')
   where id='00000000-0000-0000-0000-000000000009' and match_reason='نشاط مشابه'
  ) then raise exception 'reverse similar matching must remain available independently of complementary direction'; end if;
  update public.business_subcategories set enabled=false where id=v_bakery;
  v_admin_feed:=public.business_recommendation_admin_feed_v1();
  if not exists(select 1 from jsonb_array_elements(v_admin_feed->'subcategories') s where s->>'id'=v_bakery::text and s->>'enabled'='false') then
   raise exception 'admin feed must retain disabled specialties for relation cleanup';
  end if;
  begin
   perform public.business_recommendation_admin_save_v1((v_admin_saved->>'id')::uuid,v_dairy,v_bakery,'similar',5,true);
   raise exception 'admin must not activate a relation to a disabled specialty';
  exception when sqlstate '22023' then
   null;
  end;
  v_admin_saved:=public.business_recommendation_admin_save_v1((v_admin_saved->>'id')::uuid,v_dairy,v_bakery,'similar',5,false);
  if not exists(select 1 from public.business_recommendation_relations where id=(v_admin_saved->>'id')::uuid and not is_active and relationship_type='similar' and priority=5) then
   raise exception 'admin must be able to disable a relation even if a specialty is disabled';
  end if;
  update public.business_subcategories set enabled=true where id=v_bakery;
end $$;
set role anon;
select count(*) from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000001');
select count(*) from public.mall_directory_options_v1();
reset role;
