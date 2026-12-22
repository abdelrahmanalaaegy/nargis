-- Complete schema prerequisites and publish business activity photos immediately.
-- This migration is compatible with production's legacy policy names and with
-- staging databases where the dual-photo proposal schema was already applied.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '30s';

alter table public.entity_photos
  add column if not exists photo_kind text not null default 'legacy';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.entity_photos'::regclass
      and conname = 'entity_photos_photo_kind_check'
  ) then
    alter table public.entity_photos
      add constraint entity_photos_photo_kind_check
      check (photo_kind in ('legacy', 'card', 'cover'));
  end if;
end
$$;

-- Allow two independently managed business images while preserving every
-- existing legacy image row and the one-photo-per-community-post constraint.
alter table public.entity_photos
  drop constraint if exists entity_photos_business_id_key;

-- Keep the existing 128 KB cap while accepting browser-produced WebP.
alter table public.entity_photos
  drop constraint if exists entity_photos_image_b64_check;
alter table public.entity_photos
  add constraint entity_photos_image_b64_check
  check (
    length(image_b64) between 16 and 128000
    and length(image_b64) % 4 = 0
    and (
      image_b64 ~ '^/9j/[A-Za-z0-9+/]*={0,2}$'
      or image_b64 ~ '^UklGR[A-Za-z0-9+/]*={0,2}$'
    )
  );

create index if not exists entity_photos_business_photo_review_idx
  on public.entity_photos (business_id, photo_kind, status, created_at desc)
  where business_id is not null;

grant insert (business_id, post_id, image_b64, photo_kind, status)
  on table public.entity_photos to authenticated;

-- Remove both production's legacy policy and the intermediate staging policy.
drop policy if exists photos_owner_insert on public.entity_photos;
drop policy if exists photos_owner_insert_pending_dual_v1 on public.entity_photos;

create policy photos_owner_insert_direct_business_v2
  on public.entity_photos
  for insert
  to authenticated
  with check (
    (
      business_id is not null
      and post_id is null
      and photo_kind in ('card', 'cover')
      and status = 'approved'
      and exists (
        select 1 from public.businesses b
        where b.id = entity_photos.business_id
          and b.owner_id = (select auth.uid())
          and b.status <> 'suspended'
          and b.deleted_at is null
      )
    )
    or (
      business_id is null
      and post_id is not null
      and status = 'pending'
      and exists (
        select 1 from public.community_posts p
        where p.id = entity_photos.post_id
          and p.author_id = (select auth.uid())
          and p.status <> 'suspended'
          and not p.closed
          and p.expires_at > now()
      )
    )
  );

-- Replace the older owner/admin update policies with one explicit policy.
-- The restrictive active-session and business-not-deleted guards are untouched.
drop policy if exists photos_owner_update on public.entity_photos;
drop policy if exists photos_admin_update on public.entity_photos;
drop policy if exists nargis_deep_update_auth on public.entity_photos;

create policy nargis_deep_update_auth
  on public.entity_photos
  for update
  to authenticated
  using (
    exists (select 1 from public.admin_members a where a.user_id = (select auth.uid()))
    or (
      status <> 'suspended'
      and (
        exists (
          select 1 from public.businesses b
          where b.id = entity_photos.business_id
            and b.owner_id = (select auth.uid())
            and b.status <> 'suspended'
            and b.deleted_at is null
        )
        or exists (
          select 1 from public.community_posts p
          where p.id = entity_photos.post_id
            and p.author_id = (select auth.uid())
            and p.status <> 'suspended'
            and not p.closed
            and p.expires_at > now()
        )
      )
    )
  )
  with check (
    exists (select 1 from public.admin_members a where a.user_id = (select auth.uid()))
    or (
      business_id is not null
      and post_id is null
      and photo_kind in ('card', 'cover')
      and status = 'approved'
      and exists (
        select 1 from public.businesses b
        where b.id = entity_photos.business_id
          and b.owner_id = (select auth.uid())
          and b.status <> 'suspended'
          and b.deleted_at is null
      )
    )
    or (
      business_id is null
      and post_id is not null
      and status = 'pending'
      and exists (
        select 1 from public.community_posts p
        where p.id = entity_photos.post_id
          and p.author_id = (select auth.uid())
          and p.status <> 'suspended'
          and not p.closed
          and p.expires_at > now()
      )
    )
  );

commit;
