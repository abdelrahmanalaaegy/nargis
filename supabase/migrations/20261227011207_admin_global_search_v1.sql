create extension if not exists pg_trgm with schema extensions;

create index if not exists businesses_name_search_trgm_idx
  on public.businesses using gin (name extensions.gin_trgm_ops);
create index if not exists businesses_description_search_trgm_idx
  on public.businesses using gin (description extensions.gin_trgm_ops);
create index if not exists catalog_items_name_search_trgm_idx
  on public.catalog_items using gin (name extensions.gin_trgm_ops);
create index if not exists catalog_items_description_search_trgm_idx
  on public.catalog_items using gin (description extensions.gin_trgm_ops);
create index if not exists offers_title_search_trgm_idx
  on public.offers using gin (title extensions.gin_trgm_ops);
create index if not exists offers_description_search_trgm_idx
  on public.offers using gin (description extensions.gin_trgm_ops);
create index if not exists community_posts_title_search_trgm_idx
  on public.community_posts using gin (title extensions.gin_trgm_ops);
create index if not exists community_posts_description_search_trgm_idx
  on public.community_posts using gin (description extensions.gin_trgm_ops);
create index if not exists request_replies_message_search_trgm_idx
  on public.request_replies using gin (message extensions.gin_trgm_ops);
create index if not exists reports_reason_search_trgm_idx
  on public.reports using gin (reason extensions.gin_trgm_ops);
create index if not exists loyalty_programs_reward_search_trgm_idx
  on public.loyalty_programs using gin (reward extensions.gin_trgm_ops);
create index if not exists group_campaigns_title_search_trgm_idx
  on public.group_campaigns using gin (title extensions.gin_trgm_ops);
create index if not exists group_campaigns_description_search_trgm_idx
  on public.group_campaigns using gin (description extensions.gin_trgm_ops);
create index if not exists moderation_appeals_message_search_trgm_idx
  on public.moderation_appeals using gin (message extensions.gin_trgm_ops);
create index if not exists account_requests_message_search_trgm_idx
  on public.account_requests using gin (message extensions.gin_trgm_ops);
create index if not exists profiles_display_name_search_trgm_idx
  on public.profiles using gin (display_name extensions.gin_trgm_ops);

