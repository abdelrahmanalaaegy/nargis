-- Allow the owner to attach a listing photo while an offer is awaiting moderation.
-- Enforce compact copy on new offers and edited copy fields only.
-- Legacy offers with longer text remain manageable until their text is edited.
create or replace function nargis_private.enforce_merchant_offer_copy_limits_v1()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public, nargis_private
as $offer_copy_limits$
begin
  if tg_op = 'INSERT' or new.title is distinct from old.title then
    if char_length(trim(new.title)) not between 2 and 50 then
      raise exception 'offer title must contain between 2 and 50 characters' using errcode='23514';
    end if;
  end if;
  if tg_op = 'INSERT' or new.description is distinct from old.description then
    if char_length(new.description) not between 5 and 140 then
      raise exception 'offer description must contain between 5 and 140 characters' using errcode='23514';
    end if;
  end if;
  return new;
end;
$offer_copy_limits$;

drop trigger if exists enforce_merchant_offer_copy_limits_v1 on public.offers;
create trigger enforce_merchant_offer_copy_limits_v1
before insert or update of title, description on public.offers
for each row execute function nargis_private.enforce_merchant_offer_copy_limits_v1();

-- Public visibility remains controlled exclusively by listing_photo_public_v5 and offers_public.
-- Catalog photo writes also honor the administrator archive lock.
-- The existing public SELECT policy remains authoritative; this migration changes owner writes only.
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
      exists(
        select 1
        from public.catalog_items c
        join public.businesses b on b.id=c.business_id
        where c.id=p_catalog_id
          and c.status in ('pending','approved','rejected')
          and c.merchant_deleted_at is null
          and c.admin_deleted_at is null
          and b.status='approved'
          and b.deleted_at is null
          and b.owner_id=(select auth.uid())
      )
      or exists(
        select 1
        from public.offers o
        join public.businesses b on b.id=o.business_id
        where o.id=p_offer_id
          and o.status in ('pending','approved','rejected')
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

do $assert_offer_photo_policy$
declare
  parent_guard text;
begin
  select p.prosrc into parent_guard
  from pg_proc p
  join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='nargis_private'
    and p.proname='can_manage_listing_photo_parent_v1'
    and pg_get_function_identity_arguments(p.oid)='p_catalog_id uuid, p_offer_id uuid';

  if parent_guard is null
     or position('o.status in (''pending'',''approved'',''rejected'')' in parent_guard)=0
     or position('b.owner_id=(select auth.uid())' in parent_guard)=0
     or position('b.deleted_at is null' in parent_guard)=0 then
    raise exception 'offer photo owner guard does not allow only an active owner of a non-deleted business';
  end if;

  if not has_function_privilege('authenticated','nargis_private.can_manage_listing_photo_parent_v1(uuid,uuid)','EXECUTE')
     or has_function_privilege('anon','nargis_private.can_manage_listing_photo_parent_v1(uuid,uuid)','EXECUTE') then
    raise exception 'listing photo parent helper grants are not restricted to authenticated users';
  end if;
end
$assert_offer_photo_policy$;
