-- Close the active-session gap in the important-places and mall RPCs.
-- Membership checks remain in place; the session guard additionally rejects
-- revoked, expired, suspended, or otherwise invalid authenticated sessions.
BEGIN;

CREATE OR REPLACE FUNCTION public.important_places_admin_feed_v1()
RETURNS SETOF jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  PERFORM nargis_private.require_active_session();
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.admin_members a WHERE a.user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'admin membership required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT (to_jsonb(p) - 'image_data_url') || jsonb_build_object('has_image', p.image_data_url IS NOT NULL)
    FROM public.important_places p
    ORDER BY p.sort_order, p.category, p.name
    LIMIT 500;
END
$function$;

CREATE OR REPLACE FUNCTION public.important_place_save_v1(
  p_id uuid,
  p_category text,
  p_name text,
  p_description text,
  p_address text,
  p_phone text,
  p_latitude double precision,
  p_longitude double precision,
  p_image_data_url text,
  p_schedule jsonb,
  p_hours_text text,
  p_is_active boolean,
  p_sort_order integer
) RETURNS public.important_places
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE result public.important_places;
BEGIN
  PERFORM nargis_private.require_active_session();
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.admin_members a WHERE a.user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'admin membership required' USING ERRCODE = '42501';
  END IF;
  IF p_id IS NULL THEN
    INSERT INTO public.important_places(
      category,name,description,address,phone,latitude,longitude,image_data_url,
      schedule,hours_text,is_active,sort_order
    ) VALUES (
      p_category,btrim(p_name),coalesce(p_description,''),btrim(p_address),
      nullif(btrim(coalesce(p_phone,'')),''),p_latitude,p_longitude,
      CASE WHEN p_image_data_url IS NULL OR p_image_data_url IN ('','__REMOVE_IMAGE__') THEN NULL ELSE p_image_data_url END,
      coalesce(p_schedule,'[]'::jsonb),
      coalesce(p_hours_text,''),coalesce(p_is_active,true),coalesce(p_sort_order,100)
    ) RETURNING * INTO result;
  ELSE
    UPDATE public.important_places SET
      category=p_category,
      name=btrim(p_name),
      description=coalesce(p_description,''),
      address=btrim(p_address),
      phone=nullif(btrim(coalesce(p_phone,'')),''),
      latitude=p_latitude,
      longitude=p_longitude,
      image_data_url=CASE
        WHEN p_image_data_url IS NULL THEN image_data_url
        WHEN p_image_data_url IN ('','__REMOVE_IMAGE__') THEN NULL
        ELSE p_image_data_url
      END,
      schedule=coalesce(p_schedule,'[]'::jsonb),
      hours_text=coalesce(p_hours_text,''),
      is_active=coalesce(p_is_active,true),
      sort_order=coalesce(p_sort_order,100)
    WHERE id=p_id RETURNING * INTO result;
    IF result.id IS NULL THEN
      RAISE EXCEPTION 'place not found' USING ERRCODE = 'P0002';
    END IF;
  END IF;
  RETURN result;
END
$function$;

