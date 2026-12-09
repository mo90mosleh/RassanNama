BEGIN;
INSERT INTO auth.users (id,email,email_confirmed_at) VALUES
  ('20000000-0000-4000-8000-000000000002','viewer-fixture@example.invalid',now()),
  ('20000000-0000-4000-8000-000000000003','employee-fixture@example.invalid',now());
INSERT INTO auth.sessions (id,user_id) VALUES
  ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002'),
  ('30000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000003');
INSERT INTO public.persons (id,organization_id,display_name)
VALUES ('40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000000','Synthetic employee');
INSERT INTO public.portal_memberships (organization_id,user_id,role,person_id) VALUES
  ('10000000-0000-4000-8000-000000000000','20000000-0000-4000-8000-000000000002','VIEWER',NULL),
  ('10000000-0000-4000-8000-000000000000','20000000-0000-4000-8000-000000000003','EMPLOYEE','40000000-0000-4000-8000-000000000001');
INSERT INTO public.org_units (id,organization_id,name)
VALUES ('50000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000000','Synthetic unit');
INSERT INTO public.positions (id,organization_id,org_unit_id,title)
VALUES ('60000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000000','50000000-0000-4000-8000-000000000001','Synthetic position');
INSERT INTO public.assignments (organization_id,position_id,person_id)
VALUES ('10000000-0000-4000-8000-000000000000','60000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001');
INSERT INTO public.process_nodes (id,organization_id,kind,code,name)
VALUES ('70000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000000','PROCESS','SYN-P','Synthetic process');

SET LOCAL ROLE authenticated;
DO $$
DECLARE
  org constant uuid := '10000000-0000-4000-8000-000000000000';
  position_id constant uuid := '60000000-0000-4000-8000-000000000001';
  process_id constant uuid := '70000000-0000-4000-8000-000000000001';
  viewer_id constant uuid := '20000000-0000-4000-8000-000000000002';
  employee_id constant uuid := '20000000-0000-4000-8000-000000000003';
  admin_claims constant text := '{"sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}';
  viewer_claims constant text := '{"sub":"20000000-0000-4000-8000-000000000002","session_id":"30000000-0000-4000-8000-000000000002"}';
  employee_claims constant text := '{"sub":"20000000-0000-4000-8000-000000000003","session_id":"30000000-0000-4000-8000-000000000003"}';
  before jsonb;
  after jsonb;
BEGIN
  PERFORM set_config('request.jwt.claims',viewer_claims,true);
  IF public.rassan_position_scope(org,position_id) IS NOT NULL THEN RAISE EXCEPTION 'Viewer read private grant configuration'; END IF;
  BEGIN
    PERFORM public.rassan_save_position_scope(org,position_id,'{}',ARRAY[]::text[],ARRAY[]::uuid[]);
    RAISE EXCEPTION 'Viewer edited scope';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  PERFORM set_config('request.jwt.claims',admin_claims,true);
  before := public.rassan_position_scope(org,position_id);
  after := public.rassan_save_position_scope(org,position_id,before,ARRAY['view_power_bi'],ARRAY[process_id]);
  IF after->'permissions' IS DISTINCT FROM '["view_power_bi"]'::jsonb THEN RAISE EXCEPTION 'Position permission lost'; END IF;
  BEGIN
    PERFORM public.rassan_save_position_scope(org,position_id,before,ARRAY[]::text[],ARRAY[]::uuid[]);
    RAISE EXCEPTION 'Stale permissions overwrote the approved scope';
  EXCEPTION WHEN serialization_failure THEN NULL; END;
  BEGIN
    PERFORM public.rassan_save_position_scope(org,position_id,after,ARRAY['invalid'],ARRAY[]::uuid[]);
    RAISE EXCEPTION 'Unknown scope accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  IF public.rassan_position_scope(org,position_id) IS DISTINCT FROM after THEN RAISE EXCEPTION 'Invalid update partially changed scope'; END IF;

  PERFORM set_config('request.jwt.claims',employee_claims,true);
  IF NOT (public.rassan_access_context(org)->>'powerBi')::boolean OR NOT EXISTS (SELECT FROM public.process_nodes WHERE id=process_id)
  THEN RAISE EXCEPTION 'Grant did not reach employee through their position'; END IF;

  PERFORM set_config('request.jwt.claims',admin_claims,true);
  BEGIN
    PERFORM public.rassan_change_personal_admin(org,viewer_id,true);
    RAISE EXCEPTION 'Dedicated Viewer could be promoted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM public.rassan_change_personal_admin(org,employee_id,true);
  IF NOT EXISTS (SELECT FROM public.rassan_account_directory(org) WHERE user_id=employee_id AND role='ADMIN' AND person_id IS NOT NULL)
  THEN RAISE EXCEPTION 'Approved personal promotion lost the person reference'; END IF;

  PERFORM set_config('request.jwt.claims',employee_claims,true);
  IF portal_auth.member_role(org) IS NOT NULL THEN RAISE EXCEPTION 'Personal promotion reused an old session'; END IF;
END;
$$;
ROLLBACK;
