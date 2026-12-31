-- Reconcile the already-applied production migration while preserving the original matching behavior.
-- Raise the curated related-business recommendation cap from eight to ten.
-- Preserve the existing mall exclusions, deduplication, matching and ranking.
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
  limit 1
 ), candidates as (
  select target.id,target.name,target.category_id,target.subcategory_id,
         sub.name as subcategory_name,target.area_id,target.description,target.public_location,
         case when target.subcategory_id=source.subcategory_id then 'نشاط مشابه'
              when relation.relationship_type='similar' then 'نشاط مشابه'
              else 'خدمة مكملة' end as match_reason,
         case when target.subcategory_id=source.subcategory_id then 0
              else relation.priority end as recommendation_priority,
         case when target.subcategory_id=source.subcategory_id then 0
              when relation.relationship_type='similar' then 1 else 2 end as recommendation_tier,
         case when target.area_id=source.area_id then 0 else 1 end as area_priority
  from source
  join public.businesses target
    on target.id<>source.id
   and target.status='approved'
   and target.paused=false
   and target.deleted_at is null
   and target.mall_place_id is null
  left join public.business_subcategories sub
    on sub.id=target.subcategory_id
   and sub.category_id=target.category_id
   and sub.enabled=true
  left join public.business_recommendation_relations relation
    on relation.is_active=true
   and (
    (relation.source_subcategory_id=source.subcategory_id
     and relation.target_subcategory_id=target.subcategory_id)
    or (relation.relationship_type='similar'
        and relation.source_subcategory_id=target.subcategory_id
        and relation.target_subcategory_id=source.subcategory_id)
   )
  where sub.id is not null
    and (target.subcategory_id=source.subcategory_id
         or relation.id is not null)
 ), deduplicated as (
  select distinct on (candidate.id) candidate.*
  from candidates candidate
  order by candidate.id,
           candidate.recommendation_tier,
           candidate.area_priority,
           candidate.recommendation_priority,
           candidate.name
 )
 select deduplicated.id,deduplicated.name,deduplicated.category_id,
        deduplicated.subcategory_id,deduplicated.subcategory_name,
        deduplicated.area_id,deduplicated.description,deduplicated.public_location,
        deduplicated.match_reason
 from deduplicated
 order by deduplicated.recommendation_tier,
          deduplicated.area_priority,
          deduplicated.recommendation_priority,
          deduplicated.name
 limit 10;
$function$;
