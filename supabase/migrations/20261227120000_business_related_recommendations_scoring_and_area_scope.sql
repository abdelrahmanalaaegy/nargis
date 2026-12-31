-- Smart, explainable recommendations scoped to Nargis 1 and 2.
-- Keep the existing relation catalog and admin RPCs; this migration changes only
-- resident ranking/eligibility and narrows execution of the private implementation.
--
-- Ranking weights (higher is better):
--   exact specialty:       1000
--   curated similar:        800
--   curated complementary: 600 - (priority * 0.1)
--   same area:              +100
--   profile completeness:  +0..30
--   freshness:              +0..15
-- Relevance tier therefore remains dominant; area, profile quality and freshness
-- only order candidates within a tier. Weak matches are not fabricated to fill 10 slots.

create or replace function nargis_private.business_related_recommendations_v1(p_business_id uuid)
returns table (
 id uuid,
 name text,
 category_id text,
 subcategory_id uuid,
 subcategory_name text,
 area_id text,
 description text,
 public_location text,
 match_reason text
)
language sql
stable
security definer
set search_path=''
as $function$
 with source as (
  select b.id,b.category_id,b.subcategory_id,b.area_id
  from public.businesses b
  join public.business_subcategories source_sub
    on source_sub.id=b.subcategory_id
   and source_sub.category_id=b.category_id
   and source_sub.enabled=true
  where b.id=p_business_id
    and b.status='approved'
    and b.paused=false
    and b.deleted_at is null
    and b.mall_place_id is null
    and b.admin_deleted_at is null
    and (not b.admin_paused or (b.admin_paused_until is not null and b.admin_paused_until <= now()))
    and exists (
      select 1
      from public.business_directory_sections source_section
      join public.app_sections source_app_section
        on source_app_section.id=source_section.section_id
       and source_app_section.is_enabled=true
      where source_section.business_id=b.id
    )
    and b.area_id in ('n1','n2')
  limit 1
 ), candidates as (
  select target.id,target.name,target.category_id,target.subcategory_id,
         sub.name as subcategory_name,target.area_id,target.description,target.public_location,
         case when target.subcategory_id=source.subcategory_id then 'نشاط مشابه'
              when best_match.relationship_type='similar' then 'نشاط مشابه'
              else 'خدمة مكملة' end as match_reason,
         case when target.subcategory_id=source.subcategory_id then 1000.0
              when best_match.relationship_type='similar' then 800.0
              else 600.0 - (best_match.priority * 0.1) end as relevance_score,
         case when target.area_id=source.area_id then 100.0 else 0.0 end as area_score,
         (case when length(btrim(coalesce(target.description,'')))>=80 then 20.0
               when length(btrim(coalesce(target.description,'')))>=30 then 10.0
               when length(btrim(coalesce(target.description,'')))>0 then 4.0
               else 0.0 end
          + case when nullif(btrim(coalesce(target.public_location,'')),'') is not null then 10.0 else 0.0 end
         ) as profile_score,
         case when target.created_at >= now() - interval '30 days' then 15.0
              when target.created_at >= now() - interval '90 days' then 8.0
              when target.created_at >= now() - interval '180 days' then 3.0
              else 0.0 end as freshness_score
  from source
  join public.businesses target
    on target.id<>source.id
   and target.status='approved'
   and target.paused=false
   and target.deleted_at is null
   and target.mall_place_id is null
   and target.admin_deleted_at is null
   and (not target.admin_paused or (target.admin_paused_until is not null and target.admin_paused_until <= now()))
   and exists (
     select 1
     from public.business_directory_sections target_section
     join public.app_sections target_app_section
       on target_app_section.id=target_section.section_id
      and target_app_section.is_enabled=true
     where target_section.business_id=target.id
   )
   and target.area_id in ('n1','n2')
  join public.business_subcategories sub
    on sub.id=target.subcategory_id
   and sub.category_id=target.category_id
   and sub.enabled=true
  left join lateral (
    select relation.relationship_type,relation.priority
    from public.business_recommendation_relations relation
    where relation.is_active=true
      and (
        (relation.source_subcategory_id=source.subcategory_id
         and relation.target_subcategory_id=target.subcategory_id)
        or (relation.relationship_type='similar'
            and relation.source_subcategory_id=target.subcategory_id
            and relation.target_subcategory_id=source.subcategory_id)
      )
    order by case when relation.relationship_type='similar' then 0 else 1 end,
             relation.priority asc,
             relation.updated_at desc
    limit 1
  ) best_match on true
  where target.subcategory_id=source.subcategory_id
     or best_match.relationship_type is not null
 ), deduplicated as (
  select distinct on (candidate.id) candidate.*
  from candidates candidate
  order by candidate.id,
           candidate.relevance_score desc,
           candidate.area_score desc,
           candidate.profile_score desc,
           candidate.freshness_score desc,
           candidate.name
 )
 select deduplicated.id,deduplicated.name,deduplicated.category_id,
        deduplicated.subcategory_id,deduplicated.subcategory_name,
        deduplicated.area_id,deduplicated.description,deduplicated.public_location,
        deduplicated.match_reason
 from deduplicated
 order by (deduplicated.relevance_score
           + deduplicated.area_score
           + deduplicated.profile_score
           + deduplicated.freshness_score) desc,
          deduplicated.name,
          deduplicated.id
 limit 10;
$function$;

-- The private SECURITY DEFINER implementation is callable only by its owner.
-- The public RPC is the single narrow, read-only entry point and returns only
-- the approved public fields declared above.
revoke all on function nargis_private.business_related_recommendations_v1(uuid) from public,anon,authenticated;

create or replace function public.business_related_recommendations_v1(p_business_id uuid)
returns table (
 id uuid,name text,category_id text,subcategory_id uuid,subcategory_name text,
 area_id text,description text,public_location text,match_reason text
)
language sql
stable
security definer
set search_path=''
as $function$
 select * from nargis_private.business_related_recommendations_v1(p_business_id)
$function$;

revoke all on function public.business_related_recommendations_v1(uuid) from public;
grant execute on function public.business_related_recommendations_v1(uuid) to anon,authenticated;
