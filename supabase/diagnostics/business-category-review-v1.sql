-- Read-only category and specialty review. No data is modified.
-- Suggestions are heuristic and require an administrator's confirmation.

WITH source AS (
 SELECT b.id,b.name,b.status,b.category_id,c.name AS category_name,
        b.subcategory_id,s.name AS specialty_name,
        coalesce(b.name,'') || ' ' || coalesce(b.description,'') AS haystack
 FROM public.businesses b
 LEFT JOIN public.categories c ON c.id=b.category_id
 LEFT JOIN public.business_subcategories s ON s.id=b.subcategory_id
 WHERE b.deleted_at IS NULL AND b.status <> 'rejected'
), suggested AS (
 SELECT *,
 CASE
   WHEN haystack ~* '(بيجامات|لانجيري|ملابس|شرابات|مفروشات|احذية|أحذية|يونيفورم|uniform|hoodie|t.?shirt)' THEN 'shops'
   WHEN haystack ~* '(مكتبه|مكتبة|ادوات مدرسيه|أدوات مدرسية|كتب خارجيه|كتب خارجية)' THEN 'shops'
   WHEN haystack ~* '(ميك.?اب|مكياج|مستحضرات تجميل|عنايه بالبشره|عناية بالبشرة)' THEN 'beauty'
   WHEN haystack ~* '(فاست.?فود|وجبات سريعه|وجبات سريعة|مطعم|كافيه|كافيهات)' THEN 'food'
   WHEN haystack ~* '(ماركت|مجمدات|لحوم|دواجن|فراخ|عطاره|عطارة|جبنه|جبنة|البان|ألبان|خضار وفاكهه|خضار وفاكهة)' THEN 'grocery'
   WHEN haystack ~* '(طباعه|طباعة|تصوير مستندات|خدمات فوري|ماكينه فوري|ماكينة فوري)' THEN 'services'
   ELSE NULL
 END AS suggested_category_id
 FROM source
)
SELECT id,name,status,category_name,specialty_name,suggested_category_id,
       CASE suggested_category_id
         WHEN 'shops' THEN 'محلات ومنتجات'
         WHEN 'beauty' THEN 'كوافير وتجميل'
         WHEN 'food' THEN 'مطاعم وأكل'
         WHEN 'grocery' THEN 'بقالة وأكل'
         WHEN 'services' THEN 'صنايعية وصيانة'
       END AS suggested_category_name,
       left(haystack,220) AS evidence
FROM suggested
WHERE suggested_category_id IS NOT NULL
  AND suggested_category_id <> category_id
ORDER BY suggested_category_id,name,id;
