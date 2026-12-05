-- N24: metadata and public taxonomy fingerprints; no user records, tokens or invitation contents.
-- Execute with search_path=pg_catalog on both source and isolated restore.
set local search_path = pg_catalog;
with rel as (
 select c.*, n.nspname as ns from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname in ('public','nargis_private') and c.relkind in ('r','p','v','m','S')
), items(section, item) as (
 select 'relations', jsonb_build_array(ns,relname,relkind,pg_get_userbyid(relowner),relrowsecurity,relforcerowsecurity,
   coalesce((select jsonb_agg(a::text order by a::text collate "C") from unnest(relacl) a),'[]'::jsonb)) from rel
 union all
 select 'columns',jsonb_build_array(r.ns,r.relname,a.attnum,a.attname,format_type(a.atttypid,a.atttypmod),a.attnotnull,a.attidentity,a.attgenerated,
   pg_get_expr(d.adbin,d.adrelid),coalesce((select jsonb_agg(x::text order by x::text collate "C") from unnest(a.attacl) x),'[]'::jsonb))
 from rel r join pg_attribute a on a.attrelid=r.oid and a.attnum>0 and not a.attisdropped left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum
 union all
 select 'constraints',jsonb_build_array(r.ns,r.relname,c.conname,c.contype,c.convalidated,pg_get_constraintdef(c.oid,false))
 from rel r join pg_constraint c on c.conrelid=r.oid
 union all
 select 'policies',jsonb_build_array(r.ns,r.relname,p.polname,p.polpermissive,p.polcmd,
   (select jsonb_agg(case when x=0 then 'PUBLIC' else pg_get_userbyid(x)::text end order by (case when x=0 then 'PUBLIC' else pg_get_userbyid(x)::text end) collate "C") from unnest(p.polroles) x),
   pg_get_expr(p.polqual,p.polrelid),pg_get_expr(p.polwithcheck,p.polrelid))
 from rel r join pg_policy p on p.polrelid=r.oid
 union all
 select 'routines',jsonb_build_array(n.nspname,p.proname,pg_get_function_identity_arguments(p.oid),pg_get_userbyid(p.proowner),p.prosecdef,pg_get_functiondef(p.oid),
   coalesce((select jsonb_agg(a::text order by a::text collate "C") from unnest(p.proacl) a),'[]'::jsonb))
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname in ('public','nargis_private') and p.prokind in ('f','p','w')
 and not exists (select 1 from pg_depend d where d.classid='pg_proc'::regclass and d.objid=p.oid and d.deptype='e')
 union all
 select 'triggers',jsonb_build_array(r.ns,r.relname,t.tgname,t.tgenabled,pg_get_triggerdef(t.oid,false)) from rel r join pg_trigger t on t.tgrelid=r.oid where not t.tgisinternal
 union all
 select 'indexes',jsonb_build_array(r.ns,r.relname,i.relname,x.indisvalid,x.indisready,pg_get_indexdef(i.oid)) from rel r join pg_index x on x.indrelid=r.oid join pg_class i on i.oid=x.indexrelid
 union all
 select 'public_taxonomy',jsonb_build_array('areas',to_jsonb(a)) from public.areas a
 union all
 select 'public_taxonomy',jsonb_build_array('categories',to_jsonb(c)) from public.categories c
 union all
 select 'migration_versions',jsonb_build_array(version) from supabase_migrations.schema_migrations
), fingerprints as (
 select section,count(*) as entries,encode(sha256(convert_to(jsonb_agg(item order by item::text collate "C")::text,'UTF8')),'hex') as sha256 from items group by section
)
select jsonb_object_agg(section,jsonb_build_object('entries',entries,'sha256',sha256)) as fingerprint from fingerprints;
