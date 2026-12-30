begin;
-- Legacy admin pause used enabled=false before explicit lifecycle state existed.
-- Preserve that state so administrators can resume eligible campaigns through the audited RPC.
update public.ad_campaigns_v1
set lifecycle_status='paused',
    paused_at=coalesce(paused_at,created_at,now()),
    pause_reason=coalesce(nullif(btrim(pause_reason),''),'إيقاف سابق قبل تسجيل دورة حالات الحملة')
where lifecycle_status='active'
  and enabled=false
  and approval_status='approved'
  and payment_status='confirmed'
  and ends_at>now();
commit;