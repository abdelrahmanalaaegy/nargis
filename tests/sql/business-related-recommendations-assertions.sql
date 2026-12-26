do $$
declare
 v_ids uuid[];
 v_reasons text[];
 v_count integer;
begin
 select array_agg(id),array_agg(match_reason),count(*)
 into v_ids,v_reasons,v_count
 from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000001') with ordinality as r(id,name,category_id,subcategory_id,subcategory_name,area_id,description,public_location,match_reason,ordinality);
 if v_count<>3 then raise exception 'expected exactly 3 eligible recommendations, got %',v_count; end if;
 if v_ids[1]<>'00000000-0000-0000-0000-000000000002' then raise exception 'same-subcategory activity must rank first'; end if;
 if v_ids[2]<>'00000000-0000-0000-0000-000000000003' then raise exception 'same-area complement must rank before farther complement'; end if;
 if v_ids[3]<>'00000000-0000-0000-0000-000000000004' then raise exception 'farther complementary activity should remain eligible after same-area items'; end if;
 if v_reasons[1]<>'نشاط مشابه' or v_reasons[2]<>'خدمة مكملة' then raise exception 'recommendation reasons are incorrect'; end if;
 if '00000000-0000-0000-0000-000000000001'=any(v_ids) then raise exception 'source activity must not recommend itself'; end if;
 if has_table_privilege('anon','public.business_recommendation_relations','SELECT') then raise exception 'anonymous users must not read the internal relation table directly'; end if;
 if not has_function_privilege('anon','public.business_related_recommendations_v1(uuid)','EXECUTE') then raise exception 'anonymous users need read-only RPC access'; end if;
end $$;
set role anon;
select count(*) from public.business_related_recommendations_v1('00000000-0000-0000-0000-000000000001');
reset role;
