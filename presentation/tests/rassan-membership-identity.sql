BEGIN;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  ('20000000-0000-4000-8000-000000000002', 'owner+viewer@example.invalid', now()),
  ('20000000-0000-4000-8000-000000000003', 'employee@example.invalid', now()),
  ('20000000-0000-4000-8000-000000000004', 'other@example.invalid', now()),
  ('20000000-0000-4000-8000-000000000005', 'unconfirmed@example.invalid', NULL);
UPDATE auth.users SET email = 'preserved@example.invalid' WHERE id = '20000000-0000-4000-8000-000000000001';
UPDATE auth.users SET email = 'owner@example.invalid' WHERE id = '20000000-0000-4000-8000-000000000004';

INSERT INTO auth.sessions (id, user_id) VALUES
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002'),
  ('30000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000003'),
  ('30000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000004'),
  ('30000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000005');
INSERT INTO public.persons(id, organization_id, display_name) VALUES
  ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000000', 'Fixture person');

UPDATE public.portal_memberships SET username = 'Admin' WHERE role = 'ADMIN';
INSERT INTO public.portal_memberships (organization_id, user_id, role, username, person_id) VALUES
  ('10000000-0000-4000-8000-000000000000', '20000000-0000-4000-8000-000000000002', 'VIEWER', 'Viewer', NULL),
  ('10000000-0000-4000-8000-000000000000', '20000000-0000-4000-8000-000000000003', 'EMPLOYEE', 'Employee', '40000000-0000-4000-8000-000000000001'),
  ('10000000-0000-4000-8000-000000000000', '20000000-0000-4000-8000-000000000005', 'VIEWER', 'Pending', NULL);

DO $$
BEGIN
  IF (SELECT count(*) FROM public.portal_memberships WHERE role = 'ADMIN') <> 1
    OR EXISTS (SELECT FROM public.portal_memberships WHERE user_id = '20000000-0000-4000-8000-000000000004')
  THEN RAISE EXCEPTION 'Email change altered administrator enrollment'; END IF;
  BEGIN
    UPDATE public.portal_memberships SET username = 'ADMIN' WHERE role = 'VIEWER';
    RAISE EXCEPTION 'Case-insensitive duplication accepted';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;
  BEGIN
    UPDATE public.portal_memberships SET person_id = NULL WHERE role = 'EMPLOYEE';
    RAISE EXCEPTION 'Unlinked employee accepted';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END;
$$;

SET LOCAL ROLE service_role;
DO $$
BEGIN
  IF (SELECT auth_user_id FROM public.rassan_login_identity('  vIEwer  '))
        IS DISTINCT FROM '20000000-0000-4000-8000-000000000002'::uuid
    OR (SELECT auth_user_id FROM public.rassan_login_identity('admin'))
        IS DISTINCT FROM '20000000-0000-4000-8000-000000000001'::uuid
    OR EXISTS (SELECT FROM public.rassan_login_identity('Pending'))
  THEN RAISE EXCEPTION 'Service-only login identity resolution failed'; END IF;
END;
$$;

SET LOCAL ROLE authenticated;
DO $$
DECLARE
  org constant uuid := '10000000-0000-4000-8000-000000000000';
BEGIN
  IF has_function_privilege('authenticated', 'public.rassan_login_identity(text)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.rassan_login_identity(text)', 'EXECUTE')
  THEN RAISE EXCEPTION 'Username mapping exposed to browser roles'; END IF;

  PERFORM set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}', true);
  IF NOT portal_auth.is_admin(org) OR (SELECT count(*) FROM public.portal_memberships) <> 1 THEN
    RAISE EXCEPTION 'Existing administrator lost access or sees other accounts directly';
  END IF;

  PERFORM set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000002","session_id":"30000000-0000-4000-8000-000000000002","user_metadata":{"role":"ADMIN"}}', true);
  IF portal_auth.member_role(org) IS DISTINCT FROM 'VIEWER' OR portal_auth.is_admin(org) THEN
    RAISE EXCEPTION 'Viewer inheritance or trusted role test failed';
  END IF;
  BEGIN
    UPDATE public.portal_memberships SET role = 'ADMIN';
    RAISE EXCEPTION 'Viewer can edit memberships';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  PERFORM set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000005","session_id":"30000000-0000-4000-8000-000000000005"}', true);
  IF portal_auth.member_role(org) IS NOT NULL THEN RAISE EXCEPTION 'Unconfirmed identity accepted'; END IF;

  PERFORM set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000002"}', true);
  IF portal_auth.is_admin(org) THEN RAISE EXCEPTION 'Mismatched session accepted'; END IF;

  PERFORM set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001","is_anonymous":true}', true);
  IF portal_auth.is_admin(org) THEN RAISE EXCEPTION 'Anonymous Auth identity accepted'; END IF;

  PERFORM set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000002","session_id":"30000000-0000-4000-8000-000000000002"}', true);
END;
$$;

RESET ROLE;
UPDATE public.portal_memberships SET active = false WHERE role = 'VIEWER';
SET LOCAL ROLE authenticated;
DO $$ BEGIN
  IF EXISTS (SELECT FROM public.portal_memberships) THEN RAISE EXCEPTION 'Inactive membership retained access'; END IF;
END; $$;

RESET ROLE;
UPDATE auth.sessions SET not_after = now() - interval '1 second' WHERE user_id = '20000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}', true);
DO $$ BEGIN
  IF EXISTS (SELECT FROM public.portal_memberships) THEN RAISE EXCEPTION 'Expired session retained access'; END IF;
END; $$;

ROLLBACK;
