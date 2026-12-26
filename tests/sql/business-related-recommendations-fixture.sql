create extension if not exists pgcrypto;
create role anon;
create role authenticated;
create role service_role;
create schema auth;
create table auth.users(id uuid primary key);
create or replace function auth.uid() returns uuid
language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table public.areas(id text primary key);
insert into public.areas(id) values('n1'),('n2');
create table public.admin_members(user_id uuid primary key references auth.users(id));
insert into auth.users(id) values('10000000-0000-0000-0000-000000000001');
insert into public.admin_members(user_id) values('10000000-0000-0000-0000-000000000001');
create table public.business_subcategories(
 id uuid primary key default gen_random_uuid(),
 name text not null,
 category_id text not null default 'grocery',
 enabled boolean not null default true
);
create table public.businesses(
 id uuid primary key,
 name text not null,
 category_id text not null,
 subcategory_id uuid,
 area_id text,
 status text not null,
 paused boolean not null default false,
 deleted_at timestamptz,
 description text,
 public_location text
);
insert into public.business_subcategories(name) values
 ('سوبر ماركت وبقالة'),('ألبان وجبن'),('خضار وفاكهة'),('جزارة ولحوم'),
 ('فراخ ودواجن'),('عطارة وتوابل'),('مكسرات وتسالي'),('مياه ومشروبات'),
 ('مخابز ومخبوزات'),('أدوات منزلية');
insert into public.businesses(id,name,category_id,subcategory_id,area_id,status,paused,deleted_at,description,public_location)
select '00000000-0000-0000-0000-000000000001','ماركت المصدر','grocery',id,'n1','approved',false,null,'',''
from public.business_subcategories where name='سوبر ماركت وبقالة';
insert into public.businesses(id,name,category_id,subcategory_id,area_id,status,paused,deleted_at)
select '00000000-0000-0000-0000-000000000002','ماركت مشابه','grocery',id,'n1','approved',false,null
from public.business_subcategories where name='سوبر ماركت وبقالة';
insert into public.businesses(id,name,category_id,subcategory_id,area_id,status,paused,deleted_at)
select '00000000-0000-0000-0000-000000000003','ألبان قريبة','grocery',id,'n1','approved',false,null
from public.business_subcategories where name='ألبان وجبن';
insert into public.businesses(id,name,category_id,subcategory_id,area_id,status,paused,deleted_at)
select '00000000-0000-0000-0000-000000000004','خضار في المنطقة الأخرى','grocery',id,'n2','approved',false,null
from public.business_subcategories where name='خضار وفاكهة';
insert into public.businesses(id,name,category_id,subcategory_id,area_id,status,paused,deleted_at)
select '00000000-0000-0000-0000-000000000005','أدوات منزلية غير مرتبطة','shops',id,'n1','approved',false,null
from public.business_subcategories where name='أدوات منزلية';
insert into public.businesses(id,name,category_id,subcategory_id,area_id,status,paused,deleted_at)
select '00000000-0000-0000-0000-000000000006','ماركت موقوف','grocery',id,'n1','approved',true,null
from public.business_subcategories where name='سوبر ماركت وبقالة';
insert into public.businesses(id,name,category_id,subcategory_id,area_id,status,paused,deleted_at)
select '00000000-0000-0000-0000-000000000007','ماركت غير معتمد','grocery',id,'n1','pending',false,null
from public.business_subcategories where name='سوبر ماركت وبقالة';
insert into public.businesses(id,name,category_id,subcategory_id,area_id,status,paused,deleted_at)
select '00000000-0000-0000-0000-000000000008','ماركت محذوف','grocery',id,'n1','approved',false,now()
from public.business_subcategories where name='سوبر ماركت وبقالة';
