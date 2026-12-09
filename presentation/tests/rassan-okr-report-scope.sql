BEGIN;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  ('20000000-0000-4000-8000-000000000002', 'viewer@example.invalid', now()),
  ('20000000-0000-4000-8000-000000000003', 'employee@example.invalid', now());
INSERT INTO auth.sessions (id, user_id) VALUES
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002'),
  ('30000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000003');
INSERT INTO public.persons(id, organization_id, display_name) VALUES
  ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000000', 'Fixture person');
INSERT INTO public.portal_memberships (organization_id, user_id, role, username, person_id) VALUES
  ('10000000-0000-4000-8000-000000000000', '20000000-0000-4000-8000-000000000002', 'VIEWER', 'Viewer', NULL),
  ('10000000-0000-4000-8000-000000000000', '20000000-0000-4000-8000-000000000003', 'EMPLOYEE', 'Employee', '40000000-0000-4000-8000-000000000001');
INSERT INTO public.org_units(id, organization_id, name) VALUES
  ('50000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000000', 'Synthetic assigned unit'),
  ('50000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000000', 'Synthetic unrelated unit');
INSERT INTO public.positions(id, organization_id, org_unit_id, title) VALUES
  ('60000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000000', '50000000-0000-4000-8000-000000000001', 'Synthetic position');
INSERT INTO public.assignments(organization_id, person_id, position_id) VALUES
  ('10000000-0000-4000-8000-000000000000', '40000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001');

INSERT INTO public.okr_cycles VALUES
  ('10000000-0000-4000-8000-000000000000', 'active-legacy-id', 'Synthetic active cycle', 'ACTIVE', current_date-1, current_date+1),
  ('10000000-0000-4000-8000-000000000000', 'closed-legacy-id', 'Synthetic closed cycle', 'CLOSED', current_date-20, current_date-5);
INSERT INTO public.okr_objectives (organization_id,id,code,title,cycle_id,level,owner_unit_id,confidence) VALUES
  ('10000000-0000-4000-8000-000000000000', 'obj-1', '1', 'Current department', 'active-legacy-id', 'DEPARTMENT', '50000000-0000-4000-8000-000000000001', 'ON_TRACK'),
  ('10000000-0000-4000-8000-000000000000', 'obj-2', '2', 'Another department', 'active-legacy-id', 'DEPARTMENT', '50000000-0000-4000-8000-000000000002', 'ON_TRACK'),
  ('10000000-0000-4000-8000-000000000000', 'obj-3', '3', 'Company', 'active-legacy-id', 'COMPANY', NULL, 'AT_RISK'),
  ('10000000-0000-4000-8000-000000000000', 'obj-4', '4', 'Older department', 'closed-legacy-id', 'DEPARTMENT', '50000000-0000-4000-8000-000000000001', 'AT_RISK');
INSERT INTO public.okr_key_results (organization_id,id,objective_id,title,baseline,target,current,weight)
  SELECT organization_id, 'kr-'||id, id, 'Synthetic result', 0, 10, 1.2, 10 FROM public.okr_objectives;
INSERT INTO public.okr_checkins(organization_id,id,objective_id,key_result_id,previous,value,confidence,created_at)
  SELECT organization_id, 'check-'||id, objective_id, id, 0, current, 'ON_TRACK', now() FROM public.okr_key_results;
INSERT INTO public.power_bi_reports (organization_id,id,name,embed) VALUES
  ('10000000-0000-4000-8000-000000000000','report-1','Synthetic report','https://app.powerbi.com/reportEmbed?reportId=fixture');

DO $$
BEGIN
  BEGIN
    INSERT INTO public.power_bi_reports (organization_id,id,name,embed) VALUES
     ('10000000-0000-4000-8000-000000000000','report-2','Fixture','https://app.powerbi.com/view?r=synthetic-public');
    RAISE EXCEPTION 'Public embed accepted';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END;
$$;

SET LOCAL ROLE anon;
DO $$
BEGIN
  IF has_table_privilege('public.okr_objectives','SELECT') OR has_table_privilege('public.power_bi_reports','SELECT') THEN
    RAISE EXCEPTION 'Anonymous access to new records';
  END IF;
END;
$$;
SET LOCAL ROLE authenticated;
DO $$
DECLARE affected integer;
BEGIN
  PERFORM set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000003","session_id":"30000000-0000-4000-8000-000000000003"}', true);
  IF (SELECT array_agg(id) FROM public.okr_objectives) IS DISTINCT FROM ARRAY['obj-1']
    OR (SELECT count(*) FROM public.okr_key_results) <> 1
    OR (SELECT count(*) FROM public.okr_checkins) <> 1
    OR EXISTS (SELECT FROM public.power_bi_reports)
  THEN RAISE EXCEPTION 'Personal current objectives or Power BI access incorrectly scoped'; END IF;

  PERFORM set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000002","session_id":"30000000-0000-4000-8000-000000000002"}', true);
  IF (SELECT count(*) FROM public.okr_objectives) <> 4 OR (SELECT count(*) FROM public.power_bi_reports) <> 1 THEN
    RAISE EXCEPTION 'Viewer lacks organization-wide OKR or reports';
  END IF;
  UPDATE public.okr_key_results SET current=5;
  GET DIAGNOSTICS affected=ROW_COUNT;
  IF affected<>0 THEN RAISE EXCEPTION 'Viewer edited results'; END IF;

  PERFORM set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}', true);
  INSERT INTO public.position_visibility_permissions VALUES
    ('10000000-0000-4000-8000-000000000000','60000000-0000-4000-8000-000000000001','view_org_current_objectives'),
    ('10000000-0000-4000-8000-000000000000','60000000-0000-4000-8000-000000000001','view_power_bi');
  UPDATE public.okr_key_results SET current=5;
  GET DIAGNOSTICS affected=ROW_COUNT;
  IF affected<>4 THEN RAISE EXCEPTION 'Admin could not update results'; END IF;

  PERFORM set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000003","session_id":"30000000-0000-4000-8000-000000000003"}', true);
  IF (SELECT count(*) FROM public.okr_objectives) <> 3 OR (SELECT count(*) FROM public.power_bi_reports) <> 1 THEN
    RAISE EXCEPTION 'Explicit current visibility and Power BI grants failed';
  END IF;

  PERFORM set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}', true);
  INSERT INTO public.position_visibility_permissions VALUES
    ('10000000-0000-4000-8000-000000000000','60000000-0000-4000-8000-000000000001','view_full_okr');
  PERFORM set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000003","session_id":"30000000-0000-4000-8000-000000000003"}', true);
  IF (SELECT count(*) FROM public.okr_objectives) <> 4 THEN RAISE EXCEPTION 'Full OKR grant failed'; END IF;
END;
$$;
ROLLBACK;
