-- Server-side catalog moderation v1.
-- New merchant products are evaluated after the publication guard and before RLS checks.
-- Definite prohibited-content matches are rejected; possible duplicates are held for review;
-- clean products are auto-approved. Image content is deliberately not AI-classified here.

alter table public.catalog_items
  add column if not exists review_reason_code text,
  add column if not exists review_engine_version text,
  add column if not exists review_decided_at timestamptz;

create table if not exists nargis_private.catalog_item_auto_review_audit (
  id bigint generated always as identity primary key,
  catalog_item_id uuid not null,
  business_id uuid not null,
  decision text not null check (decision in ('approved','rejected','pending')),
  reason_code text,
  reason text,
  engine_version text not null,
  actor_id uuid,
  created_at timestamptz not null default now()
);

revoke all on nargis_private.catalog_item_auto_review_audit from public, anon, authenticated;

create or replace function nargis_private.preserve_catalog_item_owner_status()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if exists (
    select 1 from public.businesses b
    where b.id=old.business_id and b.owner_id=(select auth.uid())
  ) and not exists (
    select 1 from public.admin_members a where a.user_id=(select auth.uid())
  ) then
    if old.status in ('approved','pending','rejected')
       and (new.name is distinct from old.name
         or new.kind is distinct from old.kind
         or new.description is distinct from old.description
         or new.price is distinct from old.price) then
      -- Re-check every substantive merchant edit, including already-published products.
      new.status:='pending';
      new.review_reason:=null;
      new.review_reason_code:=null;
      new.review_engine_version:=null;
      new.review_decided_at:=null;
    else
      new.status:=old.status;
      new.review_reason:=old.review_reason;
      new.review_reason_code:=old.review_reason_code;
      new.review_engine_version:=old.review_engine_version;
      new.review_decided_at:=old.review_decided_at;
    end if;
  end if;
  return new;
end;
$function$;

create or replace function nargis_private.auto_review_catalog_item_v1()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_text text;
  v_normalized_name text;
  v_duplicate boolean := false;
  v_decision text := 'approved';
  v_reason_code text := null;
  v_reason text := null;
  v_should_evaluate boolean := false;
begin
  -- Service maintenance and administrators retain their established moderation path.
  if (select auth.uid()) is null
     or exists(select 1 from public.admin_members a where a.user_id=(select auth.uid())) then
    return new;
  end if;

  if tg_op='INSERT' then
    v_should_evaluate:=true;
  elsif tg_op='UPDATE'
     and old.status in ('approved','pending','rejected')
     and (new.name is distinct from old.name
       or new.kind is distinct from old.kind
       or new.description is distinct from old.description
       or new.price is distinct from old.price) then
    v_should_evaluate:=true;
  else
    new.review_reason:=old.review_reason;
    new.review_reason_code:=old.review_reason_code;
    new.review_engine_version:=old.review_engine_version;
    new.review_decided_at:=old.review_decided_at;
    return new;
  end if;

  v_text:=lower(coalesce(new.name,'')||' '||coalesce(new.description,''));
  v_normalized_name:=lower(regexp_replace(btrim(coalesce(new.name,'')),'[^[:alnum:]ء-ي]+','','g'));

  -- Enforce the same essential data contract on the server; client validation is not trusted.
  if char_length(btrim(coalesce(new.name,''))) not between 2 and 100
     or char_length(coalesce(new.description,'')) > 500
     or new.kind not in ('product','menu','service')
     or (new.price is not null and (new.price < 0 or new.price > 9999999999)) then
    v_decision:='rejected';
    v_reason_code:='invalid_fields';
    v_reason:='بيانات المنتج غير مكتملة أو تتجاوز الحدود المسموح بها. راجع الاسم والوصف والنوع والسعر ثم أعد الإرسال.';
  -- Definite prohibited goods/services only; unusual prices are never rejected automatically.
  elsif v_text ~ '(cocaine|heroin|methamphetamine|fentanyl|firearm|ammunition|explosive|مخدرات|كوكايين|هيروين|ميثامفيتامين|فنتانيل|سلاح ناري|ذخيرة|متفجرات)' then
    v_decision:='rejected';
    v_reason_code:='prohibited_content';
    v_reason:='المحتوى يتضمن سلعة أو خدمة غير مسموح بعرضها على المنصة. احذف هذا المحتوى وعدّل بيانات المنتج قبل إعادة الإرسال.';
  else
    select exists(
      select 1 from public.catalog_items c
      where c.business_id=new.business_id
        and c.kind=new.kind
        and c.id is distinct from new.id
        and c.merchant_deleted_at is null
        and c.status <> 'rejected'
        and lower(regexp_replace(btrim(c.name),'[^[:alnum:]ء-ي]+','','g'))=v_normalized_name
    ) into v_duplicate;

    if v_duplicate then
      v_decision:='pending';
      v_reason_code:='possible_duplicate';
      v_reason:='قد يكون هذا المنتج مكررًا داخل نشاطك. سيُراجع تلقائيًا قبل ظهوره للعملاء.';
    end if;
  end if;

  new.status:=v_decision;
  new.review_reason:=v_reason;
  new.review_reason_code:=v_reason_code;
  new.review_engine_version:='catalog-rules-v1';
  new.review_decided_at:=case when v_decision in ('approved','rejected') then now() else null end;

  insert into nargis_private.catalog_item_auto_review_audit
    (catalog_item_id,business_id,decision,reason_code,reason,engine_version,actor_id)
  values
    (new.id,new.business_id,new.status,new.review_reason_code,new.review_reason,new.review_engine_version,(select auth.uid()));

  return new;
