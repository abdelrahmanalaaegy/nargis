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
insert into auth.users(id) values('10000000-0000-0000-0000-000000000001'),('10000000-0000-0000-0000-000000000002');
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
 public_location text,
 created_at timestamptz not null default now(),
 admin_deleted_at timestamptz,
 admin_paused boolean not null default false,
 admin_paused_until timestamptz
);
create table public.app_sections(
 id text primary key,
 is_enabled boolean not null default true
);
create table public.business_directory_sections(
 business_id uuid not null references public.businesses(id) on delete cascade,
 section_id text not null references public.app_sections(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(business_id,section_id)
);
insert into public.app_sections(id,is_enabled) values ('businesses',true),('disabled-test',false);
insert into public.business_subcategories(name) values
 ('سوبر ماركت وبقالة'),('ألبان وجبن'),('خضار وفاكهة'),('جزارة ولحوم'),
 ('فراخ ودواجن'),('عطارة وتوابل'),('مكسرات وتسالي'),('مياه ومشروبات'),
 ('مخابز ومخبوزات'),('أدوات منزلية');
insert into public.business_subcategories(name,category_id)
select v.name,v.category_id from (values
 ('محلات سمك','grocery'),
 ('مطاعم','food'),
 ('عصائر ومشروبات','food'),
 ('كافيهات','food'),
 ('حلويات شرقي وغربي','food'),
 ('آيس كريم ومثلجات','food'),
 ('عيادات طبية','health'),
 ('معامل تحاليل','health'),
 ('مراكز أشعة','health'),
 ('صيدليات','health'),
 ('مراكز علاج طبيعي','health'),
 ('دكاترة أطفال','health'),
 ('دكاترة أسنان','health'),
 ('مراكز أسنان','health'),
 ('مراكز صيانة عربيات','car_services'),
 ('ميكانيكا عربيات','car_services'),
 ('قطع غيار عربيات','car_services'),
 ('إطارات وبطاريات','car_services'),
 ('تغيير زيت وفلاتر','car_services'),
 ('كهرباء عربيات','car_services'),
 ('فحص عربيات','car_services'),
 ('غسيل وتلميع عربيات','car_services'),
 ('تلميع وتنظيف عربيات','car_services'),
 ('كوافير حريمي','beauty'),
 ('عناية بالشعر','beauty'),
 ('عناية بالبشرة','beauty'),
 ('مكياج ومستحضرات تجميل','beauty'),
 ('مراكز تجميل وعناية','beauty'),
 ('سبا ومساج','beauty'),
 ('تنظيف بيوت ومكاتب','home_services'),
 ('تنظيف سجاد وموكيت','home_services'),
 ('تنظيف خزانات وتعقيم','home_services'),
 ('مكافحة حشرات','home_services'),
 ('تنظيم مناسبات','home_services'),
 ('تصوير مناسبات','home_services'),
 ('حضانة أطفال','education'),
 ('تأسيس أطفال','education'),
 ('تخاطب وتنمية مهارات','education'),
 ('أكاديميات رياضية','games'),
 ('جيم ولياقة بدنية','games'),
 ('ملاعب وتأجير ملاعب','games'),
 ('ملاعب كرة قدم','games'),
 ('موبايلات وإكسسوارات','shops'),
 ('صيانة موبايلات وكمبيوتر','services'),
 ('أجهزة وإلكترونيات','shops'),
 ('صيانة أجهزة كهربائية','services'),
 ('أدوات سباكة','shops'),
 ('سباكة','services'),
 ('أدوات كهربائية','shops'),
 ('كهرباء','services'),
 ('محلات أحذية وشنط','shops'),
 ('تصليح أحذية وشنط','services'),
 ('زهور وهدايا','shops'),
 ('هدايا وهاند ميد','homebiz'),
 ('طباعة وهدايا','homebiz'),
 ('تطريز وتفصيل','homebiz'),
 ('خياطة','homebiz'),
 ('ملابس','shops')
) as v(name,category_id)
where not exists(select 1 from public.business_subcategories s where s.name=v.name);
update public.business_subcategories set category_id='food' where name='مخابز ومخبوزات';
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

-- A matching activity outside the two supported Nargis areas must never leak into the resident feed.
insert into public.businesses(id,name,category_id,subcategory_id,area_id,status,paused,deleted_at)
select '00000000-0000-0000-0000-000000000011','نشاط خارج النطاق','grocery',id,'n3','approved',false,null
from public.business_subcategories where name='سوبر ماركت وبقالة';

-- A recent, complete complementary listing should outrank an older, incomplete
-- same-area complement, while remaining below an exact-specialty match.
insert into public.businesses(id,name,category_id,subcategory_id,area_id,status,paused,deleted_at,description,public_location)
select '00000000-0000-0000-0000-000000000012','خضار مكتمل حديث','grocery',id,'n1','approved',false,null,
       'نشاط يقدم مجموعة متنوعة من الخضروات والفاكهة الطازجة يوميًا بجودة عالية وخدمة توصيل داخل المنطقة',
       'شارع النرجس 1'
from public.business_subcategories where name='خضار وفاكهة';


-- Mirror public directory visibility: every seeded business belongs to an enabled section.
insert into public.business_directory_sections(business_id,section_id)
select id,'businesses' from public.businesses;
