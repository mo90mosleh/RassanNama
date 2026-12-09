BEGIN;

INSERT INTO auth.users (id, email, email_confirmed_at)
VALUES ('20000000-0000-4000-8000-000000000002', 'fixture-viewer@example.invalid', now());
INSERT INTO auth.sessions (id, user_id)
VALUES ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002');
INSERT INTO public.portal_memberships (organization_id, user_id, role, username)
VALUES ('10000000-0000-4000-8000-000000000000', '20000000-0000-4000-8000-000000000002', 'VIEWER', 'Viewer');

SET LOCAL ROLE authenticated;
DO $$
DECLARE
  org constant uuid := '10000000-0000-4000-8000-000000000000';
  admin constant uuid := '20000000-0000-4000-8000-000000000001';
  viewer constant uuid := '20000000-0000-4000-8000-000000000002';
  admin_claims constant text := '{"sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}';
  viewer_claims constant text := '{"sub":"20000000-0000-4000-8000-000000000002","session_id":"30000000-0000-4000-8000-000000000002"}';
BEGIN
  PERFORM set_config('request.jwt.claims', viewer_claims, true);
  IF EXISTS (SELECT FROM public.rassan_account_directory(org)) THEN RAISE EXCEPTION 'Viewer can list accounts'; END IF;
  BEGIN
    PERFORM public.rassan_change_account_access(org, admin, 'deactivate');
    RAISE EXCEPTION 'Viewer can change account access';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  PERFORM set_config('request.jwt.claims', admin_claims, true);
  IF (SELECT count(*) FROM public.rassan_account_directory(org)) <> 2 THEN RAISE EXCEPTION 'Admin directory incorrect'; END IF;
  BEGIN
    PERFORM public.rassan_change_account_access(org, admin, 'deactivate');
    RAISE EXCEPTION 'Current administrator can lock out their own account';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  PERFORM public.rassan_change_account_access(org, viewer, 'deactivate');
  PERFORM set_config('request.jwt.claims', viewer_claims, true);
  IF portal_auth.member_role(org) IS NOT NULL THEN RAISE EXCEPTION 'Deactivated session remains authorized'; END IF;

  PERFORM set_config('request.jwt.claims', admin_claims, true);
  PERFORM public.rassan_change_account_access(org, viewer, 'activate');
  PERFORM public.rassan_change_account_access(org, viewer, 'activate');
  IF NOT (SELECT active FROM public.rassan_account_directory(org) WHERE user_id = viewer) THEN
    RAISE EXCEPTION 'Reactivation failed';
  END IF;
  PERFORM set_config('request.jwt.claims', viewer_claims, true);
  IF portal_auth.member_role(org) IS NOT NULL THEN RAISE EXCEPTION 'Reactivation restored an old session'; END IF;
END;
$$;

RESET ROLE;
INSERT INTO auth.sessions (id, user_id)
VALUES ('30000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000002');
SET LOCAL ROLE authenticated;
DO $$
DECLARE
  org constant uuid := '10000000-0000-4000-8000-000000000000';
  viewer_claims constant text := '{"sub":"20000000-0000-4000-8000-000000000002","session_id":"30000000-0000-4000-8000-000000000003"}';
BEGIN
  PERFORM set_config('request.jwt.claims', viewer_claims, true);
  IF portal_auth.member_role(org) IS DISTINCT FROM 'VIEWER' THEN RAISE EXCEPTION 'Fresh session after reactivation failed'; END IF;
  PERFORM set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}', true);
  PERFORM public.rassan_change_account_access(org, '20000000-0000-4000-8000-000000000002', 'revoke');
  PERFORM set_config('request.jwt.claims', viewer_claims, true);
  IF portal_auth.member_role(org) IS NOT NULL THEN RAISE EXCEPTION 'Explicitly revoked session remains authorized'; END IF;
END;
$$;
ROLLBACK;
