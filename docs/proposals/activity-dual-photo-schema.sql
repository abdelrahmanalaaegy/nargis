-- Proposal only — DO NOT APPLY to production until the owner approves.
-- Enables two independently moderated business photos while retaining every legacy row.
-- No Storage bucket or Storage policy changes are included. One narrow table RLS policy is proposed below.

begin;

alter table public.entity_photos
  add column if not exists photo_kind text not null default 'legacy';

alter table public.entity_photos
  add constraint entity_photos_photo_kind_check
  check (photo_kind in ('legacy', 'card', 'cover'));

-- The current business_id unique constraint prevents two rows (card + cover).
-- Keep the unique post_id constraint unchanged.
alter table public.entity_photos
  drop constraint if exists entity_photos_business_id_key;

-- Current production validation accepts JPEG only; allow WebP produced client-side too.
alter table public.entity_photos
  drop constraint if exists entity_photos_image_b64_check;
alter table public.entity_photos
  add constraint entity_photos_image_b64_check
  check (
    length(image_b64) between 16 and 128000
    and length(image_b64) % 4 = 0
    and (
      image_b64 ~ '^/9j/[A-Za-z0-9+/]*={0,2}

-- The existing upload path already has INSERT permission for these legacy columns.
-- Add only the new column to the existing column-level INSERT grant.
grant insert (business_id, post_id, image_b64, photo_kind)
  on table public.entity_photos to authenticated;

-- The current permissive owner INSERT policy accepts approved rows only.
-- Add a narrow pending-only policy for business owners; existing restrictive
-- session and not-deleted guards remain in force.
create policy photos_owner_insert_pending_dual_v1
  on public.entity_photos
  for insert
  to authenticated
  with check (
    status = 'pending'
    and business_id is not null
    and post_id is null
    and exists (
      select 1
      from public.businesses b
      where b.id = entity_photos.business_id
        and b.owner_id = (select auth.uid())
        and b.status <> 'suspended'
        and b.deleted_at is null
    )
  );

create index if not exists entity_photos_business_photo_review_idx
  on public.entity_photos (business_id, photo_kind, status, created_at desc)
  where business_id is not null;

commit;

-- Compatibility:
-- * Existing activity/post images get photo_kind='legacy' from the default.
-- * Legacy rows and their image_b64 payloads are not updated or deleted.
-- * New business card/cover images are inserted as separate pending rows.
-- * The UI continues selecting the newest approved row per kind, so the prior
--   approved image remains visible while a replacement is pending or rejected.

      or image_b64 ~ '^UklGR[A-Za-z0-9+/]*={0,2}

-- The existing upload path already has INSERT permission for these legacy columns.
-- Add only the new column to the existing column-level INSERT grant.
grant insert (business_id, post_id, image_b64, photo_kind)
  on table public.entity_photos to authenticated;

create index if not exists entity_photos_business_photo_review_idx
  on public.entity_photos (business_id, photo_kind, status, created_at desc)
  where business_id is not null;

commit;

-- Compatibility:
-- * Existing activity/post images get photo_kind='legacy' from the default.
-- * Legacy rows and their image_b64 payloads are not updated or deleted.
-- * New business card/cover images are inserted as separate pending rows.
-- * The UI continues selecting the newest approved row per kind, so the prior
--   approved image remains visible while a replacement is pending or rejected.

    )
  );

-- The existing upload path already has INSERT permission for these legacy columns.
-- Add only the new column to the existing column-level INSERT grant.
grant insert (business_id, post_id, image_b64, photo_kind)
  on table public.entity_photos to authenticated;

create index if not exists entity_photos_business_photo_review_idx
  on public.entity_photos (business_id, photo_kind, status, created_at desc)
  where business_id is not null;

commit;

-- Compatibility:
-- * Existing activity/post images get photo_kind='legacy' from the default.
-- * Legacy rows and their image_b64 payloads are not updated or deleted.
-- * New business card/cover images are inserted as separate pending rows.
-- * The UI continues selecting the newest approved row per kind, so the prior
--   approved image remains visible while a replacement is pending or rejected.
