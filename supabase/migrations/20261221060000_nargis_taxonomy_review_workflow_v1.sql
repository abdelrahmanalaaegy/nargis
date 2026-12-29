-- Admin-only, revision-safe taxonomy review workflow.
-- Queue rows are proposals only; no business taxonomy is changed by this migration.
CREATE SCHEMA IF NOT EXISTS nargis_private;

CREATE TABLE IF NOT EXISTS nargis_private.business_taxonomy_review_queue (
  review_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  issue_type text NOT NULL CHECK (issue_type IN ('missing_specialty','category_mismatch')),
  suggested_category_id text NULL REFERENCES public.categories(id),
  suggested_subcategory_id uuid NULL REFERENCES public.business_subcategories(id),
  confidence text NOT NULL DEFAULT 'low' CHECK (confidence IN ('high','medium','low')),
  rationale text NOT NULL,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','approved','rejected','deferred','info_requested')),
  snapshot_revision bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz NULL,
  reviewed_by uuid NULL,
  UNIQUE (business_id, issue_type),
  CHECK (suggested_subcategory_id IS NULL OR suggested_category_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS business_taxonomy_review_queue_open_idx
  ON nargis_private.business_taxonomy_review_queue (issue_type, created_at, review_id)
  WHERE state IN ('pending','deferred','info_requested');

CREATE TABLE IF NOT EXISTS nargis_private.business_taxonomy_review_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  review_id uuid NOT NULL REFERENCES nargis_private.business_taxonomy_review_queue(review_id) ON DELETE RESTRICT,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  reviewer_id uuid NOT NULL,
  decision text NOT NULL CHECK (decision IN ('approve','reject','defer','request_info','refresh')),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 5 AND 500),
  previous_category_id text NOT NULL,
  previous_subcategory_id uuid NULL,
  new_category_id text NOT NULL,
  new_subcategory_id uuid NULL,
  previous_revision bigint NOT NULL,
  new_revision bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS business_taxonomy_review_audit_recent_idx
  ON nargis_private.business_taxonomy_review_audit (created_at DESC, id DESC);

ALTER TABLE nargis_private.business_taxonomy_review_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE nargis_private.business_taxonomy_review_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE nargis_private.business_taxonomy_review_queue FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE nargis_private.business_taxonomy_review_audit FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE nargis_private.business_taxonomy_review_audit_id_seq FROM PUBLIC, anon, authenticated;

-- Snapshot all currently approved active businesses without a specialty.
-- Recommendations intentionally remain null where evidence is insufficient.
WITH recommendations(business_id, suggested_category_id, suggested_subcategory_id, confidence, rationale) AS (
  VALUES
  ('97aa690b-3014-43f1-82da-56b8b21240a5'::uuid,'food','34da7f2c-defb-437e-9b68-ba37d5a4fd53'::uuid,'medium','الوصف يذكر فاست فود؛ اقتراح مطاعم، مع ضرورة تأكيد طبيعة قائمة الطعام.'),
  ('e1eb9178-3834-4ad1-96bb-e4ec57d7ce99'::uuid,'shops','603f4fe1-cf7e-4187-b434-d408ab254a8e'::uuid,'high','الوصف يركز على بيع ألعاب الأطفال؛ تخصص محلات ألعاب أطفال مناسب.'),
  ('034a1c01-584a-42a7-ac05-d137d2deb535'::uuid,'homebiz','1fdd08ea-c5db-4a54-956a-5a854026f137'::uuid,'medium','النشاط يجمع الطباعة وخدمات فوري؛ الطباعة تخصص مناسب لكن يلزم التأكد من النشاط الأساسي.'),
  ('3d556896-c3fb-4377-b19e-ddcb63deb481'::uuid,'grocery','b6b8c8e1-5a72-4f21-9d5c-6b6d9c110005'::uuid,'high','الوصف يركز على المكسرات والكاندي والمقرمشات والتسالي.'),
  ('d7191a85-effb-4d00-a5e8-34215f2e8e23'::uuid,NULL::text,NULL::uuid,'medium','ديكورات وجبس بورد؛ لا يوجد تخصص مطابق حاليًا، ولا نقترح تخصصًا غير موجود.'),
  ('43562d1d-7ad7-4863-95d6-ad4184e81996'::uuid,NULL::text,NULL::uuid,'low','نشاط متعدد المنتجات: ملابس ومفروشات وأدوات منزلية؛ لا يُفرض تخصص واحد.'),
  ('c8c61a2c-caaf-4e1c-a0c8-605b4d1775ff'::uuid,NULL::text,NULL::uuid,'low','تركيب العطور نشاط متخصص غير ممثل حاليًا في قائمة التخصصات؛ يحتاج قرارًا بشأن إضافة تخصص.'),
  ('349c53c1-b0ca-4e24-8346-5f11c2780ccc'::uuid,'grocery','b4de2d40-b651-4831-9f1c-6fec4742c9b4'::uuid,'high','الوصف يذكر الجبن والزبدة البلدية؛ ألبان وجبن.'),
  ('d300ab35-7036-40c1-bbfb-475835144194'::uuid,'shops','c43460a5-12ef-48d3-b105-075b1f955c39'::uuid,'high','بيع شرابات رجالي وحريمي وأطفال؛ يندرج تحت الملابس.'),
  ('7c266f5f-e3c9-4895-a651-f8fae5099d8d'::uuid,NULL::text,NULL::uuid,'medium','رخام ومطابخ وتشطيبات؛ لا يوجد تخصص مطابق حاليًا.'),
  ('d355433a-d863-4402-a742-731e1d74d93e'::uuid,'shops','b6b8c8e1-5a72-4f21-9d5c-6b6d9c110043'::uuid,'medium','الوصف يصف بيع فلاتر وشمعات مياه؛ مستلزمات طبية/منتجات صحية هو الأقرب المتاح، مع تأكيد طبيعة النشاط.'),
  ('d435e9a6-64bf-47e8-90f4-bebbdf75ea04'::uuid,'homebiz','1fdd08ea-c5db-4a54-956a-5a854026f137'::uuid,'high','طباعة ألوان وأبيض وأسود؛ طباعة وهدايا.'),
  ('0bf9a432-6cc2-4bc0-9d31-771c6ac4a4cc'::uuid,NULL::text,NULL::uuid,'low','يجمع المستعمل والمواد الغذائية؛ يحتاج تحديد النشاط الأساسي قبل التصنيف.'),
  ('dd096196-2a83-4686-a37b-1d09aa39751b'::uuid,'health','8fc28786-dd8e-49a7-b611-0c1ede83ae12'::uuid,'high','عيادات طبية متعددة التخصصات؛ تخصص عيادات طبية.'),
  ('807e041b-024f-4399-b65a-6e1691f63c02'::uuid,NULL::text,NULL::uuid,'low','منظفات ومبيدات؛ لا يوجد تخصص مباشر مطابق في التصنيفات الحالية.'),
  ('0f2ae7e2-92a8-495a-b423-579a94c764dc'::uuid,'shops','603f4fe1-cf7e-4187-b434-d408ab254a8e'::uuid,'medium','الوصف يذكر ألعاب أطفال؛ التخصص الحالي المتاح محلات ألعاب أطفال، وليس مركز تنمية مهارات.'),
  ('87fe420e-a58b-4101-b1da-fe753bd36347'::uuid,'shops','9597eca1-c586-44d6-b76e-b1a46e5ef72d'::uuid,'medium','المكتبة تبيع أدوات مكتبية مع منتجات أخرى؛ المكتبات وأدوات مدرسية هي النشاط الأقرب.'),
  ('3e74edf2-24d9-4ede-9e49-80b47a6788cb'::uuid,NULL::text,NULL::uuid,'low','تشكيلة متعددة تشمل أدوات منزلية ومكتبية وملابس؛ لا يُفرض تخصص واحد.'),
  ('22d2a6f0-039c-42e4-99d9-ab2565a2c6c4'::uuid,NULL::text,NULL::uuid,'low','منتجات متعددة من المنظفات والتجميل والأغذية؛ يلزم تحديد النشاط الأساسي أو دعم أكثر من تخصص.'),
  ('738d5b94-4eda-4f9b-9926-8c6f7d295dee'::uuid,'homebiz','1fdd08ea-c5db-4a54-956a-5a854026f137'::uuid,'medium','خدمات تصوير وطباعة من الهاتف؛ الطباعة أقرب تخصص متاح.'),
  ('4e9eca17-175a-4de0-a1fe-a1e0576c9e85'::uuid,NULL::text,NULL::uuid,'low','يجمع خدمات فوري والتصوير والطباعة؛ يلزم تحديد النشاط الأساسي قبل اعتماد تخصص.')
)
INSERT INTO nargis_private.business_taxonomy_review_queue
  (business_id, issue_type, suggested_category_id, suggested_subcategory_id, confidence, rationale, snapshot_revision)
SELECT b.id,'missing_specialty',r.suggested_category_id,r.suggested_subcategory_id,r.confidence,r.rationale,b.review_revision
FROM recommendations r
JOIN public.businesses b ON b.id=r.business_id
WHERE b.status='approved' AND b.deleted_at IS NULL AND b.subcategory_id IS NULL
ON CONFLICT (business_id, issue_type) DO NOTHING;

-- High-confidence category corrections only. Ambiguous/multi-category cases stay out of this queue.
WITH recommendations(business_id, suggested_category_id, suggested_subcategory_id, rationale) AS (
  VALUES
  ('25f4ead4-0193-4d2b-b128-b6612a640cc7'::uuid,'shops','c43460a5-12ef-48d3-b105-075b1f955c39'::uuid,'ملابس حريمي وأطفال ورجالي؛ التصنيف الحالي تجميل لا يطابق النشاط.'),
  ('ab96bca0-0b28-460f-8706-13e3a81ab76e'::uuid,'shops','156c8442-1a8a-4c34-820b-09396023cc00'::uuid,'مفروشات وأدوات منزلية؛ التصنيف الحالي توصيل طلبات غير مطابق.'),
  ('21968a77-1b9a-4ce2-958b-0ee4ff78aaf6'::uuid,'shops','9597eca1-c586-44d6-b76e-b1a46e5ef72d'::uuid,'بيع كتب تأسيس وكتب خارجية؛ المكتبات وأدوات مدرسية.'),
  ('8cf7093a-9f8f-4524-be82-872567f1bb2d'::uuid,'shops','9597eca1-c586-44d6-b76e-b1a46e5ef72d'::uuid,'مكتبة وأدوات مدرسية وكتب خارجية؛ التصنيف الحالي مركز تعليمي لا يطابق البيع بالتجزئة.'),
  ('a702ee98-78e2-4af0-a61e-fb40530b12ad'::uuid,'grocery','db5cf28c-0a4b-489a-a518-040e7e16ac4d'::uuid,'بيع لحوم ومجمدات؛ التصنيف الحالي منتجات معمولة في البيت غير مطابق.'),
  ('8358d53b-7d8d-4dd2-bd17-aca6c8947e8a'::uuid,'grocery','01efb463-08ea-4183-ba60-6f7df48d6126'::uuid,'ميني ماركت وعطارة ومجمدات؛ البقالة والسوبر ماركت هو التصنيف الأساسي الأقرب.'),
  ('944d8c5a-9f40-4e7e-a326-3a6a10004b18'::uuid,'beauty','d6989a0f-421b-4dc7-ac22-eaacb1d22630'::uuid,'بيع مكياج؛ التصنيف الحالي شغل من البيت مع تخصص منتجات معمولة في البيت غير مطابق.')
)
INSERT INTO nargis_private.business_taxonomy_review_queue
  (business_id, issue_type, suggested_category_id, suggested_subcategory_id, confidence, rationale, snapshot_revision)
SELECT b.id,'category_mismatch',r.suggested_category_id,r.suggested_subcategory_id,'high',r.rationale,b.review_revision
FROM recommendations r
JOIN public.businesses b ON b.id=r.business_id
WHERE b.status='approved' AND b.deleted_at IS NULL
ON CONFLICT (business_id, issue_type) DO NOTHING;

CREATE OR REPLACE FUNCTION public.admin_taxonomy_review_feed_v1()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_items jsonb;
  v_audit jsonb;
  v_missing bigint;
  v_mismatch bigint;
BEGIN
  PERFORM nargis_private.require_active_session();
  IF v_actor IS NULL OR NOT nargis_private.is_account_access_allowed(
    v_actor, (nullif((auth.jwt()->>'session_id'),'')::uuid)
  ) THEN
    RAISE EXCEPTION 'active session required' USING errcode='42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.admin_members a WHERE a.user_id=v_actor) THEN
    RAISE EXCEPTION 'admin access required' USING errcode='42501';
  END IF;

  SELECT count(*) FILTER (WHERE q.issue_type='missing_specialty'),
         count(*) FILTER (WHERE q.issue_type='category_mismatch')
    INTO v_missing,v_mismatch
  FROM nargis_private.business_taxonomy_review_queue q
  JOIN public.businesses b ON b.id=q.business_id
  WHERE q.state IN ('pending','deferred','info_requested')
    AND b.status='approved' AND b.deleted_at IS NULL;

  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.issue_type,x.business_name), '[]'::jsonb)
    INTO v_items
  FROM (
    SELECT q.review_id,q.business_id,q.issue_type,b.name AS business_name,b.description,
      b.category_id AS current_category_id,cc.name AS current_category_name,
      b.subcategory_id AS current_specialty_id,cs.name AS current_specialty_name,
      q.suggested_category_id,scat.name AS suggested_category_name,
      q.suggested_subcategory_id AS suggested_specialty_id,ss.name AS suggested_specialty_name,
      q.confidence,
      CASE q.confidence WHEN 'high' THEN 'ثقة مرتفعة' WHEN 'medium' THEN 'ثقة متوسطة' ELSE 'يحتاج تحقق' END AS confidence_label,
      q.rationale,q.snapshot_revision,b.review_revision,
      (q.snapshot_revision IS DISTINCT FROM b.review_revision) AS is_stale
    FROM nargis_private.business_taxonomy_review_queue q
    JOIN public.businesses b ON b.id=q.business_id
    LEFT JOIN public.categories cc ON cc.id=b.category_id
    LEFT JOIN public.business_subcategories cs ON cs.id=b.subcategory_id
    LEFT JOIN public.categories scat ON scat.id=q.suggested_category_id
    LEFT JOIN public.business_subcategories ss ON ss.id=q.suggested_subcategory_id
    WHERE q.state IN ('pending','deferred','info_requested')
      AND b.status='approved' AND b.deleted_at IS NULL
  ) x;

  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC,x.id DESC),'[]'::jsonb)
    INTO v_audit
  FROM (
    SELECT a.id,a.business_id,b.name AS business_name,a.decision,a.reason,a.created_at,a.reviewer_id,
      CASE a.decision WHEN 'approve' THEN 'اعتماد' WHEN 'reject' THEN 'رفض'
        WHEN 'defer' THEN 'تأجيل' WHEN 'refresh' THEN 'إعادة فحص' ELSE 'طلب معلومات' END AS decision_label
    FROM nargis_private.business_taxonomy_review_audit a
    LEFT JOIN public.businesses b ON b.id=a.business_id
    ORDER BY a.created_at DESC,a.id DESC
    LIMIT 30
  ) x;

  RETURN jsonb_build_object(
    'state','ready','items',v_items,'audit',v_audit,
    'counts',jsonb_build_object('missing_specialty',v_missing,'category_mismatch',v_mismatch)
  );
