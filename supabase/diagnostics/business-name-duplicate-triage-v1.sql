-- Read-only duplicate-name triage. Does not merge, rename, or delete rows.
-- Rejected activities are excluded from duplicate groups, not counted as duplicates.
WITH normalized AS (
 SELECT b.id,b.name,b.owner_id,b.status,b.category_id,b.area_id,b.created_at,
        nargis_private.normalize_business_name_v1(b.name) AS normalized_name
 FROM public.businesses b
 WHERE b.deleted_at IS NULL
   AND b.status <> 'rejected'
), groups AS (
 SELECT normalized_name,count(*) AS total_rows,
        count(*) FILTER (WHERE status='approved') AS approved_rows,
        count(*) FILTER (WHERE status='pending') AS pending_rows,
        count(*) FILTER (WHERE status='suspended') AS suspended_rows,
        count(DISTINCT owner_id) AS distinct_owners
 FROM normalized GROUP BY normalized_name HAVING count(*)>1
)
SELECT g.*,jsonb_agg(jsonb_build_object(
 'id',n.id,'name',n.name,'status',n.status,'owner_id',n.owner_id,
 'category_id',n.category_id,'area_id',n.area_id,'created_at',n.created_at
) ORDER BY n.created_at,n.id) AS records
FROM groups g JOIN normalized n USING(normalized_name)
GROUP BY g.normalized_name,g.total_rows,g.approved_rows,g.pending_rows,
         g.suspended_rows,g.distinct_owners
ORDER BY g.approved_rows DESC,g.total_rows DESC,g.normalized_name;
