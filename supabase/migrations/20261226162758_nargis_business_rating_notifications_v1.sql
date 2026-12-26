begin;
alter table public.smart_notice_inbox_v1
  drop constraint smart_notice_inbox_v1_category_check;
alter table public.smart_notice_inbox_v1
  add constraint smart_notice_inbox_v1_category_check
  check (category in (
    'requests','replies','business_status','catalog','offers','ads',
    'loyalty','group_buying','moderation','reports','system','marketing','reviews'
  ));
alter table public.notification_delivery_preferences_v3
  drop constraint notification_delivery_preferences_v3_categories_check;
alter table public.notification_delivery_preferences_v3
  add constraint notification_delivery_preferences_v3_categories_check check (
    cardinality(muted_categories) <= 30
    and array_position(muted_categories, null) is null
    and muted_categories <@ array[
      'requests','replies','business_status','catalog','offers','ads','reviews',
      'loyalty','group_buying','moderation','reports','marketing'
    ]::text[]
  );
create or replace function public.save_notification_delivery_preferences_v3(
  p_role text, p_muted_categories text[], p_push_enabled boolean
) returns boolean
language plpgsql security definer set search_path='' as $$
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null
     or p_role not in ('resident','business','control')
     or not nargis_private.push_role_origin_allowed_v1(p_role)
     or p_muted_categories is null
     or p_push_enabled is null
     or cardinality(p_muted_categories)>30
     or array_position(p_muted_categories,null) is not null
     or not (p_muted_categories <@ array[
       'requests','replies','business_status','catalog','offers','ads','reviews',
       'loyalty','group_buying','moderation','reports','marketing'
     ]::text[])
  then raise exception 'invalid notification preferences' using errcode='22023'; end if;

  if p_role='resident' and not exists(select 1 from public.profiles where id=auth.uid())
    then raise exception 'resident profile required' using errcode='42501'; end if;
  if p_role='business' and not exists(select 1 from public.businesses where owner_id=auth.uid() and deleted_at is null)
    then raise exception 'business account required' using errcode='42501'; end if;
  if p_role='control' and not exists(select 1 from public.admin_members where user_id=auth.uid())
    then raise exception 'admin membership required' using errcode='42501'; end if;

  insert into public.notification_delivery_preferences_v3
    (user_id,app_role,muted_categories,push_enabled,updated_at)
  values(auth.uid(),p_role,p_muted_categories,p_push_enabled,now())
  on conflict(user_id,app_role) do update
    set muted_categories=excluded.muted_categories,
        push_enabled=excluded.push_enabled,
        updated_at=now();

  update nargis_growth_private.push_jobs_v1 j
    set state='dead',finished_at=now(),lease_token=null,lease_until=null
  where j.subscription_id in (
      select s.id from nargis_growth_private.push_subscriptions_v1 s
      where s.user_id=auth.uid() and s.app_role=p_role
    )
    and j.state in ('pending','leased')
    and (
      not p_push_enabled
      or exists(
        select 1 from public.smart_notice_inbox_v1 n
        where n.id=j.notice_id and n.category<>'system'
          and n.category=any(p_muted_categories)
      )
      or (j.notice_id is null and j.payload->>'category'<>'system'
        and j.payload->>'category'=any(p_muted_categories))
    );
  return true;
end $$;
create or replace function nargis_private.submit_business_rating(p_business_id uuid, p_stars integer, p_reason text)
returns boolean language plpgsql security definer set search_path='' as $function$
declare uid uuid:=auth.uid(); letters text; affected integer;
begin
  perform nargis_private.require_active_session();
  if uid is null or not exists(select 1 from auth.users u where u.id=uid and u.email_confirmed_at is not null) then
    raise exception 'verified account required' using errcode='42501';
  end if;
  if exists(select 1 from nargis_private.account_controls c where c.user_id=uid and c.suspended) then
    raise exception 'account actions suspended' using errcode='42501';
  end if;
  if p_stars is null or p_stars not between 1 and 5 or char_length(coalesce(btrim(p_reason),''))>500 then
    raise exception 'invalid rating' using errcode='22023';
  end if;
  if nullif(btrim(coalesce(p_reason,'')),'') is not null then
    letters:=regexp_replace(lower(normalize(btrim(p_reason),NFKC)),'[^[:alpha:]]','','g');
    if letters='' or (char_length(letters)>=5 and letters=repeat(left(letters,1),char_length(letters))) then
      raise exception 'invalid rating reason' using errcode='22023';
    end if;
  end if;
  perform 1 from public.businesses b where b.id=p_business_id and b.status='approved' and not b.paused and b.owner_id<>uid for share;
  if not found then raise exception 'rating not allowed' using errcode='42501'; end if;
  insert into nargis_private.business_ratings(business_id,reviewer_id,stars,reason,public_status)
  values(p_business_id,uid,p_stars,coalesce(nullif(btrim(p_reason),''),''),'private')
  on conflict(business_id,reviewer_id) do nothing;
  get diagnostics affected=row_count;
  if affected=0 then raise exception 'rating already submitted' using errcode='23505'; end if;
  insert into public.smart_notice_inbox_v1(
    recipient_id,app_role,event_key,title,body,destination,available_at,category,target_area_id
  )
  select b.owner_id,'business','rating:'||p_business_id::text||':'||uid::text,
    'تقييم جديد لنشاطك',
    'وصل تقييم جديد ('||p_stars::text||'/5) لنشاطك. افتح صفحة النشاط لمراجعته.',
    '#merchant05/'||p_business_id::text,now(),'reviews',
    case when b.area_id in ('n1','n2') then b.area_id else null end
  from public.businesses b where b.id=p_business_id
  on conflict(recipient_id,app_role,event_key) where event_key is not null do nothing;
  return true;
end $function$;

create or replace function nargis_private.reply_business_rating(p_business_id uuid, p_reviewer_id uuid, p_reply text)
returns boolean language plpgsql security definer set search_path='' as $function$
declare uid uuid:=auth.uid(); affected integer;
begin
  perform nargis_private.require_active_session();
  if uid is null or char_length(btrim(coalesce(p_reply,''))) not between 2 and 500 then
    raise exception 'invalid reply' using errcode='22023';
  end if;
  update nargis_private.business_ratings r set owner_reply=btrim(p_reply),owner_reply_at=now()
  from public.businesses b
  where r.business_id=p_business_id and r.reviewer_id=p_reviewer_id
    and b.id=r.business_id and b.owner_id=uid and r.owner_reply is null;
  get diagnostics affected=row_count;
  if affected=0 then raise exception 'reply not allowed or already submitted' using errcode='42501'; end if;
  insert into public.moderation_audit(actor_id,entity_type,entity_id,previous_status,new_status)
  values(uid,'business_rating_reply',p_business_id::text||':'||p_reviewer_id::text,'unanswered','replied');
  insert into public.smart_notice_inbox_v1(
    recipient_id,app_role,event_key,title,body,destination,available_at,category,target_area_id
  )
  select p_reviewer_id,'resident','rating-reply:'||p_business_id::text||':'||p_reviewer_id::text,
    'رد النشاط على تقييمك',
    'رد صاحب النشاط على تقييمك. افتح صفحة النشاط للاطلاع على الرد.',
    '#store/'||p_business_id::text,now(),'reviews',
    case when p.area_id in ('n1','n2') then p.area_id else null end
  from public.profiles p where p.id=p_reviewer_id
  on conflict(recipient_id,app_role,event_key) where event_key is not null do nothing;
  return true;
end $function$;

commit;