create or replace function public.admin_global_search_v1(p_query text)
returns table(
  entity_type text,
  entity_id uuid,
  title text,
  subtitle text,
  status text,
  created_at timestamptz,
  target_hash text
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_session uuid;
  v_query text := left(trim(coalesce(p_query, '')), 80);
  v_pattern text;
begin
  perform nargis_private.require_active_session();

  if v_user is null then
    raise exception 'admin access required' using errcode = '42501';
  end if;

  v_session := (auth.jwt()->>'session_id')::uuid;
  if not nargis_private.is_account_access_allowed(v_user, v_session)
     or not exists (select 1 from public.admin_members a where a.user_id = v_user) then
    raise exception 'admin access required' using errcode = '42501';
  end if;

  if length(v_query) < 2 then
    return;
  end if;

  v_pattern := '%' ||
    replace(replace(v_query, chr(37), chr(92) || chr(37)), chr(95), chr(92) || chr(95)) ||
    '%';

  return query
  with matches(entity_type, entity_id, title, subtitle, status, created_at, target_hash) as (
    select 'businesses'::text, b.id, b.name,
      left(coalesce(b.description, ''), 180), b.status, b.created_at,
      ('#exact-review/businesses/' || b.id::text)
    from public.businesses b
    where b.name ilike v_pattern escape E'\\'
       or b.description ilike v_pattern escape E'\\'
       or coalesce(b.public_location, '') ilike v_pattern escape E'\\'

    union all
    select 'catalog_items', c.id, c.name,
      left(coalesce(c.description, ''), 180), c.status, c.created_at,
      ('#exact-review/catalog_items/' || c.id::text)
    from public.catalog_items c
    where c.name ilike v_pattern escape E'\\'
       or c.description ilike v_pattern escape E'\\'

    union all
    select 'offers', o.id, o.title,
      left(coalesce(o.description, ''), 180), o.status, o.created_at,
      ('#exact-review/offers/' || o.id::text)
    from public.offers o
    where o.title ilike v_pattern escape E'\\'
       or o.description ilike v_pattern escape E'\\'

    union all
    select 'community_posts', p.id, p.title,
      left(coalesce(p.description, ''), 180), p.status, p.created_at,
      ('#exact-review/community_posts/' || p.id::text)
    from public.community_posts p
    where p.title ilike v_pattern escape E'\\'
       or p.description ilike v_pattern escape E'\\'

    union all
    select 'request_replies', r.id, 'رد على طلب',
      left(r.message, 180), r.status, r.created_at,
      ('#exact-review/request_replies/' || r.id::text)
    from public.request_replies r
    where r.message ilike v_pattern escape E'\\'

    union all
    select 'business_verifications', v.business_id, b.name,
      'طلب توثيق نشاط', v.status, v.created_at,
      ('#exact-review/business_verifications/' || v.business_id::text)
    from public.business_verifications v
    join public.businesses b on b.id = v.business_id
    where b.name ilike v_pattern escape E'\\'

    union all
    select 'reports', r.id, 'بلاغ',
      left(r.reason, 180), r.status, r.created_at,
      ('#exact-review/reports/' || r.id::text)
    from public.reports r
    where r.reason ilike v_pattern escape E'\\'

    union all
    select 'loyalty_programs', l.id, b.name,
      left(l.reward, 180), l.status, l.created_at,
      ('#exact-review/loyalty_programs/' || l.id::text)
    from public.loyalty_programs l
    join public.businesses b on b.id = l.business_id
    where l.reward ilike v_pattern escape E'\\'
       or b.name ilike v_pattern escape E'\\'

    union all
    select 'group_campaigns', g.id, g.title,
      left(g.description, 180), g.status, g.created_at,
      ('#exact-review/group_campaigns/' || g.id::text)
    from public.group_campaigns g
    where g.title ilike v_pattern escape E'\\'
       or g.description ilike v_pattern escape E'\\'

    union all
    select 'entity_photos', ep.id, coalesce(b.name, p.title, 'صورة'),
      'صورة نشاط أو منشور', ep.status, ep.created_at,
      '#photo-review/0/pending'
    from public.entity_photos ep
    left join public.businesses b on b.id = ep.business_id
    left join public.community_posts p on p.id = ep.post_id
    where coalesce(b.name, '') ilike v_pattern escape E'\\'
       or coalesce(p.title, '') ilike v_pattern escape E'\\'

    union all
    select 'moderation_appeals', a.id, 'اعتراض على ' || a.entity_type,
      left(a.message, 180), a.status, a.created_at,
      '#request-admin/moderation_appeals/pending/0'
    from public.moderation_appeals a
    where a.message ilike v_pattern escape E'\\'
       or coalesce(a.response, '') ilike v_pattern escape E'\\'
       or a.entity_type ilike v_pattern escape E'\\'

    union all
    select 'account_requests', ar.id,
      coalesce(nullif(pr.display_name, ''), nullif(u.email, ''), 'طلب حساب'),
      left(ar.kind || ' · ' || ar.message, 180), ar.status, ar.created_at,
      '#request-admin/account_requests/pending/0'
    from public.account_requests ar
    left join public.profiles pr on pr.id = ar.requester_id
    left join auth.users u on u.id = ar.requester_id
    where ar.kind ilike v_pattern escape E'\\'
       or ar.message ilike v_pattern escape E'\\'
       or coalesce(pr.display_name, '') ilike v_pattern escape E'\\'
       or coalesce(u.email, '') ilike v_pattern escape E'\\'

    union all
    select 'accounts', pr.id,
      coalesce(nullif(pr.display_name, ''), u.email, 'حساب'),
      coalesce(u.email, ''), 'account', pr.created_at,
      ('#admin-accounts/0/' || coalesce(u.email, pr.display_name, ''))
    from public.profiles pr
    join auth.users u on u.id = pr.id
    where pr.display_name ilike v_pattern escape E'\\'
       or coalesce(u.email, '') ilike v_pattern escape E'\\'
  )
  select m.entity_type, m.entity_id, m.title, m.subtitle, m.status, m.created_at, m.target_hash
  from matches m
  order by case when m.title ilike v_query || '%' then 0 else 1 end,
           m.created_at desc
  limit 50;
end
$function$;

revoke all on function public.admin_global_search_v1(text) from public, anon;
grant execute on function public.admin_global_search_v1(text) to authenticated;
