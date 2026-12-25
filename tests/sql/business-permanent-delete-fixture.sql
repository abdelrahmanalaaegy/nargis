\set ON_ERROR_STOP on
create role anon;
create role authenticated;

create schema auth;
create schema nargis_private;
create schema nargis_growth_private;
create schema nargis_ads_private;

create table auth.users(id uuid primary key);
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
create or replace function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb
$$;

create table public.businesses(
  id uuid primary key,
  owner_id uuid not null references auth.users(id),
  name text not null,
  status text not null default 'pending',
  paused boolean not null default false,
  admin_deleted_at timestamptz,
  review_revision bigint not null default 1
);

create or replace function nargis_private.is_account_access_allowed(p_user uuid,p_session uuid)
returns boolean language sql stable as $$ select p_user is not null and p_session is not null $$;
create or replace function nargis_private.require_active_session()
returns void language plpgsql stable as $$
begin
  if auth.uid() is null or auth.jwt()->>'session_id' is null then
    raise exception 'active user session required' using errcode='42501';
  end if;
end $$;
create or replace function nargis_private.v5_is_super_admin()
returns boolean language sql stable as $$
  select coalesce(current_setting('nargis.test_admin',true),'false')='true'
$$;

create table nargis_private.owner_invitation(claimed_by uuid);
create table nargis_private.admin_control_audit(
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  target_type text not null,
  target_id uuid not null,
  action text not null check (action in (
    'account_suspend','account_unsuspend','account_soft_delete','account_restore',
    'admin_grant','admin_revoke','business_pause','business_resume',
    'business_soft_delete','business_restore','business_hard_delete'
  )),
  reason text not null,
  before_state jsonb not null,
  after_state jsonb not null,
  created_at timestamptz not null default now()
);

