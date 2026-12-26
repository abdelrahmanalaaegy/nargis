-- Prevent duplicate symmetric recommendations while retaining relation history.
-- Similar relationships are bidirectional; complementary relationships remain directional.

with ranked_similar as (
  select
    id,
    row_number() over (
      partition by least(source_subcategory_id, target_subcategory_id),
                   greatest(source_subcategory_id, target_subcategory_id)
      order by updated_at desc, created_at asc, id
    ) as duplicate_rank
  from public.business_recommendation_relations
  where relationship_type = 'similar'
    and is_active = true
)
update public.business_recommendation_relations relation
set is_active = false,
    updated_at = now()
from ranked_similar ranked
where ranked.id = relation.id
  and ranked.duplicate_rank > 1;

create unique index if not exists business_recommendation_similar_active_pair_uidx
  on public.business_recommendation_relations (
    least(source_subcategory_id, target_subcategory_id),
    greatest(source_subcategory_id, target_subcategory_id)
  )
  where relationship_type = 'similar'
    and is_active = true;

-- Keep one result per business even when multiple configured relations match it.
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
         or relation.target_subcategory_id is not null)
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
 limit 8;
$function$;

-- Admin writes are still guarded by admin_members. Similar pairs are upserted
-- independent of direction; complementary pairs keep their explicit direction.
create or replace function nargis_private.business_recommendation_admin_save_v1(
 p_id uuid,
 p_source_subcategory_id uuid,
 p_target_subcategory_id uuid,
 p_relationship_type text,
 p_priority integer,
 p_is_active boolean
)
returns jsonb
language plpgsql
security definer
set search_path=''
as $function$
declare
 v_id uuid;
 v_existing_id uuid;
 v_conflict_id uuid;
 v_source text;
 v_target text;
