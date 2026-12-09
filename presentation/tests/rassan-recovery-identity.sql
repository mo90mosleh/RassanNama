BEGIN;

INSERT INTO auth.users(id,email,email_confirmed_at) VALUES
  ('20000000-0000-4000-8000-000000000002','owner+fixture-viewer@example.invalid',now()),
  ('20000000-0000-4000-8000-000000000003','disabled@example.invalid',now()),
  ('20000000-0000-4000-8000-000000000004','unverified@example.invalid',NULL);

UPDATE public.portal_memberships SET username='Admin' WHERE user_id='20000000-0000-4000-8000-000000000001';
INSERT INTO public.portal_memberships(organization_id,user_id,username,role,active) VALUES
  ('10000000-0000-4000-8000-000000000000','20000000-0000-4000-8000-000000000002','Viewer','VIEWER',true),
  ('10000000-0000-4000-8000-000000000000','20000000-0000-4000-8000-000000000003','DisabledFixture','VIEWER',false),
  ('10000000-0000-4000-8000-000000000000','20000000-0000-4000-8000-000000000004','UnverifiedFixture','VIEWER',true);

DO $$
BEGIN
  IF has_function_privilege('anon','public.rassan_reserve_self_recovery(uuid,text,text)','EXECUTE')
    OR has_function_privilege('authenticated','public.rassan_reserve_self_recovery(uuid,text,text)','EXECUTE')
    OR has_function_privilege('authenticated','public.rassan_reserve_admin_reset(uuid,uuid)','EXECUTE')
    OR has_function_privilege('authenticated','public.rassan_recovery_member_active(uuid,uuid)','EXECUTE')
    OR has_table_privilege('service_role','portal_auth.recovery_attempts','SELECT')
  THEN RAISE EXCEPTION 'Recovery internals were exposed'; END IF;
END;
$$;

SET LOCAL ROLE service_role;
DO $$
DECLARE
  org constant uuid := '10000000-0000-4000-8000-000000000000';
  admin_id constant uuid := '20000000-0000-4000-8000-000000000001';
  viewer_id constant uuid := '20000000-0000-4000-8000-000000000002';
BEGIN
  IF NOT public.rassan_recovery_member_active(org,viewer_id)
    OR public.rassan_recovery_member_active(org,'20000000-0000-4000-8000-000000000003')
    OR public.rassan_recovery_member_active(org,'20000000-0000-4000-8000-000000000004')
  THEN RAISE EXCEPTION 'Redemption did not verify active confirmed membership'; END IF;
  IF EXISTS (SELECT FROM public.rassan_reserve_self_recovery(org,'Viewer','owner@example.invalid'))
    OR EXISTS (SELECT FROM public.rassan_reserve_self_recovery(org,'Admin','owner+fixture-viewer@example.invalid'))
    OR EXISTS (SELECT FROM public.rassan_reserve_self_recovery(org,'DisabledFixture','disabled@example.invalid'))
    OR EXISTS (SELECT FROM public.rassan_reserve_self_recovery(org,'UnverifiedFixture','unverified@example.invalid'))
    OR EXISTS (SELECT FROM public.rassan_reserve_self_recovery('10000000-0000-4000-8000-000000000099','Viewer','owner+fixture-viewer@example.invalid'))
    OR EXISTS (SELECT FROM public.rassan_reserve_admin_reset(org,admin_id))
  THEN RAISE EXCEPTION 'An alias, other organization, unavailable account or protected administrator matched'; END IF;

  IF NOT EXISTS (SELECT FROM public.rassan_reserve_self_recovery(org,' aDmIn ','Owner@example.invalid') WHERE auth_user_id=admin_id)
    OR NOT EXISTS (SELECT FROM public.rassan_reserve_self_recovery(org,'vIeWeR','owner+fixture-viewer@example.invalid') WHERE auth_user_id=viewer_id)
  THEN RAISE EXCEPTION 'Exact account recovery identity was lost'; END IF;

  FOR attempt IN 1..2 LOOP
    IF NOT EXISTS (SELECT FROM public.rassan_reserve_admin_reset(org,viewer_id)
       WHERE auth_user_id=viewer_id AND auth_email='owner+fixture-viewer@example.invalid')
    THEN RAISE EXCEPTION 'The designated Viewer reset did not match by ID'; END IF;
  END LOOP;
  IF EXISTS (SELECT FROM public.rassan_reserve_self_recovery(org,'Viewer','owner+fixture-viewer@example.invalid'))
    OR EXISTS (SELECT FROM public.rassan_reserve_admin_reset(org,viewer_id))
  THEN RAISE EXCEPTION 'Recovery and reset did not share the per-account limit'; END IF;
  IF NOT EXISTS (SELECT FROM public.rassan_reserve_self_recovery(org,'Admin','owner@example.invalid') WHERE auth_user_id=admin_id)
  THEN RAISE EXCEPTION 'Viewer attempts blocked recovery of the independent administrator'; END IF;
END;
$$;

RESET ROLE;
UPDATE portal_auth.recovery_attempts SET expires_at=statement_timestamp()-interval '1 second';
SET LOCAL ROLE service_role;
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM public.rassan_reserve_admin_reset('10000000-0000-4000-8000-000000000000','20000000-0000-4000-8000-000000000002'))
  THEN RAISE EXCEPTION 'Recovery limit never expires'; END IF;
END;
$$;

ROLLBACK;
