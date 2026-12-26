do $$
declare
 v_ids uuid[];
 v_reasons text[];
 v_count integer;
 v_mall_id uuid;
 v_suggestion jsonb;
 v_suggestion_id uuid;
 v_saved public.commercial_venues;
begin
 select count(*) into v_count from public.mall_directory_options_v1();
 if v_count<>5 then raise exception 'expected five initial approved malls, got %',v_count; end if;
 if exists(select 1 from public.commercial_venues where name in ('الحياة','اللؤلؤة','طيبة','جولدن بلازا','المعز') and created_by is not null) then
  raise exception 'system-seeded malls should not claim a user creator';
 end if;
 select id into v_mall_id from public.commercial_venues where name='الحياة';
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
 update public.commercial_venues set operational_status='temporarily_closed' where id=v_mall_id;
 select count(*) into v_count from public.mall_directory_options_v1();
 if v_count<>6 then raise exception 'temporarily closed mall must be excluded from public options'; end if;
 select array_agg(id order by ordinality),array_agg(match_reason order by ordinality),count(*)
 into v_ids,v_reasons,v_count
 from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000001') with ordinality as r(id,name,category_id,subcategory_id,subcategory_name,area_id,description,public_location,match_reason,ordinality);
 if v_count<>3 then raise exception 'expected exactly 3 eligible recommendations, got %',v_count; end if;
 if v_ids[1]<>'00000000-0000-0000-0000-000000000002' then raise exception 'same-subcategory activity must rank first'; end if;
 if v_ids[2]<>'00000000-0000-0000-0000-000000000003' then raise exception 'same-area complement must rank before farther complement'; end if;
 if v_ids[3]<>'00000000-0000-0000-0000-000000000004' then raise exception 'farther complementary activity should remain eligible after same-area items'; end if;
 if v_reasons[1]<>'نشاط مشابه' or v_reasons[2]<>'خدمة مكملة' then raise exception 'recommendation reasons are incorrect'; end if;
 if '00000000-0000-0000-0000-000000000001'=any(v_ids) then raise exception 'source activity must not recommend itself'; end if;
 if has_table_privilege('anon','public.business_recommendation_relations','SELECT') then raise exception 'anonymous users must not read the internal relation table directly'; end if;
 if not has_function_privilege('anon','public.business_related_recommendations_v1(uuid)','EXECUTE') then raise exception 'anonymous users need read-only recommendation RPC access'; end if;
 if not has_function_privilege('anon','public.mall_directory_options_v1()','EXECUTE') then raise exception 'anonymous users need public mall directory RPC access'; end if;
 if not has_column_privilege('authenticated','public.businesses','mall_place_id','UPDATE') then raise exception 'authenticated merchants need mall association update permission'; end if;
end $$;
set role anon;
select count(*) from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000001');
select count(*) from public.mall_directory_options_v1();
reset role;
