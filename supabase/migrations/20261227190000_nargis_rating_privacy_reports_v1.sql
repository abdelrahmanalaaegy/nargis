begin;

-- Written rating comments are private to the activity owner and Nargis admins.
update nargis_private.business_ratings
set public_status='private'
where public_status is distinct from 'private';

-- Rating visibility is separate from written-comment privacy.
alter table nargis_private.business_ratings
  add column if not exists is_hidden boolean not null default false;

-- Keep the old public RPC signature for deployed clients, but never return written comments.
create or replace function public.business_rating_public_comments(
  p_business_id uuid,
  p_limit integer default 20
)
returns table(
  business_id uuid,
  business_name text,
  stars smallint,
  comment text,
  owner_reply text,
  updated_at timestamptz
)
language sql
stable
security invoker
set search_path=''
as $function$
  select p_business_id, null::text, null::smallint, null::text, null::text, null::timestamptz
  where false
$function$;
revoke all on function public.business_rating_public_comments(uuid,integer) from public,anon,authenticated;
grant execute on function public.business_rating_public_comments(uuid,integer) to anon,authenticated;
-- The legacy internal implementation still contains the old approved-comment query.
-- Prevent direct calls through the internal schema; only the empty public compatibility RPC remains callable.
revoke all on function nargis_rating_internal.business_rating_public_comments(uuid,integer) from public,anon,authenticated;

create table if not exists nargis_private.business_rating_reports (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  reviewer_id uuid not null,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 3 and 500),
  status text not null default 'pending' check (status in ('pending','resolved','dismissed')),
  resolution_action text check (resolution_action in ('dismiss','hide','delete')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id,reviewer_id,reporter_id)
);
create index if not exists business_rating_reports_pending_created_idx
  on nargis_private.business_rating_reports(created_at desc)
  where status='pending';
alter table nargis_private.business_rating_reports enable row level security;
revoke all on table nargis_private.business_rating_reports from public,anon,authenticated;

create or replace function nargis_private.report_business_rating(
  p_business_id uuid,
  p_reviewer_id uuid,
  p_reason text
)
returns uuid
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_actor uuid := auth.uid();
  v_report_id uuid;
begin
  PERFORM nargis_private.require_active_session();
  if v_actor is null then
    raise exception 'authentication required' using errcode='42501';
  end if;
  if p_business_id is null or p_reviewer_id is null
     or p_reviewer_id=v_actor
     or char_length(btrim(coalesce(p_reason,''))) not between 3 and 500 then
    raise exception 'invalid rating report' using errcode='22023';
  end if;
  if not exists (
    select 1 from public.businesses b
    where b.id=p_business_id and b.owner_id=v_actor
  ) then
    raise exception 'business owner required' using errcode='42501';
  end if;
  if not exists (
    select 1 from nargis_private.business_ratings r
    where r.business_id=p_business_id and r.reviewer_id=p_reviewer_id
  ) then
    raise exception 'rating not found' using errcode='P0002';
  end if;

  insert into nargis_private.business_rating_reports(
    business_id,reviewer_id,reporter_id,reason
  ) values (
    p_business_id,p_reviewer_id,v_actor,btrim(p_reason)
  )
  on conflict (business_id,reviewer_id,reporter_id) do nothing
  returning id into v_report_id;

  if v_report_id is null then
    raise exception 'rating already reported' using errcode='23505';
  end if;
  return v_report_id;
end
$function$;
revoke all on function nargis_private.report_business_rating(uuid,uuid,text) from public,anon,authenticated;
grant execute on function nargis_private.report_business_rating(uuid,uuid,text) to authenticated;

create or replace function public.report_business_rating(
  p_business_id uuid,
  p_reviewer_id uuid,
  p_reason text
)
returns uuid
language sql
security invoker
set search_path=''
as $function$
  select nargis_private.report_business_rating(p_business_id,p_reviewer_id,p_reason)
