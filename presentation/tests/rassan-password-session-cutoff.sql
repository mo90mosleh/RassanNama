BEGIN;
INSERT INTO auth.users (id,email,email_confirmed_at) VALUES
  ('20000000-0000-4000-8000-000000000002','fixture-viewer@example.invalid',now());
INSERT INTO auth.sessions (id,user_id) VALUES
  ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002');
INSERT INTO public.portal_memberships (organization_id,user_id,role) VALUES
  ('10000000-0000-4000-8000-000000000000','20000000-0000-4000-8000-000000000002','VIEWER');

UPDATE auth.users SET encrypted_password='synthetic-hash-change' WHERE id='20000000-0000-4000-8000-000000000002';
INSERT INTO auth.sessions (id,user_id) VALUES
  ('30000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000002');

SET LOCAL ROLE authenticated;
DO $$
DECLARE org constant uuid := '10000000-0000-4000-8000-000000000000';
BEGIN
  PERFORM set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000002","session_id":"30000000-0000-4000-8000-000000000002"}',true);
  IF portal_auth.member_role(org) IS NOT NULL THEN RAISE EXCEPTION 'Previous Viewer session survived a password change'; END IF;
  PERFORM set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000002","session_id":"30000000-0000-4000-8000-000000000003"}',true);
  IF portal_auth.member_role(org) IS DISTINCT FROM 'VIEWER' THEN RAISE EXCEPTION 'Fresh Viewer session was not authorized'; END IF;
  PERFORM set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}',true);
  IF NOT portal_auth.is_admin(org) THEN RAISE EXCEPTION 'Viewer password change invalidated Admin'; END IF;
END;
$$;
ROLLBACK;
