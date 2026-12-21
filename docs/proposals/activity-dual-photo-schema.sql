-- Proposal only — DO NOT APPLY to production until the owner approves.
-- Enables two independently moderated business photos while retaining every legacy row.
-- No Storage bucket or RLS policy changes are included.

begin;

alter table public.entity_photos
  add column if not exists photo_kind text not null default 'legacy';

alter table public.entity_photos
  add constraint entity_photos_photo_kind_check
  check (photo_kind in ('legacy', 'card', 'cover'));

-- The current unique business_id index prevents two rows (card + cover).
-- Keep the unique post_id index unchanged.
drop index if exists public.entity_photos_business_id_key;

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
