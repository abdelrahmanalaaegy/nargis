begin;

create or replace function nargis_growth_private.admin_queue_notice_v3()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  v_title text;
  v_body text;
  v_destination text;
  v_category text:='moderation';
  v_event text;
  v_record_id text;
  admin record;
begin
  if coalesce(new.status,'') not in ('pending','submitted','new') then return new; end if;
  if tg_op='UPDATE' then
    if old.status is not distinct from new.status then return new; end if;
  end if;

  case tg_table_name
    when 'businesses' then
      v_title:='نشاط جديد يحتاج المراجعة';
      v_destination:='#moderate/businesses/pending/0';
    when 'reports' then
      v_title:='بلاغ جديد يحتاج المراجعة';
      v_destination:='#moderate/reports/pending/0';
      v_category:='reports';
    when 'business_verifications' then
      v_title:='طلب توثيق جديد';
      v_destination:='#moderate/business_verifications/pending/0';
    when 'moderation_appeals' then
      v_title:='اعتراض جديد يحتاج المراجعة';
      v_destination:='#request-admin/moderation_appeals/pending/0';
    when 'account_requests' then
      v_title:='طلب حساب جديد يحتاج الإجراء';
      v_destination:='#request-admin/account_requests/pending/0';
    when 'catalog_items' then
      v_title:='منتج جديد يحتاج المراجعة';
      v_destination:='#moderate/catalog_items/all/0';
      v_category:='catalog';
    when 'offers' then
      v_title:='عرض جديد يحتاج المراجعة';
      v_destination:='#moderate/offers/all/0';
      v_category:='offers';
    when 'entity_photos' then
      v_title:='صورة جديدة تحتاج المراجعة';
      v_destination:='#photo-review/0/pending';
      v_category:='catalog';
    when 'community_posts' then
      v_title:='منشور جديد يحتاج المراجعة';
      v_destination:='#moderate/community_posts/all/0';
    when 'request_replies' then
      v_title:='رد جديد يحتاج المراجعة';
      v_destination:='#moderate/request_replies/all/0';
    when 'ad_merchant_requests_v2' then
      v_title:='طلب إعلان جديد من تاجر';
      v_destination:='#ads-admin';
      v_category:='ads';
    when 'loyalty_programs' then
      v_title:='برنامج ولاء جديد يحتاج المراجعة';
      v_destination:='#moderate/loyalty_programs/pending/0';
      v_category:='loyalty';
    when 'group_campaigns' then
      v_title:='حملة شراء جماعي جديدة تحتاج المراجعة';
      v_destination:='#moderate/group_campaigns/pending/0';
      v_category:='group_buying';
    else return new;
  end case;

  if tg_table_name='business_verifications' then v_record_id:=new.business_id::text;
  else v_record_id:=new.id::text; end if;
  v_event:='admin:'||tg_table_name||':'||v_record_id||':'||new.status;
  v_body:='يوجد عنصر جديد في قائمة الإدارة. افتح الإشعارات لمراجعته.';
  for admin in select user_id from public.admin_members loop
    insert into public.smart_notice_inbox_v1(
      recipient_id,app_role,event_key,title,body,destination,sound,available_at,category
    ) values(
      admin.user_id,'control',v_event,v_title,v_body,v_destination,true,now(),v_category
    )
    on conflict(recipient_id,app_role,event_key) where event_key is not null do nothing;
  end loop;
  return new;
end $$;
drop trigger if exists nargis_admin_queue_notice_v3 on public.catalog_items;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.catalog_items
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.offers;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.offers
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.entity_photos;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.entity_photos
  for each row execute function nargis_growth_private.admin_queue_notice_v3();

commit;
