\set ON_ERROR_STOP on
do $catalog_evaluator_trigger_parity$
declare
  v_owner constant uuid:='00000000-0000-0000-0000-000000000001';
  v_business constant uuid:='10000000-0000-0000-0000-000000000001';
  v_expected jsonb;
  v_status text;
  v_reason_code text;
  v_engine text;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  v_expected:=nargis_private.evaluate_catalog_item_proposal_v1(v_business,'Parity Clean','product','A safe parity item.',15,null);
  insert into public.catalog_items(id,business_id,kind,name,description,price,status)
  values('20000000-0000-0000-0000-000000000021',v_business,'product','Parity Clean','A safe parity item.',15,'pending');
  select status,review_reason_code,review_engine_version into v_status,v_reason_code,v_engine
    from public.catalog_items where id='20000000-0000-0000-0000-000000000021';
  if v_status is distinct from v_expected->>'decision'
     or v_reason_code is distinct from v_expected->>'reason_code'
     or v_engine is distinct from v_expected->>'engine_version' then
    raise exception 'clean evaluator/trigger mismatch';
  end if;
  v_expected:=nargis_private.evaluate_catalog_item_proposal_v1(v_business,'Old Mug','product','Duplicate proposal.',11,null);
  insert into public.catalog_items(id,business_id,kind,name,description,price,status)
  values('20000000-0000-0000-0000-000000000022',v_business,'product','Old Mug','Duplicate proposal.',11,'pending');
  select status,review_reason_code into v_status,v_reason_code
    from public.catalog_items where id='20000000-0000-0000-0000-000000000022';
  if v_status is distinct from v_expected->>'decision'
     or v_reason_code is distinct from v_expected->>'reason_code'
     or v_status<>'pending' or v_reason_code<>'possible_duplicate' then
    raise exception 'duplicate evaluator/trigger mismatch';
  end if;
  v_expected:=nargis_private.evaluate_catalog_item_proposal_v1(v_business,'x','product','Invalid short name.',1,null);
  insert into public.catalog_items(id,business_id,kind,name,description,price,status)
  values('20000000-0000-0000-0000-000000000023',v_business,'product','x','Invalid short name.',1,'pending');
  select status,review_reason_code into v_status,v_reason_code
    from public.catalog_items where id='20000000-0000-0000-0000-000000000023';
  if v_status is distinct from v_expected->>'decision'
     or v_reason_code is distinct from v_expected->>'reason_code'
     or v_status<>'rejected' or v_reason_code<>'invalid_fields' then
    raise exception 'invalid-fields evaluator/trigger mismatch';
  end if;
  v_expected:=nargis_private.evaluate_catalog_item_proposal_v1(v_business,'Parity Blocked','product','Contains restricted material.',1,null);
  insert into public.catalog_items(id,business_id,kind,name,description,price,status)
  values('20000000-0000-0000-0000-000000000024',v_business,'product','Parity Blocked','Contains restricted material.',1,'pending');
  select status,review_reason_code into v_status,v_reason_code
    from public.catalog_items where id='20000000-0000-0000-0000-000000000024';
  if v_status is distinct from v_expected->>'decision'
     or v_reason_code is distinct from v_expected->>'reason_code'
     or v_status<>'rejected' or v_reason_code<>'prohibited_content' then
    raise exception 'restricted-content evaluator/trigger mismatch';
  end if;
  insert into public.catalog_items(id,business_id,kind,name,description,price,status)
  values('20000000-0000-0000-0000-000000000025',v_business,'product','Parity Update','Initially safe.',2,'pending');
  update public.catalog_items set description='Updated content contains restricted material.'
    where id='20000000-0000-0000-0000-000000000025';
  select status,review_reason_code into v_status,v_reason_code
    from public.catalog_items where id='20000000-0000-0000-0000-000000000025';
  if v_status<>'rejected' or v_reason_code<>'prohibited_content' then
    raise exception 'substantive product edit was not re-evaluated';
  end if;
  if (select count(*) from nargis_private.catalog_item_auto_review_audit
      where catalog_item_id in (
        '20000000-0000-0000-0000-000000000021',
        '20000000-0000-0000-0000-000000000022',
        '20000000-0000-0000-0000-000000000023',
        '20000000-0000-0000-0000-000000000024',
        '20000000-0000-0000-0000-000000000025'
      ) and engine_version='catalog-rules-v1')<>6 then
    raise exception 'unified trigger audit history incomplete';
  end if;
end
$catalog_evaluator_trigger_parity$;
