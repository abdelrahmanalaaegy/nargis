-- Curated, taxonomy-driven recommendations for public business detail pages.
create table if not exists public.business_recommendation_relations (
  source_subcategory_id uuid not null references public.business_subcategories(id) on delete cascade,
  target_subcategory_id uuid not null references public.business_subcategories(id) on delete cascade,
  relationship_type text not null default 'complementary' check (relationship_type in ('similar','complementary')),
  priority integer not null default 100 check (priority between 1 and 1000),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (source_subcategory_id,target_subcategory_id),
  check (source_subcategory_id <> target_subcategory_id)
);
create index if not exists business_recommendation_relations_target_idx
  on public.business_recommendation_relations(target_subcategory_id,priority)
  where is_active=true;
alter table public.business_recommendation_relations enable row level security;
revoke all on public.business_recommendation_relations from anon,authenticated;
grant select on public.business_recommendation_relations to service_role;

-- Curated grocery complements. These are explicit taxonomy relationships, not proximity guesses.
insert into public.business_recommendation_relations(source_subcategory_id,target_subcategory_id,relationship_type,priority)
select source.id,target.id,'complementary',mapping.priority
from (values
 ('سوبر ماركت وبقالة','ألبان وجبن',10),
 ('سوبر ماركت وبقالة','خضار وفاكهة',20),
 ('سوبر ماركت وبقالة','جزارة ولحوم',30),
 ('سوبر ماركت وبقالة','فراخ ودواجن',40),
 ('سوبر ماركت وبقالة','عطارة وتوابل',50),
 ('سوبر ماركت وبقالة','مكسرات وتسالي',60),
 ('سوبر ماركت وبقالة','مياه ومشروبات',70),
 ('سوبر ماركت وبقالة','مخابز ومخبوزات',80),
 ('ألبان وجبن','سوبر ماركت وبقالة',10),
 ('خضار وفاكهة','سوبر ماركت وبقالة',10),
 ('جزارة ولحوم','سوبر ماركت وبقالة',10),
 ('فراخ ودواجن','سوبر ماركت وبقالة',10),
 ('عطارة وتوابل','سوبر ماركت وبقالة',10),
 ('مكسرات وتسالي','سوبر ماركت وبقالة',10),
 ('مياه ومشروبات','سوبر ماركت وبقالة',10),
 ('مخابز ومخبوزات','سوبر ماركت وبقالة',10)
) as mapping(source_name,target_name,priority)
join public.business_subcategories source on source.name=mapping.source_name and source.enabled=true
join public.business_subcategories target on target.name=mapping.target_name and target.enabled=true
on conflict(source_subcategory_id,target_subcategory_id) do update
set relationship_type=excluded.relationship_type,priority=excluded.priority,is_active=true,updated_at=now();

create or replace function public.business_related_recommendations_v1(p_business_id uuid)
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
  join public.business_subcategories source_sub on source_sub.id=b.subcategory_id and source_sub.category_id=b.category_id and source_sub.enabled=true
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
         case when target.subcategory_id=source.subcategory_id or relation.relationship_type='similar' then 0 else 1 end as recommendation_tier,
         case when target.area_id=source.area_id then 0 else 1 end as area_priority
  from source
  join public.businesses target
    on target.id<>source.id
   and target.status='approved'
   and target.paused=false
   and target.deleted_at is null
  left join public.business_subcategories sub on sub.id=target.subcategory_id and sub.category_id=target.category_id and sub.enabled=true
  left join public.business_recommendation_relations relation
    on relation.source_subcategory_id=source.subcategory_id
   and relation.target_subcategory_id=target.subcategory_id
   and relation.is_active=true
  where sub.id is not null
    and (target.subcategory_id=source.subcategory_id
     or relation.target_subcategory_id is not null)
 )
 select candidates.id,candidates.name,candidates.category_id,candidates.subcategory_id,
        candidates.subcategory_name,candidates.area_id,candidates.description,candidates.public_location,
        candidates.match_reason
 from candidates
 order by candidates.recommendation_tier,candidates.area_priority,candidates.recommendation_priority,candidates.name
 limit 8;
$function$;
revoke all on function public.business_related_recommendations_v1(uuid) from public;
grant execute on function public.business_related_recommendations_v1(uuid) to anon,authenticated;