$function$;
revoke all on function public.report_business_rating(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.report_business_rating(uuid,uuid,text) to authenticated;

create or replace function nargis_private.admin_business_rating_reports(
  p_business_id uuid default null,
  p_offset integer default 0
)
returns table(
  report_id uuid,
  business_id uuid,
  business_name text,
  reviewer_id uuid,
  stars smallint,
  rating_comment text,
  report_reason text,
  status text,
  resolution_action text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path=''
as $function$
declare
  v_actor uuid := auth.uid();
begin
  PERFORM nargis_private.require_active_session();
  if v_actor is null or not exists (
    select 1 from public.admin_members a where a.user_id=v_actor
  ) then
    raise exception 'admin required' using errcode='42501';
  end if;

  return query
  select q.id,q.business_id,coalesce(b.name,'نشاط محذوف'),q.reviewer_id,r.stars,r.reason,q.reason,q.status,q.resolution_action,q.created_at
  from nargis_private.business_rating_reports q
  left join public.businesses b on b.id=q.business_id
  left join nargis_private.business_ratings r
    on r.business_id=q.business_id and r.reviewer_id=q.reviewer_id
  where (p_business_id is null or q.business_id=p_business_id)
  order by (q.status='pending') desc,q.created_at desc
  limit 25 offset greatest(0,least(coalesce(p_offset,0),10000));
end
$function$;
revoke all on function nargis_private.admin_business_rating_reports(uuid,integer) from public,anon,authenticated;
grant execute on function nargis_private.admin_business_rating_reports(uuid,integer) to authenticated;

create or replace function public.admin_business_rating_reports(
  p_business_id uuid default null,
  p_offset integer default 0
)
returns table(
  report_id uuid,
  business_id uuid,
  business_name text,
  reviewer_id uuid,
  stars smallint,
  rating_comment text,
  report_reason text,
  status text,
  resolution_action text,
  created_at timestamptz
)
language sql
stable
security invoker
set search_path=''
as $function$
  select * from nargis_private.admin_business_rating_reports(p_business_id,p_offset)
$function$;
revoke all on function public.admin_business_rating_reports(uuid,integer) from public,anon,authenticated;
grant execute on function public.admin_business_rating_reports(uuid,integer) to authenticated;

create or replace function nargis_private.resolve_business_rating_report(
  p_report_id uuid,
  p_action text
)
returns boolean
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_actor uuid := auth.uid();
  v_report nargis_private.business_rating_reports%rowtype;
  v_old_status text;
begin
  PERFORM nargis_private.require_active_session();
  if v_actor is null or not exists (
    select 1 from public.admin_members a where a.user_id=v_actor
  ) then
    raise exception 'admin required' using errcode='42501';
  end if;
  if p_action is null or p_action not in ('dismiss','hide','delete') then
    raise exception 'invalid report action' using errcode='22023';
  end if;

  select * into v_report
  from nargis_private.business_rating_reports
  where id=p_report_id and status='pending'
  for update;
  if not found then
    raise exception 'report is not pending' using errcode='40001';
  end if;

  if p_action='hide' then
    update nargis_private.business_ratings
    set is_hidden=true
    where business_id=v_report.business_id and reviewer_id=v_report.reviewer_id;
  elsif p_action='delete' then
    delete from nargis_private.business_ratings
    where business_id=v_report.business_id and reviewer_id=v_report.reviewer_id;
  end if;

  update nargis_private.business_rating_reports
  set status=case when p_action='dismiss' then 'dismissed' else 'resolved' end,
      resolution_action=p_action,reviewed_by=v_actor,reviewed_at=now(),updated_at=now()
  where id=p_report_id;

  insert into public.moderation_audit(actor_id,entity_type,entity_id,previous_status,new_status)
  values(v_actor,'business_rating_report',p_report_id::text,'pending',p_action);
  return true;
end
$function$;
revoke all on function nargis_private.resolve_business_rating_report(uuid,text) from public,anon,authenticated;
grant execute on function nargis_private.resolve_business_rating_report(uuid,text) to authenticated;

create or replace function public.resolve_business_rating_report(
  p_report_id uuid,
  p_action text
)
returns boolean
language sql
security invoker
set search_path=''
as $function$
  select nargis_private.resolve_business_rating_report(p_report_id,p_action)
$function$;
revoke all on function public.resolve_business_rating_report(uuid,text) from public,anon,authenticated;
grant execute on function public.resolve_business_rating_report(uuid,text) to authenticated;


-- A hidden rating must leave the public star aggregate as well as written comments.
-- The merchant-terms helper is optional here so this migration also runs independently
-- on main; when PR #264 is applied, the dynamic check starts enforcing its visibility gate.
create or replace function nargis_rating_internal.merchant_terms_visible_v1(p_owner_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path=''
as $function$
declare
  v_visible boolean;
begin
  if to_regprocedure('nargis_private.merchant_terms_public_visible_v1(uuid)') is null then
    return true;
  end if;
  execute 'select nargis_private.merchant_terms_public_visible_v1($1)'
    into v_visible using p_owner_id;
  return coalesce(v_visible,false);
end
$function$;
revoke all on function nargis_rating_internal.merchant_terms_visible_v1(uuid) from public,anon,authenticated;

create or replace function nargis_rating_internal.business_rating_summary(p_business_id uuid)
returns table(average_stars numeric,rating_count bigint)
language sql
stable
security definer
set search_path=''
as $function$
  select round(avg(r.stars)::numeric,1),count(r.stars)::bigint
  from public.businesses b
  left join nargis_private.business_ratings r
    on r.business_id=b.id and not r.is_hidden
  where b.id=p_business_id
    and b.status='approved'
    and not b.paused
    and nargis_rating_internal.merchant_terms_visible_v1(b.owner_id)
  having count(b.id)>0
$function$;
revoke all on function nargis_rating_internal.business_rating_summary(uuid) from public;
grant execute on function nargis_rating_internal.business_rating_summary(uuid) to anon,authenticated;

create or replace function nargis_rating_internal.business_rating_summaries(p_business_ids uuid[])
returns table(business_id uuid,average_stars numeric,rating_count bigint)
language sql
stable
security definer
set search_path=''
as $function$
  select b.id,round(avg(r.stars)::numeric,1),count(r.stars)::bigint
  from public.businesses b
  left join nargis_private.business_ratings r
    on r.business_id=b.id and not r.is_hidden
  where b.id=any(coalesce(p_business_ids,array[]::uuid[]))
    and b.status='approved'
    and not b.paused
    and nargis_rating_internal.merchant_terms_visible_v1(b.owner_id)
  group by b.id
$function$;
revoke all on function nargis_rating_internal.business_rating_summaries(uuid[]) from public;
grant execute on function nargis_rating_internal.business_rating_summaries(uuid[]) to anon,authenticated;


-- Fail closed if any authenticated rating-report SECURITY DEFINER RPC is missing
-- the same active-session guard required by the project-wide V2 policy.
DO $rating_report_session_guards$
DECLARE
  v_signature text;
BEGIN
  FOREACH v_signature IN ARRAY ARRAY[
    'nargis_private.report_business_rating(uuid,uuid,text)',
    'nargis_private.admin_business_rating_reports(uuid,integer)',
    'nargis_private.resolve_business_rating_report(uuid,text)'
  ]
  LOOP
    IF position(
      'PERFORM nargis_private.require_active_session();'
      IN pg_get_functiondef(to_regprocedure(v_signature))
    ) = 0 THEN
      RAISE EXCEPTION 'Rating-report SECURITY DEFINER function is missing active-session guard: %', v_signature;
    END IF;
  END LOOP;
END
$rating_report_session_guards$;

commit;
