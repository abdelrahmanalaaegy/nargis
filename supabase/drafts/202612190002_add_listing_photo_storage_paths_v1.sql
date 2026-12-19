-- لا تُطبَّق قبل تأكيد الـ backup
-- DRAFT ONLY: additive columns; do not apply until the owner confirms a verified backup.
-- No data is deleted, rewritten, or truncated by this migration.
alter table public.entity_photos
  add column if not exists storage_path text,
  add column if not exists thumb_path text;

alter table public.listing_photos_v5
  add column if not exists storage_path text,
  add column if not exists thumb_path text;

comment on column public.entity_photos.storage_path is
  'DRAFT image migration: path to 1024px WebP object; image_b64 remains intact.';
comment on column public.entity_photos.thumb_path is
  'DRAFT image migration: path to 320px WebP thumbnail; image_b64 remains intact.';
comment on column public.listing_photos_v5.storage_path is
  'DRAFT image migration: path to 1024px WebP object; image_b64 remains intact.';
comment on column public.listing_photos_v5.thumb_path is
  'DRAFT image migration: path to 320px WebP thumbnail; image_b64 remains intact.';