END
$function$;

CREATE OR REPLACE FUNCTION public.admin_taxonomy_review_decision_v1(
  p_review_id uuid,
  p_business_id uuid,
  p_decision text,
  p_reason text,
  p_expected_revision bigint
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_queue nargis_private.business_taxonomy_review_queue%rowtype;
  v_business public.businesses%rowtype;
  v_target_category text;
  v_target_subcategory uuid;
  v_previous_category text;
  v_previous_subcategory uuid;
  v_previous_revision bigint;
BEGIN
  PERFORM nargis_private.require_active_session();
  IF v_actor IS NULL OR NOT nargis_private.is_account_access_allowed(
    v_actor, (nullif((auth.jwt()->>'session_id'),'')::uuid)
  ) THEN
    RAISE EXCEPTION 'active session required' USING errcode='42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.admin_members a WHERE a.user_id=v_actor) THEN
    RAISE EXCEPTION 'admin access required' USING errcode='42501';
  END IF;
  IF p_review_id IS NULL OR p_business_id IS NULL
    OR p_decision IS NULL OR p_decision NOT IN ('approve','reject','defer','request_info','refresh')
    OR p_reason IS NULL OR length(btrim(p_reason)) NOT BETWEEN 5 AND 500
    OR p_expected_revision IS NULL THEN
    RAISE EXCEPTION 'invalid taxonomy review decision' USING errcode='22023';
  END IF;

  SELECT * INTO v_queue
  FROM nargis_private.business_taxonomy_review_queue q
  WHERE q.review_id=p_review_id AND q.business_id=p_business_id
  FOR UPDATE;
  IF NOT FOUND OR v_queue.state NOT IN ('pending','deferred','info_requested') THEN
    RAISE EXCEPTION 'review item unavailable; refresh the queue' USING errcode='P0002';
  END IF;

  SELECT * INTO v_business
  FROM public.businesses b
  WHERE b.id=p_business_id AND b.deleted_at IS NULL AND b.status='approved'
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'business is no longer active and approved' USING errcode='P0002';
  END IF;
  IF v_business.review_revision<>p_expected_revision
    OR (v_queue.snapshot_revision<>p_expected_revision AND p_decision<>'refresh') THEN
    RAISE EXCEPTION 'business changed; refresh before deciding' USING errcode='40001';
  END IF;

  v_target_category := v_business.category_id;
  v_target_subcategory := v_business.subcategory_id;
  v_previous_category := v_business.category_id;
  v_previous_subcategory := v_business.subcategory_id;
  v_previous_revision := v_business.review_revision;

  IF p_decision='refresh' THEN
    UPDATE nargis_private.business_taxonomy_review_queue
      SET snapshot_revision=v_business.review_revision,confidence='low',
        rationale=left(rationale || ' — تمت إعادة الفحص بعد تغير بيانات النشاط؛ راجع الاقتراح من جديد.',1000),
        state='pending',updated_at=now(),reviewed_at=NULL,reviewed_by=NULL
      WHERE review_id=v_queue.review_id;
  ELSIF p_decision='approve' THEN
    IF v_queue.suggested_category_id IS NULL AND v_queue.suggested_subcategory_id IS NULL THEN
      RAISE EXCEPTION 'no safe taxonomy proposal exists; defer or request information' USING errcode='22023';
    END IF;
    v_target_category := coalesce(v_queue.suggested_category_id,v_business.category_id);
    v_target_subcategory := v_queue.suggested_subcategory_id;
    IF NOT EXISTS (SELECT 1 FROM public.categories c WHERE c.id=v_target_category AND c.business_enabled) THEN
      RAISE EXCEPTION 'suggested category is unavailable' USING errcode='22023';
    END IF;
    IF v_target_subcategory IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.business_subcategories s
      WHERE s.id=v_target_subcategory AND s.category_id=v_target_category AND s.enabled
    ) THEN
      RAISE EXCEPTION 'suggested specialty does not belong to the selected category' USING errcode='22023';
    END IF;
    UPDATE public.businesses
      SET category_id=v_target_category,subcategory_id=v_target_subcategory
      WHERE id=p_business_id;
    SELECT * INTO v_business FROM public.businesses WHERE id=p_business_id;
  END IF;

  INSERT INTO nargis_private.business_taxonomy_review_audit(
    review_id,business_id,reviewer_id,decision,reason,
    previous_category_id,previous_subcategory_id,new_category_id,new_subcategory_id,
    previous_revision,new_revision
  ) VALUES (
    v_queue.review_id,p_business_id,v_actor,p_decision,btrim(p_reason),
    v_previous_category,v_previous_subcategory,v_target_category,v_target_subcategory,
    v_previous_revision,v_business.review_revision
  );

  UPDATE nargis_private.business_taxonomy_review_queue
    SET state=CASE p_decision WHEN 'approve' THEN 'approved' WHEN 'reject' THEN 'rejected'
      WHEN 'defer' THEN 'deferred' WHEN 'refresh' THEN 'pending' ELSE 'info_requested' END,
      snapshot_revision=v_business.review_revision,updated_at=now(),
      reviewed_at=CASE WHEN p_decision IN ('approve','reject') THEN now() ELSE NULL END,
      reviewed_by=CASE WHEN p_decision IN ('approve','reject') THEN v_actor ELSE NULL END
    WHERE review_id=v_queue.review_id;

  RETURN jsonb_build_object('state','saved','decision',p_decision,
    'business_id',p_business_id,'review_revision',v_business.review_revision);
END
$function$;

REVOKE ALL ON FUNCTION public.admin_taxonomy_review_feed_v1() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_taxonomy_review_feed_v1() TO authenticated;
REVOKE ALL ON FUNCTION public.admin_taxonomy_review_decision_v1(uuid,uuid,text,text,bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_taxonomy_review_decision_v1(uuid,uuid,text,text,bigint) TO authenticated;
