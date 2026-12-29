create index if not exists businesses_public_location_search_trgm_idx
  on public.businesses using gin (public_location extensions.gin_trgm_ops);
