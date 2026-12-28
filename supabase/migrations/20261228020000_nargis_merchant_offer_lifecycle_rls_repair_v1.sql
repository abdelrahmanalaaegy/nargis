-- Repair the merchant offer lifecycle migration after PR #267 and PR #268.
-- This is an additive migration: it does not rewrite or remove old migrations.

alter table public.offers
  add column if not exists merchant_enabled boolean not null default true,
  add column if not exists until_sold_out boolean not null default false,
  add column if not exists merchant_deleted_at timestamptz;

-- Normalize legacy rows that already have no end date. This preserves them as
-- intentionally open-ended offers instead of deleting or rewriting them.
update public.offers
set until_sold_out = true
where ends_at is null
  and until_sold_out is distinct from true;
update public.offers
set ends_at = null
where until_sold_out=true
  and ends_at is not null;

-- Drop only known offer end constraints, including the actual production name.
do $repair_offer_end_constraint$
begin
  if exists (
    select 1 from pg_constraint
    where conrelid='public.offers'::regclass
      and conname='offers_check1'
  ) then
    alter table public.offers drop constraint offers_check1;
  end if;

  if exists (
    select 1 from pg_constraint
    where conrelid='public.offers'::regclass
      and conname='offers_ends_at_check'
  ) then
    alter table public.offers drop constraint offers_ends_at_check;
  end if;

  if exists (
    select 1 from pg_constraint
    where conrelid='public.offers'::regclass
      and conname='offers_end_mode_v1_check'
  ) then
    alter table public.offers drop constraint offers_end_mode_v1_check;
  end if;
end
$repair_offer_end_constraint$;

alter table public.offers
  add constraint offers_end_mode_v1_check
  check (
    (until_sold_out and ends_at is null)
    or
    (not until_sold_out and ends_at is not null and ends_at > starts_at)
  );

-- Lifecycle guard. It remains server-owned and cannot restore a soft-deleted row.
create or replace function nargis_private.guard_merchant_offer_lifecycle_v1()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = 'off'
as $offer_lifecycle$
declare
  v_is_admin boolean;
begin
  select coalesce(pg_catalog.current_setting('request.jwt.claim.role', true),'') = 'service_role'
    or exists (
      select 1 from public.admin_members a
      where a.user_id=(select auth.uid())
    )
  into v_is_admin;

  if tg_op='INSERT' then
    if not v_is_admin then
      new.status='pending';
      new.merchant_enabled=true;
      new.merchant_deleted_at=null;
    end if;
  elsif not v_is_admin then
    if old.merchant_deleted_at is not null then
      raise exception 'deleted offers cannot be changed by the merchant' using errcode='42501';
    end if;
    if new.title is distinct from old.title
       or new.description is distinct from old.description
       or new.price is distinct from old.price
       or new.old_price is distinct from old.old_price
       or new.starts_at is distinct from old.starts_at
       or (
         new.ends_at is distinct from old.ends_at
         and new.until_sold_out is not distinct from old.until_sold_out
       ) then
      new.status='pending';
    else
      new.status=old.status;
    end if;
    new.business_id=old.business_id;
    if new.merchant_deleted_at is distinct from old.merchant_deleted_at
       and new.merchant_deleted_at is not null then
      new.merchant_deleted_at := coalesce(old.merchant_deleted_at, pg_catalog.now());
    end if;
  end if;

  if new.until_sold_out then
    new.ends_at=null;
  elsif new.ends_at is null or new.ends_at<=new.starts_at then
    raise exception 'offer end must be after its start unless until_sold_out is enabled' using errcode='23514';
  end if;

  return new;
end
$offer_lifecycle$;

revoke all on function nargis_private.guard_merchant_offer_lifecycle_v1() from public, anon;
grant execute on function nargis_private.guard_merchant_offer_lifecycle_v1() to authenticated;

drop trigger if exists guard_merchant_offer_lifecycle_v1 on public.offers;
create trigger guard_merchant_offer_lifecycle_v1
before insert or update on public.offers
for each row execute function nargis_private.guard_merchant_offer_lifecycle_v1();

