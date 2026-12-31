\set ON_ERROR_STOP on
do $original_catalog_auto_review$
declare
  v_owner constant uuid:='00000000-0000-0000-0000-000000000001';
  v_business constant uuid:='10000000-0000-0000-0000-000000000001';
  v_status text;
  v_reason_code text;
  v_engine text;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  insert into public.catalog_items(id,business_id,kind,name,description,price,status)
  values('20000000-0000-0000-0000-000000000011',v_business,'product','Auto Review Clean Seed','A safe item.',13,'pending');
  select status,review_reason_code,review_engine_version into v_status,v_reason_code,v_engine
    from public.catalog_items where id='20000000-0000-0000-0000-000000000011';
  if v_status<>'approved' or v_reason_code is not null or v_engine<>'catalog-rules-v1' then
    raise exception 'original trigger failed clean-item case';
  end if;
  insert into public.catalog_items(id,business_id,kind,name,description,price,status)
  values('20000000-0000-0000-0000-000000000012',v_business,'product','x','Valid description.',1,'pending');
  select status,review_reason_code into v_status,v_reason_code
    from public.catalog_items where id='20000000-0000-0000-0000-000000000012';
  if v_status<>'rejected' or v_reason_code<>'invalid_fields' then
    raise exception 'original trigger failed invalid-fields case';
  end if;
  insert into public.catalog_items(id,business_id,kind,name,description,price,status)
  values('20000000-0000-0000-0000-000000000013',v_business,'product','Blocked Sample','Contains restricted material.',1,'pending');
  select status,review_reason_code into v_status,v_reason_code
    from public.catalog_items where id='20000000-0000-0000-0000-000000000013';
  if v_status<>'rejected' or v_reason_code<>'prohibited_content' then
    raise exception 'original trigger failed prohibited-content case';
  end if;
  insert into public.catalog_items(id,business_id,kind,name,description,price,status)
  values('20000000-0000-0000-0000-000000000014',v_business,'product','Old Mug','A possible duplicate.',11,'pending');
  select status,review_reason_code into v_status,v_reason_code
    from public.catalog_items where id='20000000-0000-0000-0000-000000000014';
  if v_status<>'pending' or v_reason_code<>'possible_duplicate' then
    raise exception 'original trigger failed possible-duplicate case';
  end if;
  if (select count(*) from nargis_private.catalog_item_auto_review_audit
      where catalog_item_id in (
        '20000000-0000-0000-0000-000000000011',
        '20000000-0000-0000-0000-000000000012',
        '20000000-0000-0000-0000-000000000013',
        '20000000-0000-0000-0000-000000000014'
      ) and engine_version='catalog-rules-v1')<>4 then
    raise exception 'original trigger audit records missing';
  end if;
end
$original_catalog_auto_review$;
