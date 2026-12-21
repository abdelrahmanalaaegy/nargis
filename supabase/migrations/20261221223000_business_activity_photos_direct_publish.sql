-- Publish business activity photos immediately while retaining moderation for community photos.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '30s';

grant insert (business_id, post_id, image_b64, photo_kind, status)
  on table public.entity_photos to authenticated;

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
