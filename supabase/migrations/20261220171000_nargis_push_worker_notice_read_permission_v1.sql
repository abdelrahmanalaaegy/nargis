-- The service-role push worker reads the notice's read state while claiming jobs.
-- This is a narrow backend-only grant; anon/authenticated receive no additional access.
GRANT SELECT ON TABLE public.smart_notice_inbox_v1 TO service_role;
