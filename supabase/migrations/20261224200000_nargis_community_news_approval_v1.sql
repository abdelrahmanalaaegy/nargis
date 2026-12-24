-- User-submitted local news is a proposal until an authorized admin approves it.
-- Existing approved news remains published; this migration does not backfill or rewrite posts.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '30s';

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

  if tg_table_name = 'community_posts' then
    if new.kind = 'news'
       and char_length(btrim(coalesce(new.source, ''))) < 3 then
      raise exception 'news source is required' using errcode = '23514';
    end if;
  end if;

  if tg_op = 'UPDATE'
     and exists (select 1 from public.admin_members where user_id = uid) then
    return new;
  end if;

  if new.status not in ('pending', 'approved') then
    raise exception 'owner cannot set moderation state' using errcode = '42501';
  end if;

  if tg_op = 'INSERT' then
    if tg_table_name = 'businesses' then
      new.status := 'pending';
    elsif tg_table_name = 'community_posts' then
      if new.kind = 'news'
         and not exists (select 1 from public.admin_members where user_id = uid) then
        new.status := 'pending';
      else
        new.status := 'approved';
      end if;
    elsif tg_table_name = 'entity_photos' then
      -- A community-post photo is reviewed separately from its parent post.
      -- Business activity photos retain their existing direct-publication flow.
      new.status := case when new.post_id is not null then 'pending' else 'approved' end;
    else
      new.status := 'approved';
    end if;
    return new;
  end if;

  if old.status = 'suspended' then
    raise exception 'moderation suspension' using errcode = '42501';
  end if;

  if tg_table_name = 'businesses' then
    if new.owner_id is distinct from old.owner_id then
      raise exception 'owner cannot change' using errcode = '42501';
    end if;
    if old.status = 'approved'
       and new.name is not distinct from old.name
       and new.category_id is not distinct from old.category_id
       and new.subcategory_id is not distinct from old.subcategory_id
       and new.area_id is not distinct from old.area_id then
      new.status := 'approved';
    else
      new.status := 'pending';
    end if;
  elsif tg_table_name in ('catalog_items', 'offers') then
    if new.business_id is distinct from old.business_id then
      raise exception 'parent cannot change' using errcode = '42501';
    end if;
    new.status := case when old.status = 'approved' then 'approved' else 'pending' end;
  elsif tg_table_name = 'request_replies' then
    if new.business_id is distinct from old.business_id
       or new.post_id is distinct from old.post_id then
      raise exception 'reply parent cannot change' using errcode = '42501';
    end if;
    new.status := case when old.status = 'approved' then 'approved' else 'pending' end;
  elsif tg_table_name = 'community_posts' then
    if new.author_id is distinct from old.author_id then
      raise exception 'author cannot change' using errcode = '42501';
    end if;
    if old.kind = 'news' and new.kind is distinct from old.kind then
      raise exception 'news kind cannot be changed by its author' using errcode = '42501';
    end if;
    if new.kind = 'news' then
      -- Any owner edit to a news item returns it to the admin queue.
      new.status := 'pending';
    else
      new.status := case when old.status = 'approved' then 'approved' else 'pending' end;
    end if;
  elsif tg_table_name = 'entity_photos' then
    if new.business_id is distinct from old.business_id
       or new.post_id is distinct from old.post_id then
      raise exception 'photo parent cannot change' using errcode = '42501';
    end if;
    if new.post_id is not null then
      new.status := 'pending';
    else
      new.status := case when old.status = 'approved' then 'approved' else 'pending' end;
    end if;
  else
    raise exception 'unexpected publication table';
  end if;

  return new;
end
$function$;

drop policy if exists community_owner_insert on public.community_posts;
create policy community_owner_insert
  on public.community_posts
  for insert
  to authenticated
  with check (
    author_id = (select auth.uid())
    and (
      (kind = 'news' and (
        status = 'pending'
        or (
          status = 'approved'
          and exists (
            select 1 from public.admin_members a
            where a.user_id = (select auth.uid())
          )
        )
      ))
      or (kind <> 'news' and status = 'approved')
    )
    and not closed
    and expires_at > now()
    and exists (
      select 1
      from public.app_sections s
      where s.id = case community_posts.kind
        when 'request' then 'requests'
        when 'urgent_service' then 'requests'
        when 'news' then 'news'
        when 'lost' then 'lost'
        when 'found' then 'lost'
        when 'used' then 'used'
        when 'job' then 'jobs'
        when 'initiative' then 'community'
        else null
      end
      and s.is_enabled
    )
  );

comment on policy community_owner_insert on public.community_posts is
  'Community members may submit news only as pending proposals; approved news inserts are reserved for admins.';

commit;
