-- Read-only category and specialty review. No data is modified.
-- Suggestions are heuristic and require an administrator's confirmation.
-- Target specialty names are hints only; validate category/specialty mapping before applying.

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
   WHEN haystack ~* '(مكتبه|مكتبة|مكتبات|مكتبيه|مكتبية|ادوات مدرسيه|أدوات مدرسية|ادوات مكتبيه|أدوات مكتبية|كتب خارجيه|كتب خارجية)' THEN 'shops'
   WHEN haystack ~* '(بيجامات|لانجيري|ملابس|شرابات|مفروشات|احذيه|أحذية|يونيفورم|uniform|hoodie|t.?shirt)' AND haystack !~* '(خياطة|مكواه|غسيل ملابس)' THEN 'shops'
   WHEN haystack ~* '(فاست.?فود|وجبات سريعه|وجبات سريعة|مطعم|كافيه|كافيهات)' THEN 'food'
   WHEN haystack ~* '(ماركت|مجمدات|لحوم|دواجن|فراخ|عطاره|عطارة|جبنه|جبنة|البان|ألبان|خضار وفاكهه|خضار وفاكهة)' THEN 'grocery'
   WHEN category_id <> 'shops' AND haystack ~* '(طباعه|طباعة|تصوير مستندات|خدمات فوري|ماكينه فوري|ماكينة فوري)' THEN 'services'
   -- Beauty is suggested only when the activity itself is clearly a beauty business,
   -- not when beauty products appear among a broad mixed-product catalogue.
   WHEN name ~* '^(ميك.?اب|مكياج|masah beauty)$' THEN 'beauty'
   ELSE NULL
 END AS suggested_category_id,
 CASE
   WHEN haystack ~* '(مكتبه|مكتبة|مكتبات|ادوات مدرسيه|أدوات مدرسية|ادوات مكتبيه|أدوات مكتبية|كتب خارجيه|كتب خارجية)' THEN 'مكتبات وأدوات مدرسية'
   WHEN haystack ~* '(مفروشات)' THEN 'أدوات منزلية'
   WHEN haystack ~* '(بيجامات|لانجيري|ملابس|شرابات|يونيفورم|uniform|hoodie|t.?shirt)' AND haystack !~* '(خياطة|مكواه|غسيل ملابس)' THEN 'ملابس'
   WHEN haystack ~* '(فاست.?فود|وجبات سريعه|وجبات سريعة|مطعم)' THEN 'مطاعم'
   WHEN haystack ~* '(كافيه|كافيهات)' THEN 'كافيهات'
   WHEN haystack ~* '(ماركت)' THEN 'سوبر ماركت وبقالة'
   WHEN haystack ~* '(عطاره|عطارة)' THEN 'عطارة وتوابل'
   WHEN haystack ~* '(جبنه|جبنة|البان|ألبان)' THEN 'ألبان وجبن'
   WHEN haystack ~* '(لحوم|مجمدات|دواجن|فراخ)' THEN 'جزارة ولحوم'
   WHEN haystack ~* '(طباعه|طباعة|تصوير مستندات)' THEN 'تصميم جرافيك وطباعة وإعلانات'
   WHEN name ~* '^(ميك.?اب|مكياج|masah beauty)$' THEN 'مكياج ومستحضرات تجميل'
   ELSE NULL
 END AS suggested_specialty_name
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
       suggested_specialty_name,
       left(haystack,220) AS evidence
FROM suggested
WHERE suggested_category_id IS NOT NULL
  AND suggested_category_id <> category_id
ORDER BY suggested_category_id,name,id;
