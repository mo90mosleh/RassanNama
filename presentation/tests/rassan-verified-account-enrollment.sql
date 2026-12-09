BEGIN;
INSERT INTO auth.users (id,email,email_confirmed_at) VALUES
  ('20000000-0000-4000-8000-000000000002','verified-viewer@example.invalid',now()),
  ('20000000-0000-4000-8000-000000000003','unconfirmed-employee@example.invalid',NULL);
INSERT INTO auth.sessions (id,user_id) VALUES
  ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002');
INSERT INTO public.persons (id,organization_id,display_name) VALUES
  ('40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000000','Synthetic employee');

SET LOCAL ROLE authenticated;
DO $$
DECLARE
  org constant uuid := '10000000-0000-4000-8000-000000000000';
  admin_id constant uuid := '20000000-0000-4000-8000-000000000001';
  viewer_id constant uuid := '20000000-0000-4000-8000-000000000002';
  employee_id constant uuid := '20000000-0000-4000-8000-000000000003';
  person_id constant uuid := '40000000-0000-4000-8000-000000000001';
BEGIN
  PERFORM set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}',true);
  PERFORM public.rassan_claim_admin_username(org);
  IF NOT EXISTS (
    SELECT FROM public.rassan_account_directory(org) AS entry
    WHERE entry.user_id=admin_id AND entry.username='Admin' AND entry.active
  ) THEN RAISE EXCEPTION 'Existing administrator identity or access changed'; END IF;
  PERFORM public.rassan_enroll_verified_identity(org,viewer_id,'VIEWER','vIeWeR',NULL);
  PERFORM public.rassan_enroll_verified_identity(org,viewer_id,'VIEWER','Viewer',NULL);
  IF NOT EXISTS (
    SELECT FROM public.rassan_account_directory(org) AS entry
    WHERE entry.user_id=viewer_id AND entry.role='VIEWER' AND NOT entry.active
  ) THEN RAISE EXCEPTION 'Viewer enrollment was not separate and inactive'; END IF;
  BEGIN
    PERFORM public.rassan_enroll_verified_identity(org,employee_id,'EMPLOYEE','employee',person_id);
    RAISE EXCEPTION 'Unverified identity was enrolled';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN
    PERFORM public.rassan_enroll_verified_identity(org,viewer_id,'EMPLOYEE','employee',person_id);
    RAISE EXCEPTION 'An existing Viewer was overwritten';
  EXCEPTION WHEN unique_violation THEN NULL; END;

  PERFORM set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000002","session_id":"30000000-0000-4000-8000-000000000002"}',true);
  IF portal_auth.member_role(org) IS NOT NULL THEN RAISE EXCEPTION 'Enrollment automatically granted access'; END IF;
  BEGIN
    PERFORM public.rassan_claim_admin_username(org);
    RAISE EXCEPTION 'Viewer could claim the administrator username';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END;
$$;
ROLLBACK;
