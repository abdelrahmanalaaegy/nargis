-- Grant the authenticated merchant role the table privileges required by the
-- owner-scoped RLS policies. RLS remains the authorization boundary.
grant insert, update on public.catalog_items to authenticated;
grant insert, update on public.listing_photos_v5 to authenticated;
