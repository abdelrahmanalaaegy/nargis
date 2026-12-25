-- The normalized-name index evaluates this immutable, data-free helper on authenticated writes.
-- Grant only this one function; do not expose the rest of nargis_private.
GRANT EXECUTE ON FUNCTION nargis_private.normalize_business_name_v1(text)
  TO authenticated;
