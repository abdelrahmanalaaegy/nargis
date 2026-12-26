-- Admin-managed, explicit taxonomy relationships for smart business recommendations.
create schema if not exists nargis_private;
grant usage on schema nargis_private to authenticated;

alter table public.business_recommendation_relations
  add column if not exists id uuid default gen_random_uuid();

update public.business_recommendation_relations
set id=gen_random_uuid()
where id is null;

alter table public.business_recommendation_relations
  alter column id set not null;

create unique index if not exists business_recommendation_relations_id_uidx
  on public.business_recommendation_relations(id);

create or replace function nargis_private.business_recommendation_admin_feed_v1()
returns jsonb
language plpgsql
stable
security definer
set search_path=''
as $function$
begin
 if auth.uid() is null or not exists(select 1 from public.admin_members a where a.user_id=auth.uid()) then
  raise exception 'admin membership required' using errcode='42501';
 end if;
 return jsonb_build_object(
  'subcategories',(
   select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'category_id',s.category_id,'enabled',s.enabled) order by s.name),'[]'::jsonb)
   from public.business_subcategories s
  ),
  'relations',(
   select coalesce(jsonb_agg(jsonb_build_object(
    'id',r.id,'source_subcategory_id',r.source_subcategory_id,'source_name',src.name,
    'target_subcategory_id',r.target_subcategory_id,'target_name',dst.name,
    'relationship_type',r.relationship_type,'priority',r.priority,'is_active',r.is_active,
    'updated_at',r.updated_at
   ) order by src.name,r.priority,dst.name),'[]'::jsonb)
   from public.business_recommendation_relations r
   join public.business_subcategories src on src.id=r.source_subcategory_id
   join public.business_subcategories dst on dst.id=r.target_subcategory_id
  )
 );
end
$function$;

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
declare v_id uuid; v_source text; v_target text;
begin
 if auth.uid() is null or not exists(select 1 from public.admin_members a where a.user_id=auth.uid()) then
  raise exception 'admin membership required' using errcode='42501';
 end if;
 if p_source_subcategory_id is null or p_target_subcategory_id is null
   or p_source_subcategory_id=p_target_subcategory_id
   or p_relationship_type is null or p_relationship_type not in ('similar','complementary')
   or coalesce(p_priority,0) not between 1 and 1000 then
  raise exception 'invalid recommendation relation' using errcode='22023';
 end if;
 select name into v_source from public.business_subcategories where id=p_source_subcategory_id and (enabled=true or coalesce(p_is_active,false)=false);
 if v_source is null then raise exception 'source subcategory unavailable' using errcode='22023'; end if;
 select name into v_target from public.business_subcategories where id=p_target_subcategory_id and (enabled=true or coalesce(p_is_active,false)=false);
 if v_target is null then raise exception 'target subcategory unavailable' using errcode='22023'; end if;

 if p_id is null then
  insert into public.business_recommendation_relations(
   source_subcategory_id,target_subcategory_id,relationship_type,priority,is_active,updated_at
  ) values(
   p_source_subcategory_id,p_target_subcategory_id,p_relationship_type,p_priority,coalesce(p_is_active,true),now()
  )
  on conflict(source_subcategory_id,target_subcategory_id) do update
   set relationship_type=excluded.relationship_type,priority=excluded.priority,
       is_active=excluded.is_active,updated_at=now()
  returning id into v_id;
 else
  update public.business_recommendation_relations
   set source_subcategory_id=p_source_subcategory_id,target_subcategory_id=p_target_subcategory_id,
       relationship_type=p_relationship_type,priority=p_priority,
       is_active=coalesce(p_is_active,true),updated_at=now()
   where id=p_id returning id into v_id;
  if v_id is null then raise exception 'recommendation relation not found' using errcode='P0002'; end if;
 end if;
 return jsonb_build_object('state','saved','id',v_id);
end
$function$;

revoke all on function nargis_private.business_recommendation_admin_feed_v1() from public;
revoke all on function nargis_private.business_recommendation_admin_save_v1(uuid,uuid,uuid,text,integer,boolean) from public;
grant execute on function nargis_private.business_recommendation_admin_feed_v1() to authenticated;
grant execute on function nargis_private.business_recommendation_admin_save_v1(uuid,uuid,uuid,text,integer,boolean) to authenticated;

create or replace function public.business_recommendation_admin_feed_v1()
returns jsonb
language sql
stable
security invoker
set search_path=''
as $function$
 select nargis_private.business_recommendation_admin_feed_v1()
$function$;

create or replace function public.business_recommendation_admin_save_v1(
 p_id uuid,p_source_subcategory_id uuid,p_target_subcategory_id uuid,
 p_relationship_type text,p_priority integer,p_is_active boolean
)
returns jsonb
language sql
security invoker
set search_path=''
as $function$
 select nargis_private.business_recommendation_admin_save_v1(
  p_id,p_source_subcategory_id,p_target_subcategory_id,p_relationship_type,p_priority,p_is_active
 )
$function$;

revoke all on function public.business_recommendation_admin_feed_v1() from public,anon;
revoke all on function public.business_recommendation_admin_save_v1(uuid,uuid,uuid,text,integer,boolean) from public,anon;
grant execute on function public.business_recommendation_admin_feed_v1() to authenticated;
grant execute on function public.business_recommendation_admin_save_v1(uuid,uuid,uuid,text,integer,boolean) to authenticated;