begin
 if auth.uid() is null
    or not exists(select 1 from public.admin_members a where a.user_id=auth.uid()) then
  raise exception 'admin membership required' using errcode='42501';
 end if;

 if p_source_subcategory_id is null
    or p_target_subcategory_id is null
    or p_source_subcategory_id=p_target_subcategory_id
    or p_relationship_type is null
    or p_relationship_type not in ('similar','complementary')
    or coalesce(p_priority,0) not between 1 and 1000 then
  raise exception 'invalid recommendation relation' using errcode='22023';
 end if;

 select name into v_source
 from public.business_subcategories
 where id=p_source_subcategory_id
   and (enabled=true or coalesce(p_is_active,true)=false);
 if v_source is null then
  raise exception 'source subcategory unavailable' using errcode='22023';
 end if;

 select name into v_target
 from public.business_subcategories
 where id=p_target_subcategory_id
   and (enabled=true or coalesce(p_is_active,true)=false);
 if v_target is null then
  raise exception 'target subcategory unavailable' using errcode='22023';
 end if;

 if p_relationship_type='similar' then
  if p_id is null then
   select relation.id into v_existing_id
   from public.business_recommendation_relations relation
   where (relation.source_subcategory_id=p_source_subcategory_id
          and relation.target_subcategory_id=p_target_subcategory_id)
      or (relation.relationship_type='similar'
          and relation.source_subcategory_id=p_target_subcategory_id
          and relation.target_subcategory_id=p_source_subcategory_id)
   order by case
              when relation.source_subcategory_id=p_source_subcategory_id
               and relation.target_subcategory_id=p_target_subcategory_id then 0
              else 1
            end,
            relation.is_active desc,
            relation.updated_at desc,
            relation.id
   limit 1
   for update;

   if v_existing_id is null then
    insert into public.business_recommendation_relations(
     source_subcategory_id,target_subcategory_id,relationship_type,
     priority,is_active,updated_at
    ) values (
     p_source_subcategory_id,p_target_subcategory_id,'similar',
     p_priority,coalesce(p_is_active,true),now()
    )
    returning id into v_id;
   else
    if coalesce(p_is_active,true) then
     update public.business_recommendation_relations relation
     set is_active=false,updated_at=now()
     where relation.id<>v_existing_id
       and relation.relationship_type='similar'
       and relation.is_active=true
       and least(relation.source_subcategory_id,relation.target_subcategory_id)
           =least(p_source_subcategory_id,p_target_subcategory_id)
       and greatest(relation.source_subcategory_id,relation.target_subcategory_id)
           =greatest(p_source_subcategory_id,p_target_subcategory_id);
    end if;
    update public.business_recommendation_relations
    set source_subcategory_id=p_source_subcategory_id,
        target_subcategory_id=p_target_subcategory_id,
        relationship_type='similar',
        priority=p_priority,
        is_active=coalesce(p_is_active,true),
        updated_at=now()
    where id=v_existing_id
    returning id into v_id;
   end if;
  else
   perform 1
   from public.business_recommendation_relations
   where id=p_id
   for update;
   if not found then
    raise exception 'recommendation relation not found' using errcode='P0002';
   end if;

   select relation.id into v_conflict_id
   from public.business_recommendation_relations relation
   where relation.id<>p_id
     and (
       (relation.source_subcategory_id=p_source_subcategory_id
        and relation.target_subcategory_id=p_target_subcategory_id)
       or (relation.relationship_type='similar'
           and relation.source_subcategory_id=p_target_subcategory_id
           and relation.target_subcategory_id=p_source_subcategory_id)
     )
   order by case
              when relation.source_subcategory_id=p_source_subcategory_id
               and relation.target_subcategory_id=p_target_subcategory_id then 0
              else 1
            end,
            relation.is_active desc,
            relation.updated_at desc,
            relation.id
   limit 1
   for update;

   if v_conflict_id is not null then
    if coalesce(p_is_active,true) then
     update public.business_recommendation_relations relation
     set is_active=false,updated_at=now()
     where relation.id<>v_conflict_id
       and relation.relationship_type='similar'
       and relation.is_active=true
       and least(relation.source_subcategory_id,relation.target_subcategory_id)
           =least(p_source_subcategory_id,p_target_subcategory_id)
       and greatest(relation.source_subcategory_id,relation.target_subcategory_id)
           =greatest(p_source_subcategory_id,p_target_subcategory_id);
    end if;
    update public.business_recommendation_relations
    set is_active=false,updated_at=now()
    where id=p_id;

    update public.business_recommendation_relations
    set source_subcategory_id=p_source_subcategory_id,
        target_subcategory_id=p_target_subcategory_id,
        relationship_type='similar',
        priority=p_priority,
        is_active=coalesce(p_is_active,true),
        updated_at=now()
    where id=v_conflict_id
    returning id into v_id;
   else
    if coalesce(p_is_active,true) then
     update public.business_recommendation_relations relation
     set is_active=false,updated_at=now()
     where relation.id<>p_id
       and relation.relationship_type='similar'
       and relation.is_active=true
       and least(relation.source_subcategory_id,relation.target_subcategory_id)
           =least(p_source_subcategory_id,p_target_subcategory_id)
       and greatest(relation.source_subcategory_id,relation.target_subcategory_id)
           =greatest(p_source_subcategory_id,p_target_subcategory_id);
    end if;
    update public.business_recommendation_relations
    set source_subcategory_id=p_source_subcategory_id,
        target_subcategory_id=p_target_subcategory_id,
        relationship_type='similar',
        priority=p_priority,
        is_active=coalesce(p_is_active,true),
        updated_at=now()
    where id=p_id
    returning id into v_id;
   end if;
  end if;
 else
  if p_id is null then
   insert into public.business_recommendation_relations(
    source_subcategory_id,target_subcategory_id,relationship_type,
    priority,is_active,updated_at
   ) values (
    p_source_subcategory_id,p_target_subcategory_id,p_relationship_type,
    p_priority,coalesce(p_is_active,true),now()
   )
   on conflict(source_subcategory_id,target_subcategory_id) do update
    set relationship_type=excluded.relationship_type,
        priority=excluded.priority,
        is_active=excluded.is_active,
        updated_at=now()
   returning id into v_id;
  else
   update public.business_recommendation_relations
   set source_subcategory_id=p_source_subcategory_id,
       target_subcategory_id=p_target_subcategory_id,
       relationship_type=p_relationship_type,
       priority=p_priority,
       is_active=coalesce(p_is_active,true),
       updated_at=now()
   where id=p_id
   returning id into v_id;
   if v_id is null then
    raise exception 'recommendation relation not found' using errcode='P0002';
   end if;
  end if;
 end if;

 return jsonb_build_object('state','saved','id',v_id);
end
$function$;