end;
$function$;

revoke all on function nargis_private.auto_review_catalog_item_v1() from public, anon, authenticated;

drop trigger if exists zzzz_catalog_item_auto_review_v1 on public.catalog_items;
create trigger zzzz_catalog_item_auto_review_v1
before insert or update on public.catalog_items
for each row execute function nargis_private.auto_review_catalog_item_v1();

drop policy if exists catalog_items_owner_insert on public.catalog_items;
create policy catalog_items_owner_insert on public.catalog_items
for insert to authenticated
with check (
  status in ('pending','approved','rejected')
  and exists (
    select 1 from public.businesses b
    where b.id=business_id
      and b.owner_id=(select auth.uid())
      and b.status='approved'
      and b.deleted_at is null
  )
);

-- Pending/rejected product photos remain visible to their owner only.
-- The existing public photo reader additionally requires the parent catalog item to be approved.
drop policy if exists listing_photo_insert_v5 on public.listing_photos_v5;
create policy listing_photo_insert_v5 on public.listing_photos_v5
for insert to authenticated
with check (
  status='approved' and (
    exists(
      select 1 from public.catalog_items c join public.businesses b on b.id=c.business_id
      where c.id=catalog_id and c.status in ('pending','approved','rejected')
        and c.merchant_deleted_at is null
        and b.status='approved' and b.deleted_at is null and b.owner_id=(select auth.uid())
    )
    or exists(
      select 1 from public.offers o join public.businesses b on b.id=o.business_id
      where o.id=offer_id and o.status='approved'
        and b.status='approved' and b.deleted_at is null and b.owner_id=(select auth.uid())
    )
  )
);

drop policy if exists listing_photo_update_v5 on public.listing_photos_v5;
create policy listing_photo_update_v5 on public.listing_photos_v5
for update to authenticated
using (
  exists(select 1 from public.admin_members where user_id=(select auth.uid()))
  or (
    status='approved' and (
      exists(
        select 1 from public.catalog_items c join public.businesses b on b.id=c.business_id
        where c.id=catalog_id and c.status in ('pending','approved','rejected')
          and c.merchant_deleted_at is null
          and b.status='approved' and b.deleted_at is null and b.owner_id=(select auth.uid())
      )
      or exists(
        select 1 from public.offers o join public.businesses b on b.id=o.business_id
        where o.id=offer_id and o.status='approved'
          and b.status='approved' and b.deleted_at is null and b.owner_id=(select auth.uid())
      )
    )
  )
)
with check (
  exists(select 1 from public.admin_members where user_id=(select auth.uid()))
  or (
    status='approved' and review_reason is null and (
      exists(
        select 1 from public.catalog_items c join public.businesses b on b.id=c.business_id
        where c.id=catalog_id and c.status in ('pending','approved','rejected')
          and c.merchant_deleted_at is null
          and b.status='approved' and b.deleted_at is null and b.owner_id=(select auth.uid())
      )
      or exists(
        select 1 from public.offers o join public.businesses b on b.id=o.business_id
        where o.id=offer_id and o.status='approved'
          and b.status='approved' and b.deleted_at is null and b.owner_id=(select auth.uid())
      )
    )
  )
);


-- A rejected edit must be able to persist the new server decision (including a fresh rejection).
-- Replace the older broad update policy too: permissive RLS policies are OR-combined,
-- so leaving its old pending/approved-only check would block valid rejected decisions.
drop policy if exists nargis_deep_update_auth on public.catalog_items;
create policy nargis_deep_update_auth on public.catalog_items
for update to authenticated
using (
  exists(select 1 from public.admin_members a where a.user_id=(select auth.uid()))
  or (
    status <> 'suspended'
    and exists(
      select 1 from public.businesses b
      where b.id=business_id and b.owner_id=(select auth.uid())
        and b.status='approved' and b.deleted_at is null
    )
  )
)
with check (
  exists(select 1 from public.admin_members a where a.user_id=(select auth.uid()))
  or (
    status in ('pending','approved','rejected')
    and exists(
      select 1 from public.businesses b
      where b.id=business_id and b.owner_id=(select auth.uid())
        and b.status='approved' and b.deleted_at is null
    )
  )
);

drop policy if exists catalog_items_owner_update on public.catalog_items;
create policy catalog_items_owner_update on public.catalog_items
for update to authenticated
using (
  status <> 'suspended'
  and exists(
    select 1 from public.businesses b
    where b.id=business_id and b.owner_id=(select auth.uid())
      and b.status='approved' and b.deleted_at is null
  )
)
with check (
  status in ('pending','approved','rejected')
  and exists(
    select 1 from public.businesses b
    where b.id=business_id and b.owner_id=(select auth.uid())
      and b.status='approved' and b.deleted_at is null
  )
);
