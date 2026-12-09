BEGIN;

SET LOCAL ROLE authenticated;
DO $$
DECLARE org constant uuid := '10000000-0000-4000-8000-000000000000';
BEGIN
  IF has_table_privilege('public.rassan_mail_settings','SELECT')
    OR has_table_privilege('anon','public.rassan_mail_settings','SELECT')
  THEN RAISE EXCEPTION 'SMTP credential table is directly exposed'; END IF;
  IF public.rassan_mail_admin(org) THEN RAISE EXCEPTION 'SMTP administration accepted a missing session'; END IF;

  PERFORM set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}',true);
  IF NOT public.rassan_mail_admin(org) THEN RAISE EXCEPTION 'Existing administrator denied SMTP administration'; END IF;
  BEGIN
    SELECT * FROM public.rassan_mail_settings;
    RAISE EXCEPTION 'Administrator browser can access the raw credential table';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END;
$$;
SET LOCAL ROLE service_role;
DO $$
BEGIN
  BEGIN
    INSERT INTO public.rassan_mail_settings(organization_id,settings,enabled)
      VALUES ('10000000-0000-4000-8000-000000000000','{}',true);
    RAISE EXCEPTION 'SMTP enabled without verification';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END;
$$;

ROLLBACK;