create table public.ad_campaigns_v1(
  id uuid primary key,
  business_id uuid references public.businesses(id) on delete restrict,
  title text not null check (char_length(btrim(title)) between 2 and 80),
  target_kind text not null check (target_kind in ('business','product','offer','post','external')),
  target_value text not null check (
    char_length(target_value) between 1 and 1000 and
    ((target_kind='external' and target_value ~ '^https://[^[:space:]/@]+(/[^[:space:]]*)?$' and target_value !~ '@')
     or (target_kind<>'external' and target_value ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'))
  ),
  placements text[] not null default ARRAY['A01']::text[] check (
    cardinality(placements) between 1 and 10 and array_position(placements,null) is null
    and placements <@ ARRAY['A01','A02','A03','A04','A05','A06','A07','A08','A09','A10']::text[]
  ),
  topics text[] not null default '{}' check (cardinality(topics)<=30 and array_position(topics,null) is null),
  keywords text[] not null default '{}' check (
    cardinality(keywords)<=30 and array_position(keywords,null) is null
    and char_length(array_to_string(keywords,' '))<=2000
  ),
  areas text[] not null default ARRAY['all']::text[] check (
    cardinality(areas) between 1 and 3 and array_position(areas,null) is null
    and areas <@ ARRAY['all','n1','n2']::text[]
  ),
  paused_at timestamptz,
  paused_by uuid references auth.users(id),
  pause_reason text,
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null default (now()+interval '1 day'),
  enabled boolean not null default true,
  approval_status text not null default 'approved' check (approval_status in ('draft','approved','rejected')),
  payment_status text not null default 'confirmed' check (payment_status in ('pending','confirmed')),
  lifecycle_status text not null default 'active' check (lifecycle_status in ('active','paused','cancelled')),
  priority smallint not null default 0 check (priority between 0 and 100),
  quality smallint not null default 0 check (quality between 0 and 100),
  cancelled_at timestamptz,
  cancelled_by uuid references auth.users(id),
  cancellation_reason text,
  check (ends_at>starts_at)
);

create table public.ad_merchant_requests_v2(
  id uuid primary key,
  business_id uuid not null references public.businesses(id) on delete restrict,
  campaign_id uuid references public.ad_campaigns_v1(id) on delete restrict,
  status text not null check (status in ('pending','approved','rejected','expired','cancelled')),
  title text not null check (char_length(btrim(title)) between 2 and 80),
  placements text[] not null default ARRAY['A01']::text[] check (
    cardinality(placements) between 1 and 10 and array_position(placements,null) is null
    and placements <@ ARRAY['A01','A02','A03','A04','A05','A06','A07','A08','A09','A10']::text[]
  ),
  creative_b64 text not null check (char_length(creative_b64) between 4 and 2000000 and creative_b64 ~ '^[A-Za-z0-9+/]+={0,2}$'),
  creative_type text not null check (creative_type in ('image/jpeg','image/png','image/webp')),
  transfer_number text not null check (char_length(btrim(transfer_number)) between 6 and 30),
  proof_type text not null check (proof_type in ('image/jpeg','image/png','image/webp')),
  proof_b64 text not null check (char_length(proof_b64) between 4 and 2000000 and proof_b64 ~ '^[A-Za-z0-9+/]+={0,2}$'),
  total_amount numeric(12,2) not null default 1 check (total_amount>0),
  ad_kind text not null default 'brand' check (ad_kind in ('brand','product','offer','service')),
  duration_days integer not null default 7 check (duration_days between 1 and 90),
  decided_at timestamptz,
  rejection_reason text check (rejection_reason is null or char_length(rejection_reason)<=500),
  cancellation_reason text check (cancellation_reason is null or char_length(cancellation_reason)<=500),
  check ((status='rejected' and length(btrim(coalesce(rejection_reason,'')))>0) or status<>'rejected'),
  check ((status='approved' and campaign_id is not null and decided_at is not null) or status<>'approved')
);

create table public.ad_requests_v1(
  id uuid primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  campaign_id uuid references public.ad_campaigns_v1(id) on delete no action,
  status text not null
);

create table public.ad_bookings_v1(
  campaign_id uuid primary key references public.ad_campaigns_v1(id) on delete restrict,
  agreed_amount numeric not null,
  received_amount numeric not null,
  currency text not null default 'EGP',
  status text not null,
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.ad_daily_stats_v1(
  campaign_id uuid not null references public.ad_campaigns_v1(id) on delete restrict,
  placement_id text not null,
  day date not null,
  impressions bigint not null default 0,
  clicks bigint not null default 0
);
create table public.ad_creatives_v1(
  id uuid primary key,
  campaign_id uuid not null references public.ad_campaigns_v1(id) on delete cascade,
  media_type text not null,
  media_b64 text not null
);
create table nargis_ads_private.event_receipts_v1(
  campaign_id uuid not null references public.ad_campaigns_v1(id) on delete cascade,
  day date not null,
  placement_id text not null,
  session_nonce uuid not null,
  event text not null
);

create table nargis_growth_private.trial_awards_v2(
  request_id uuid not null references public.ad_requests_v1(id) on delete restrict,
  campaign_id uuid not null references public.ad_campaigns_v1(id) on delete restrict,
  business_id uuid not null references public.businesses(id) on delete restrict,
  requester_id uuid not null,
  duration_days integer not null default 7,
  activated boolean not null default false,
  created_at timestamptz not null default now()
);

create table nargis_private.business_taxonomy_review_queue(
  review_id uuid primary key,
  business_id uuid not null,
  issue_type text not null,
  suggested_category_id text,
  suggested_subcategory_id uuid,
  confidence text not null,
  rationale text not null,
  state text not null check (state in ('pending','approved','rejected','deferred','info_requested')),
  snapshot_revision bigint not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid
);
create table nargis_private.business_taxonomy_admin_change_audit(
  id bigint generated always as identity primary key,
  review_id uuid not null references nargis_private.business_taxonomy_review_queue(review_id) on delete restrict,
  business_id uuid not null references public.businesses(id) on delete restrict,
  actor_id uuid not null,
  reason text not null,
  previous_category_id text not null default 'a',
  previous_subcategory_id uuid,
  new_category_id text not null default 'b',
  new_subcategory_id uuid,
  previous_revision bigint not null default 1,
  new_revision bigint not null default 2,
  created_at timestamptz not null default now()
);
create table nargis_private.business_taxonomy_review_audit(
  id bigint generated always as identity primary key,
  review_id uuid not null references nargis_private.business_taxonomy_review_queue(review_id) on delete restrict,
  business_id uuid not null references public.businesses(id) on delete restrict,
  reviewer_id uuid not null,
  decision text not null,
  reason text not null,
  previous_category_id text not null default 'a',
  previous_subcategory_id uuid,
  new_category_id text not null default 'b',
  new_subcategory_id uuid,
  previous_revision bigint not null default 1,
  new_revision bigint not null default 2,
  created_at timestamptz not null default now()
);
create table nargis_private.catalog_item_admin_archive_audit(
  id bigint generated always as identity primary key,
  catalog_item_id uuid not null,
  business_id uuid not null,
  actor_id uuid,
  action text not null,
  reason text not null,
  previous_status text not null,
  new_status text not null,
  previous_available boolean not null,
  new_available boolean not null,
  created_at timestamptz not null default now()
);
create table nargis_private.catalog_item_auto_review_audit(
  id bigint generated always as identity primary key,
  catalog_item_id uuid not null,
  business_id uuid not null,
  decision text not null,
  reason_code text,
  reason text,
  engine_version text not null,
  actor_id uuid,
  created_at timestamptz not null default now()
);

create table public.catalog_items(
  id uuid primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null
);
create table public.offers(
  id uuid primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  title text not null
);
create table public.listing_photos_v5(
  id uuid primary key,
  catalog_id uuid references public.catalog_items(id) on delete cascade,
  offer_id uuid references public.offers(id) on delete cascade
);
create table public.entity_photos(
  id uuid primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  image_b64 text not null
);
create table public.business_availability(id uuid primary key,business_id uuid not null references public.businesses(id) on delete cascade);
create table public.business_directory_sections(id uuid primary key,business_id uuid not null references public.businesses(id) on delete cascade);
create table public.business_events(id uuid primary key,business_id uuid not null references public.businesses(id) on delete cascade);
create table public.business_verifications(id uuid primary key,business_id uuid not null references public.businesses(id) on delete cascade);
create table public.favorites(id uuid primary key,business_id uuid not null references public.businesses(id) on delete cascade);
create table public.group_campaigns(id uuid primary key,business_id uuid not null references public.businesses(id) on delete cascade);
create table public.loyalty_programs(id uuid primary key,business_id uuid not null references public.businesses(id) on delete cascade);
create table public.community_posts(id uuid primary key);
create table public.reports(
  id uuid primary key,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete cascade,
  post_id uuid references public.community_posts(id) on delete cascade,
  offer_id uuid references public.offers(id) on delete cascade,
  catalog_id uuid references public.catalog_items(id) on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 5 and 500),
  status text not null check (status in ('pending','resolved','dismissed')),
  created_at timestamptz not null default now(),
  review_revision bigint not null default 1,
  review_reason text check (review_reason is null or char_length(review_reason)<=500),
  check (num_nonnulls(business_id,post_id,offer_id,catalog_id)=1)
);

create table public.account_notices(
  id bigint generated always as identity primary key,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  entity_type text not null check (entity_type in ('businesses','catalog_items','offers','community_posts','request_replies','business_verifications','reports','loyalty_programs','group_campaigns','entity_photos','reply_received')),
  entity_id uuid not null,
  new_status text not null check (new_status in ('approved','rejected','suspended','resolved','dismissed')),
  created_at timestamptz not null default now(),
  is_read boolean not null default false
);
create table public.moderation_audit(
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  entity_type text not null,
  entity_id text not null,
  previous_status text not null,
  new_status text not null,
  created_at timestamptz not null default now()
);

create or replace function nargis_private.require_active_actor()
returns trigger language plpgsql as $$
begin
 if auth.uid() is null or nullif(auth.jwt()->>'session_id','') is null then
   raise exception 'active actor session required' using errcode='42501';
 end if;
 if tg_op='DELETE' then return old; else return new; end if;
end $$;

create or replace function nargis_private.guard_review_reason()
returns trigger language plpgsql as $$
begin
 if new.status is distinct from old.status then
   if new.status in ('rejected','suspended','dismissed') then
     raise exception 'moderation reason required' using errcode='23514';
   else
     new.review_reason:=null;
   end if;
 elsif new.review_reason is distinct from old.review_reason then
   raise exception 'reason requires status transition' using errcode='23514';
 end if;
 return new;
end $$;

create or replace function nargis_private.bump_review_revision()
returns trigger language plpgsql as $$
begin new.review_revision:=old.review_revision+1; return new; end $$;

create or replace function nargis_private.record_moderation()
returns trigger language plpgsql as $$
begin
 if old.status is distinct from new.status then
  insert into public.moderation_audit(actor_id,entity_type,entity_id,previous_status,new_status)
  values(auth.uid(),tg_table_name,coalesce(to_jsonb(new)->>'id',to_jsonb(new)->>'business_id'),old.status,new.status);
 end if;
 return new;
end $$;

create or replace function nargis_private.notice_on_moderation()
returns trigger language plpgsql as $$
begin
 if old.status is distinct from new.status and new.status in ('approved','rejected','suspended','resolved','dismissed') then
  insert into public.account_notices(recipient_id,entity_type,entity_id,new_status)
  values(new.reporter_id,tg_table_name,new.id,new.status);
 end if;
 return new;
end $$;

create trigger nargis_active_actor before insert or update or delete on public.reports
for each row execute function nargis_private.require_active_actor();
create trigger nargis_review_reason before update on public.reports
for each row execute function nargis_private.guard_review_reason();
create trigger nargis_review_revision before update on public.reports
for each row execute function nargis_private.bump_review_revision();
create trigger nargis_audit_status after update on public.reports
for each row execute function nargis_private.record_moderation();
create trigger nargis_notice_status after update on public.reports
for each row execute function nargis_private.notice_on_moderation();
create table public.request_replies(id uuid primary key,business_id uuid not null references public.businesses(id) on delete cascade);
create table public.verification_details(id uuid primary key,business_id uuid not null references public.businesses(id) on delete cascade);
create table nargis_private.business_ratings(id uuid primary key,business_id uuid not null references public.businesses(id) on delete cascade);
create table nargis_private.protected_business_control_allowlist(id uuid primary key,business_id uuid not null references public.businesses(id) on delete cascade);

create or replace function nargis_ads_private.guard_campaign_lifecycle_v2()
returns trigger language plpgsql as $$
declare action text:=coalesce(current_setting('nargis.ads_lifecycle_action',true),'');
begin
  if old.lifecycle_status='cancelled' and (new.lifecycle_status<>'cancelled' or new.enabled) then
    raise exception 'cancelled campaign is terminal';
  end if;
  if old.lifecycle_status='active' and new.lifecycle_status='cancelled' and action<>'admin_cancel' then
    raise exception 'lifecycle action required';
  end if;
  if new.lifecycle_status='cancelled' then new.enabled:=false; end if;
  return new;
end $$;
create trigger ad_campaign_lifecycle_guard_v2 before update on public.ad_campaigns_v1
for each row execute function nargis_ads_private.guard_campaign_lifecycle_v2();

create or replace function nargis_growth_private.guard_linked_campaign_v2()
returns trigger language plpgsql as $$
begin
 if exists(select 1 from public.ad_requests_v1 r where r.campaign_id=old.id and r.status='linked' and r.business_id is distinct from new.business_id) then
   raise exception 'linked advertiser is immutable';
 end if;
 return new;
end $$;
create trigger guard_linked_campaign_v2 before update on public.ad_campaigns_v1
for each row execute function nargis_growth_private.guard_linked_campaign_v2();

create or replace function nargis_growth_private.guard_trial_campaign_v2()
returns trigger language plpgsql as $$
begin
 if exists(select 1 from nargis_growth_private.trial_awards_v2 t where t.campaign_id=old.id) then
   raise exception 'trial scope is immutable';
 end if;
 return new;
end $$;
create trigger guard_trial_campaign_v2 before update on public.ad_campaigns_v1
for each row execute function nargis_growth_private.guard_trial_campaign_v2();