-- Replace every historically used offer SELECT policy name. The public policy
-- is intentionally the only public visibility policy and is additive with RLS.
do $drop_unknown_offer_select_policies$
declare r record;
begin
  for r in
    select policyname
    from pg_policies
    where schemaname='public'
      and tablename='offers'
      and cmd='SELECT'
      and policyname not in (
        'offers_public','offers_owner_read','offers_admin_read'
      )
  loop
    execute format(
      'drop policy if exists %I on public.offers',
      r.policyname
    );
  end loop;
end
$drop_unknown_offer_select_policies$;

drop policy if exists offers_public on public.offers;
drop policy if exists offers_read_v2 on public.offers;
drop policy if exists offers_anon_read on public.offers;
drop policy if exists offers_authenticated_read on public.offers;

create policy offers_public on public.offers
for select to anon, authenticated
using (
  status='approved'
  and merchant_enabled
  and merchant_deleted_at is null
  and starts_at<=now()
  and (until_sold_out or ends_at>now())
  and exists (
    select 1 from public.businesses b
    where b.id=business_id
      and b.status='approved'
      and not b.paused
      and b.deleted_at is null
  )
);

drop policy if exists offers_owner_read on public.offers;
create policy offers_owner_read on public.offers
for select to authenticated
using (
  exists (
    select 1 from public.businesses b
    where b.id=business_id
      and b.owner_id=(select auth.uid())
      and b.deleted_at is null
  )
);

drop policy if exists offers_admin_read on public.offers;
create policy offers_admin_read on public.offers
for select to authenticated
using (
  exists (
    select 1 from public.admin_members a
    where a.user_id=(select auth.uid())
  )
);

drop policy if exists offers_owner_update on public.offers;
create policy offers_owner_update on public.offers
for update to authenticated
using (
  merchant_deleted_at is null
  and status<> 'suspended'
  and exists (
    select 1 from public.businesses b
    where b.id=business_id
      and b.owner_id=(select auth.uid())
      and b.status='approved'
      and b.deleted_at is null
  )
)
with check (
  status<> 'suspended'
  and exists (
    select 1 from public.businesses b
    where b.id=business_id
      and b.owner_id=(select auth.uid())
      and b.status='approved'
      and b.deleted_at is null
  )
);

-- nargis_deep_update_auth is a separate permissive UPDATE policy. PostgreSQL
-- combines permissive policies with OR, so replacing offers_owner_update alone
-- would leave this older broad policy able to authorize merchant updates.
drop policy if exists nargis_deep_update_auth on public.offers;
create policy nargis_deep_update_auth on public.offers
for update to authenticated
using (
  exists (
    select 1 from public.admin_members a
    where a.user_id=(select auth.uid())
  )
  or (
    merchant_deleted_at is null
    and status<> 'suspended'
    and exists (
      select 1 from public.businesses b
      where b.id=business_id
        and b.owner_id=(select auth.uid())
        and b.status='approved'
        and b.deleted_at is null
    )
  )
)
with check (
  exists (
    select 1 from public.admin_members a
    where a.user_id=(select auth.uid())
  )
  or (
    merchant_deleted_at is null
    and status<> 'suspended'
    and exists (
      select 1 from public.businesses b
      where b.id=business_id
        and b.owner_id=(select auth.uid())
        and b.status='approved'
        and b.deleted_at is null
    )
  )
);

