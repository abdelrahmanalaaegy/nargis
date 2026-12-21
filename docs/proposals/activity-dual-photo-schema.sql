-- Proposal only — DO NOT APPLY to production until the owner approves.
-- Enables two independently moderated business photos while retaining every legacy row.
-- No Storage bucket or Storage policy changes are included. One narrow table RLS policy is proposed below.

begin;

set local lock_timeout = '3s';
set local statement_timeout = '30s';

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
      image_b64 ~ '^/9j/[A-Za-z0-9+/]*={0,2}$'
      or image_b64 ~ '^UklGR[A-Za-z0-9+/]*={0,2}$'
    )
  );

-- Add the new column to the existing column-level INSERT grant.
grant insert (business_id, post_id, image_b64, photo_kind)
  on table public.entity_photos to authenticated;

-- The legacy permissive owner policy covered BOTH business photos and
-- community-post photos, and allowed status='approved' (moderation bypass).
-- Replace it with a pending-only policy that preserves both ownership paths.
drop policy if exists photos_owner_insert on public.entity_photos;

create policy photos_owner_insert_pending_dual_v1
  on public.entity_photos
  for insert
  to authenticated
  with check (
    status = 'pending'
    and (
      (
        business_id is not null
        and post_id is null
        and exists (
          select 1
          from public.businesses b
          where b.id = entity_photos.business_id
            and b.owner_id = (select auth.uid())
            and b.status <> 'suspended'
            and b.deleted_at is null
        )
      )
      or (
        business_id is null
        and post_id is not null
        and exists (
          select 1
          from public.community_posts p
          where p.id = entity_photos.post_id
            and p.author_id = (select auth.uid())
            and p.status <> 'suspended'
            and not p.closed
            and p.expires_at > now()
        )
      )
    )
  );

-- The live owner UPDATE policy also accepted status='approved'. Without
-- tightening it, owners could bypass moderation after a pending INSERT.
-- Admin updates remain intact. Owners may edit an existing non-suspended row,
-- but WITH CHECK forces the resulting row back to pending for moderation.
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
      status = 'pending'
      and (
        exists (
          select 1 from public.businesses b
          where b.id = entity_photos.business_id
            and b.owner_id = (select auth.uid())
            and b.status <> 'suspended'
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
  );

create index if not exists entity_photos_business_photo_review_idx
  on public.entity_photos (business_id, photo_kind, status, created_at desc)
  where business_id is not null;

commit;

-- Compatibility:
-- * Existing activity/post images get photo_kind='legacy' from the default.
-- * Legacy rows and their image_b64 payloads are not updated or deleted.
-- * New business card/cover images are inserted as separate pending rows.
-- * The UI selects the newest approved row per kind, so the prior approved
--   image remains visible while a replacement is pending or rejected.
