begin;
create or replace function nargis_growth_private.ad_admin_campaigns_read_v1(p_limit integer default 2001,p_offset integer default 0)
returns setof jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null or not exists(select 1 from public.admin_members where user_id=auth.uid()) then
    raise exception 'admin required' using errcode='42501';
  end if;
  perform nargis_private.require_active_session();
  return query
  with campaign_page as materialized (
    select c.* from public.ad_campaigns_v1 c
    order by c.created_at desc,c.id asc
    limit least(greatest(coalesce(p_limit,2001),1),2001)
    offset greatest(coalesce(p_offset,0),0)
  ), creative_rows as (
    select cr.campaign_id,jsonb_agg(to_jsonb(cr)) as items
    from public.ad_creatives_v1 cr join campaign_page cp on cp.id=cr.campaign_id group by cr.campaign_id
  ), booking_rows as (
    select b.campaign_id,jsonb_agg(to_jsonb(b)) as items
    from public.ad_bookings_v1 b join campaign_page cp on cp.id=b.campaign_id group by b.campaign_id
  )
  select to_jsonb(c) || jsonb_build_object(
    'ad_creatives_v1',coalesce(cr.items,'[]'::jsonb),
    'ad_bookings_v1',coalesce(br.items,'[]'::jsonb)
  )
  from campaign_page c
  left join creative_rows cr on cr.campaign_id=c.id
  left join booking_rows br on br.campaign_id=c.id
  order by c.created_at desc,c.id asc;
end $$;
commit;