drop policy if exists offers_admin_update on public.offers;
create policy offers_admin_update on public.offers
for update to authenticated
using (
  exists (
    select 1 from public.admin_members a
    where a.user_id=(select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.admin_members a
    where a.user_id=(select auth.uid())
  )
);

grant insert (business_id,title,description,price,old_price,starts_at,ends_at,until_sold_out)
on public.offers to authenticated;
grant update (title,description,price,old_price,starts_at,ends_at,
              merchant_enabled,until_sold_out,merchant_deleted_at)
on public.offers to authenticated;

-- Public photo visibility follows the offer lifecycle and does not weaken
-- the existing product/catalog branch.
do $drop_unknown_listing_photo_select_policies$
declare r record;
begin
  for r in
    select policyname
    from pg_policies
    where schemaname='public'
      and tablename='listing_photos_v5'
      and cmd='SELECT'
      and policyname not in (
        'listing_photo_public_v5','listing_photo_owner_read_v5'
      )
  loop
    execute format(
      'drop policy if exists %I on public.listing_photos_v5',
      r.policyname
    );
  end loop;
end
$drop_unknown_listing_photo_select_policies$;

drop policy if exists listing_photo_public_v5 on public.listing_photos_v5;
create policy listing_photo_public_v5 on public.listing_photos_v5
for select to anon, authenticated
using (
  status='approved'
  and (
    exists (
      select 1 from public.catalog_items c
      join public.businesses b on b.id=c.business_id
      where c.id=catalog_id
        and c.status='approved'
        and c.available
        and c.merchant_deleted_at is null
        and c.admin_deleted_at is null
        and b.status='approved'
        and not b.paused
        and b.deleted_at is null
    )
    or exists (
      select 1 from public.offers o
      join public.businesses b on b.id=o.business_id
      where o.id=offer_id
        and o.status='approved'
        and o.merchant_enabled
        and o.merchant_deleted_at is null
        and o.starts_at<=now()
        and (o.until_sold_out or o.ends_at>now())
        and b.status='approved'
        and not b.paused
        and b.deleted_at is null
    )
  )
);

-- Owner photo predicate also applies pending/rejected moderation and soft delete.
create or replace function nargis_private.can_manage_listing_photo_parent_v1(
  p_catalog_id uuid,
  p_offer_id uuid
)
returns boolean
language sql
stable
security definer
set search_path to ''
set row_security to 'off'
as $function$
  select auth.uid() is not null
    and num_nonnulls(p_catalog_id,p_offer_id)=1
    and (
      exists (
        select 1 from public.catalog_items c
        join public.businesses b on b.id=c.business_id
        where c.id=p_catalog_id
          and c.status in ('pending','approved','rejected')
          and c.merchant_deleted_at is null
          and c.admin_deleted_at is null
          and b.status='approved'
          and b.deleted_at is null
          and b.owner_id=(select auth.uid())
      )
      or exists (
        select 1 from public.offers o
        join public.businesses b on b.id=o.business_id
        where o.id=p_offer_id
          and o.status in ('pending','approved','rejected')
          and o.merchant_deleted_at is null
          and b.status='approved'
          and b.deleted_at is null
          and b.owner_id=(select auth.uid())
      )
    );
$function$;

revoke all on function nargis_private.can_manage_listing_photo_parent_v1(uuid,uuid) from public, anon;
grant execute on function nargis_private.can_manage_listing_photo_parent_v1(uuid,uuid) to authenticated;

drop policy if exists listing_photo_insert_v5 on public.listing_photos_v5;
create policy listing_photo_insert_v5 on public.listing_photos_v5
for insert to authenticated
with check (
  status='approved'
  and nargis_private.can_manage_listing_photo_parent_v1(catalog_id,offer_id)
);

drop policy if exists listing_photo_update_v5 on public.listing_photos_v5;
create policy listing_photo_update_v5 on public.listing_photos_v5
for update to authenticated
using (
  exists(select 1 from public.admin_members where user_id=(select auth.uid()))
  or (
    status='approved'
    and nargis_private.can_manage_listing_photo_parent_v1(catalog_id,offer_id)
  )
)
with check (
  exists(select 1 from public.admin_members where user_id=(select auth.uid()))
  or (
    status='approved'
    and review_reason is null
    and nargis_private.can_manage_listing_photo_parent_v1(catalog_id,offer_id)
  )
);

-- Keep the private ad/photo reader aligned with offer lifecycle visibility.
create schema if not exists nargis_ads_private;

create or replace function nargis_ads_private.can_read_listing_photo_v2(p_photo_id uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
set row_security to 'off'
as $function$
 select exists(
  select 1
  from public.listing_photos_v5 lp
  where lp.id=p_photo_id
    and (
      (
        lp.status='approved'
        and (
          exists (
            select 1 from public.catalog_items c
            join nargis_public_lookup.visible_business_ids v on v.business_id=c.business_id
            where c.id=lp.catalog_id
              and c.status='approved'
              and c.available
              and c.merchant_deleted_at is null
              and c.admin_deleted_at is null
          )
          or exists (
            select 1 from public.offers o
            join nargis_public_lookup.visible_business_ids v on v.business_id=o.business_id
            where o.id=lp.offer_id
              and o.status='approved'
              and o.merchant_enabled
              and o.merchant_deleted_at is null
              and o.starts_at<=now()
              and (o.until_sold_out or o.ends_at>now())
              and exists (
                select 1 from public.app_sections s
                where s.id='offers' and s.is_enabled
              )
          )
        )
      )
      or (
        auth.uid() is not null
        and (
          exists(select 1 from public.admin_members a where a.user_id=(select auth.uid()))
          or exists (
            select 1 from public.catalog_items c
            join public.businesses b on b.id=c.business_id
            where c.id=lp.catalog_id
              and c.admin_deleted_at is null
              and b.owner_id=(select auth.uid())
              and b.deleted_at is null
          )
          or exists (
            select 1 from public.offers o
            join public.businesses b on b.id=o.business_id
            where o.id=lp.offer_id
              and b.owner_id=(select auth.uid())
              and b.deleted_at is null
          )
        )
      )
    )
 );
$function$;

revoke all on function nargis_ads_private.can_read_listing_photo_v2(uuid) from public;
grant execute on function nargis_ads_private.can_read_listing_photo_v2(uuid) to anon, authenticated;

-- Fix trigger overlap: merchant edits remain pending even when the publication
-- guard runs after the lifecycle guard on the same offers row.
create or replace function nargis_private.v5_publication_guard()
returns trigger
language plpgsql
set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    return new;
  end if;

  if tg_table_name='community_posts' then
    if new.kind='news'
       and char_length(btrim(coalesce(new.source,'')))<3 then
      raise exception 'news source is required' using errcode='23514';
    end if;
  end if;

  if tg_op='UPDATE'
     and exists(select 1 from public.admin_members where user_id=uid) then
    return new;
  end if;

  if new.status not in ('pending','approved') then
    raise exception 'owner cannot set moderation state' using errcode='42501';
  end if;

  if tg_op='INSERT' then
    if tg_table_name='businesses' then
      new.status='pending';
    elsif tg_table_name='community_posts' then
      if new.kind='news'
         and not exists(select 1 from public.admin_members where user_id=uid) then
        new.status='pending';
      else
        new.status='approved';
      end if;
    elsif tg_table_name='entity_photos' then
      new.status:=case when new.post_id is not null then 'pending' else 'approved' end;
    elsif tg_table_name='offers' then
      if not exists(select 1 from public.admin_members where user_id=uid) then
        new.status='pending';
      end if;
    else
      new.status='approved';
    end if;
    return new;
  end if;

  if old.status='suspended' then
    raise exception 'moderation suspension' using errcode='42501';
  end if;

  if tg_table_name='businesses' then
    if new.owner_id is distinct from old.owner_id then
      raise exception 'owner cannot change' using errcode='42501';
    end if;
    if old.status='approved'
       and new.name is not distinct from old.name
       and new.category_id is not distinct from old.category_id
       and new.subcategory_id is not distinct from old.subcategory_id
       and new.area_id is not distinct from old.area_id then
      new.status='approved';
    else
      new.status='pending';
    end if;
  elsif tg_table_name in ('catalog_items','offers') then
    if new.business_id is distinct from old.business_id then
      raise exception 'parent cannot change' using errcode='42501';
    end if;
    if tg_table_name='offers' and new.status='pending' then
      new.status='pending';
    else
      new.status:=case when old.status='approved' then 'approved' else 'pending' end;
    end if;
  elsif tg_table_name='request_replies' then
    if new.business_id is distinct from old.business_id
       or new.post_id is distinct from old.post_id then
      raise exception 'parent cannot change' using errcode='42501';
    end if;
    new.status:=case when old.status='approved' then 'approved' else 'pending' end;
  elsif tg_table_name='community_posts' then
    if new.author_id is distinct from old.author_id then
      raise exception 'author cannot change' using errcode='42501';
    end if;
    if old.kind='news' and new.kind is distinct from old.kind then
      raise exception 'news kind cannot be changed' using errcode='42501';
    end if;
    if new.kind='news' then
      new.status='pending';
    else
      new.status:=case when old.status='approved' then 'approved' else 'pending' end;
    end if;
  elsif tg_table_name='entity_photos' then
    if new.business_id is distinct from old.business_id
       or new.post_id is distinct from old.post_id then
      raise exception 'parent cannot change' using errcode='42501';
    end if;
    if new.post_id is not null then
      new.status='pending';
    else
      new.status:=case when old.status='approved' then 'approved' else 'pending' end;
    end if;
  else
    raise exception 'unexpected publication table';
  end if;
  return new;
end
$function$;

-- Notifications must recognize until-sold-out offers and keep event keys unique.
create or replace function nargis_growth_private.favorite_offer_v1()
returns trigger
language plpgsql
security definer
set search_path=''
as $function$
declare r record;
begin
  if new.status<> 'approved'
     or new.starts_at>now()
     or (not new.until_sold_out and (new.ends_at is null or new.ends_at<=now()))
     or new.merchant_enabled is distinct from true
     or new.merchant_deleted_at is not null
  then
    return new;
  end if;
  if tg_op='UPDATE'
     and old.status='approved'
     and old.merchant_enabled is distinct from false
  then
    return new;
  end if;
  for r in
    select distinct f.user_id
    from public.favorites f
    join public.businesses b on b.id=f.business_id
    where f.business_id=new.business_id
      and f.created_at<=new.created_at
      and b.status='approved'
      and not b.paused
      and b.deleted_at is null
      and f.user_id<>b.owner_id
    order by f.user_id
    limit 300
  loop
    perform nargis_growth_private.auto_notice_v1(
      r.user_id,'resident','offer:'||new.id,'عرض جديد من محلاتك المفضلة',
      'فيه عرض جديد من نشاط أضفته للمفضلة. افتح التطبيق وشوف التفاصيل.',
      '#offers-ui',greatest(now(),new.starts_at)
    );
  end loop;
  return new;
end
$function$;

revoke all on function nargis_growth_private.favorite_offer_v1() from public,anon,authenticated;

create or replace function nargis_growth_private.personal_interest_new_offer_v1()
returns trigger
language plpgsql
security definer
set search_path=''
as $function$
declare r record; v_business public.businesses%rowtype;
begin
  if new.status<> 'approved'
     or new.starts_at>now()
     or (not new.until_sold_out and (new.ends_at is null or new.ends_at<=now()))
     or new.merchant_enabled is distinct from true
     or new.merchant_deleted_at is not null
  then
    return new;
  end if;
  if tg_op='UPDATE'
     and old.status='approved'
     and old.starts_at<=now()
     and (old.until_sold_out or old.ends_at>now())
  then
    return new;
  end if;
  select b.* into v_business
  from public.businesses b
  where b.id=new.business_id
    and b.status='approved'
    and not b.paused
    and b.deleted_at is null;
  if v_business.id is null then
    return new;
  end if;
  for r in
    select distinct s.user_id
    from nargis_growth_private.personal_search_signals_v1 s
    join public.profiles p on p.id=s.user_id and p.area_id=s.area_id
    where s.area_id=v_business.area_id
      and s.last_interacted_at>=now()-interval '30 days'
      and nargis_growth_private.personal_interest_category_v1(s.topic)=v_business.category_id
      and s.user_id is distinct from v_business.owner_id
    order by s.user_id
    limit 300
  loop
    perform nargis_growth_private.queue_personal_interest_notice_v1(
      r.user_id,'personal-offer:'||new.id,'offer',new.id,
      'عرض جديد يناسب اهتمامك',
      'ظهر عرض جديد في منطقتك ضمن مجال بحثت عنه وتفاعلت مع نتائجه.',
      '#listing/offer/'||new.id
    );
  end loop;
  return new;
end
$function$;

revoke all on function nargis_growth_private.personal_interest_new_offer_v1()
  from public,anon,authenticated;