CREATE OR REPLACE FUNCTION public.mall_suggestion_submit_v1(
  p_name text,
  p_address text DEFAULT NULL,
  p_details text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE v_id uuid;
BEGIN
  PERFORM nargis_private.require_active_session();
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE='42501';
  END IF;
  IF char_length(btrim(coalesce(p_name,''))) NOT BETWEEN 2 AND 120 THEN
    RAISE EXCEPTION 'invalid name' USING ERRCODE='22023';
  END IF;
  IF EXISTS(
    SELECT 1 FROM public.commercial_venues v
    WHERE v.venue_type='mall' AND lower(btrim(v.name))=lower(btrim(p_name))
  ) THEN
    RETURN jsonb_build_object('state','already_exists');
  END IF;
  INSERT INTO public.commercial_venue_suggestions(name,address,details,suggested_by)
  VALUES(btrim(p_name),nullif(btrim(coalesce(p_address,'')),''),left(coalesce(p_details,''),600),auth.uid())
  RETURNING id INTO v_id;
  RETURN jsonb_build_object('state','submitted','id',v_id);
END
$function$;

CREATE OR REPLACE FUNCTION public.mall_admin_feed_v1()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  PERFORM nargis_private.require_active_session();
  IF auth.uid() IS NULL OR NOT EXISTS(
    SELECT 1 FROM public.admin_members a WHERE a.user_id=auth.uid()
  ) THEN
    RAISE EXCEPTION 'admin membership required' USING ERRCODE='42501';
  END IF;
  RETURN jsonb_build_object(
    'venues',(
      SELECT coalesce(jsonb_agg(to_jsonb(v) ORDER BY v.sort_order,v.name),'[]'::jsonb)
      FROM public.commercial_venues v
    ),
    'suggestions',(
      SELECT coalesce(jsonb_agg(to_jsonb(s) ORDER BY s.created_at),'[]'::jsonb)
      FROM public.commercial_venue_suggestions s WHERE s.status='pending'
    )
  );
END
$function$;

CREATE OR REPLACE FUNCTION public.mall_admin_save_v1(
  p_id uuid,
  p_name text,
  p_address text,
  p_operational_status text,
  p_is_active boolean,
  p_sort_order integer DEFAULT 100
)
RETURNS public.commercial_venues
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE result public.commercial_venues;
BEGIN
  PERFORM nargis_private.require_active_session();
  IF auth.uid() IS NULL OR NOT EXISTS(
    SELECT 1 FROM public.admin_members a WHERE a.user_id=auth.uid()
  ) THEN
    RAISE EXCEPTION 'admin membership required' USING ERRCODE='42501';
  END IF;
  IF char_length(btrim(coalesce(p_name,''))) NOT BETWEEN 2 AND 120
    OR coalesce(p_operational_status,'') NOT IN ('unknown','operating','under_construction','opening_soon','temporarily_closed','closed','cancelled') THEN
    RAISE EXCEPTION 'invalid venue data' USING ERRCODE='22023';
  END IF;
  IF p_id IS NULL THEN
    INSERT INTO public.commercial_venues(
      name,address,operational_status,is_active,is_approved,created_by,updated_by,sort_order
    ) VALUES(
      btrim(p_name),nullif(btrim(coalesce(p_address,'')),''),p_operational_status,
      coalesce(p_is_active,true),true,auth.uid(),auth.uid(),coalesce(p_sort_order,100)
    ) RETURNING * INTO result;
  ELSE
    UPDATE public.commercial_venues SET
      name=btrim(p_name),
      address=nullif(btrim(coalesce(p_address,'')),''),
      operational_status=p_operational_status,
      is_active=coalesce(p_is_active,true),
      sort_order=coalesce(p_sort_order,100),
      updated_by=auth.uid(),
      updated_at=now()
    WHERE id=p_id RETURNING * INTO result;
    IF result.id IS NULL THEN
      RAISE EXCEPTION 'venue not found' USING ERRCODE='P0002';
    END IF;
  END IF;
  RETURN result;
END
$function$;

CREATE OR REPLACE FUNCTION public.mall_suggestion_decide_v1(
  p_id uuid,
  p_decision text,
  p_operational_status text DEFAULT 'unknown'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE s public.commercial_venue_suggestions; v_id uuid;
BEGIN
  PERFORM nargis_private.require_active_session();
  IF auth.uid() IS NULL OR NOT EXISTS(
    SELECT 1 FROM public.admin_members a WHERE a.user_id=auth.uid()
  ) THEN
    RAISE EXCEPTION 'admin membership required' USING ERRCODE='42501';
  END IF;
  IF p_decision NOT IN ('approve','reject')
    OR p_operational_status NOT IN ('unknown','operating','under_construction','opening_soon','temporarily_closed','closed','cancelled') THEN
    RAISE EXCEPTION 'invalid decision' USING ERRCODE='22023';
  END IF;
  SELECT * INTO s
  FROM public.commercial_venue_suggestions
  WHERE id=p_id AND status='pending'
  FOR UPDATE;
  IF s.id IS NULL THEN
    RETURN jsonb_build_object('state','stale');
  END IF;
  IF p_decision='approve' THEN
    INSERT INTO public.commercial_venues(
      name,venue_type,address,operational_status,is_approved,is_active,created_by,updated_by
    ) VALUES(
      s.name,s.venue_type,s.address,p_operational_status,true,true,auth.uid(),auth.uid()
    )
    ON CONFLICT(venue_type,name) DO UPDATE SET
      is_approved=true,
      is_active=true,
      operational_status=excluded.operational_status,
      updated_at=now(),
      updated_by=auth.uid()
    RETURNING id INTO v_id;
  END IF;
  UPDATE public.commercial_venue_suggestions
  SET status=CASE WHEN p_decision='approve' THEN 'approved' ELSE 'rejected' END,
      reviewed_by=auth.uid(),
      reviewed_at=now(),
      approved_venue_id=v_id
  WHERE id=p_id;
  RETURN jsonb_build_object('state','saved','venue_id',v_id);
END
$function$;


CREATE OR REPLACE FUNCTION public.important_place_image_v1(p_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE result text;
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.important_places p
    WHERE p.id = p_id
      AND (
        p.is_active = true
        OR EXISTS (
          SELECT 1 FROM public.admin_members a WHERE a.user_id = auth.uid()
        )
      )
  ) THEN
    RETURN NULL;
  END IF;

  -- Active place images remain public. Inactive place images are admin-only
  -- and must use a live, non-revoked session.
  IF NOT EXISTS (
    SELECT 1 FROM public.important_places p WHERE p.id = p_id AND p.is_active = true
  ) THEN
    PERFORM nargis_private.require_active_session();
  END IF;

  SELECT p.image_data_url INTO result
  FROM public.important_places p
  WHERE p.id = p_id;
  RETURN result;
END
$function$;


CREATE OR REPLACE FUNCTION public.check_business_name_available_v1(
  p_name text,
  p_exclude_business_id uuid DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE normalized_name text;
BEGIN
  PERFORM nargis_private.require_active_session();
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE='42501';
  END IF;

  normalized_name := nargis_private.normalize_business_name_v1(p_name);
  IF char_length(normalized_name)<2 THEN
    RETURN true;
  END IF;

  RETURN NOT EXISTS (
    SELECT 1
    FROM public.businesses b
    WHERE b.id IS DISTINCT FROM p_exclude_business_id
      AND b.deleted_at IS NULL
      AND nargis_private.normalize_business_name_v1(b.name)=normalized_name
  );
END
$function$;

COMMIT;
