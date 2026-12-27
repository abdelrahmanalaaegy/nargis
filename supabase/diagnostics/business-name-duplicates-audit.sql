-- Read-only audit of existing normalized duplicate activity names.
-- Rejected activities are intentionally excluded from duplicate groups.
-- Run only in the approved administrative SQL console after the name-normalization
-- function is installed. This query does not modify, merge, or delete any activity.

SELECT
  n.normalized_name,
  count(*) AS duplicate_count,
  jsonb_agg(
    jsonb_build_object(
      'business_id', n.id,
      'name', n.name,
      'owner_id', n.owner_id,
      'category_id', n.category_id,
      'area_id', n.area_id,
      'status', n.status,
      'created_at', n.created_at
    )
    ORDER BY n.created_at, n.id
  ) AS matching_activities
FROM (
  SELECT
    b.id,
    b.name,
    b.owner_id,
    b.category_id,
    b.area_id,
    b.status,
    b.created_at,
    nargis_private.normalize_business_name_v1(b.name) AS normalized_name
  FROM public.businesses b
  WHERE b.deleted_at IS NULL
    AND b.status <> 'rejected'
) AS n
GROUP BY n.normalized_name
HAVING count(*) > 1
ORDER BY duplicate_count DESC, n.normalized_name;
