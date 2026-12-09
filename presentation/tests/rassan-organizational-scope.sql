BEGIN;

INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
  ('20000000-0000-4000-8000-000000000002', 'viewer@example.invalid', now()),
  ('20000000-0000-4000-8000-000000000003', 'employee@example.invalid', now());
INSERT INTO auth.sessions (id, user_id) VALUES
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002'),
  ('30000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000003');
INSERT INTO public.persons(id, organization_id, display_name, extension) VALUES
  ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000000', 'Fixture person', '123');
INSERT INTO public.portal_memberships (organization_id, user_id, role, username, person_id) VALUES
  ('10000000-0000-4000-8000-000000000000', '20000000-0000-4000-8000-000000000002', 'VIEWER', 'Viewer', NULL),
  ('10000000-0000-4000-8000-000000000000', '20000000-0000-4000-8000-000000000003', 'EMPLOYEE', 'Employee', '40000000-0000-4000-8000-000000000001');

INSERT INTO public.org_units(id, organization_id, name)
  VALUES ('50000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000000', 'Synthetic unit');
INSERT INTO public.positions(id, organization_id, org_unit_id, title)
  SELECT ('60000000-0000-4000-8000-00000000000' || n)::uuid, '10000000-0000-4000-8000-000000000000',
    '50000000-0000-4000-8000-000000000001', 'Synthetic position ' || n
  FROM generate_series(1, 3) AS n;
INSERT INTO public.assignments(organization_id, person_id, position_id)
  SELECT '10000000-0000-4000-8000-000000000000', '40000000-0000-4000-8000-000000000001', id
  FROM public.positions WHERE title IN ('Synthetic position 1', 'Synthetic position 2');

INSERT INTO public.process_nodes (id, organization_id, kind, name)
  VALUES ('70000000-0000-4000-8000-000000000000', '10000000-0000-4000-8000-000000000000', 'GROUP', 'Synthetic root');
INSERT INTO public.process_nodes (id, organization_id, parent_id, kind, code, name)
  SELECT ('70000000-0000-4000-8000-00000000000' || n)::uuid, '10000000-0000-4000-8000-000000000000',
    '70000000-0000-4000-8000-000000000000', 'PROCESS', 'PX' || n, 'Synthetic process ' || n
  FROM generate_series(1, 3) AS n;
INSERT INTO public.raci_rows (organization_id, process_id, activity_label, role_label_or_position_id, raci_type)
  VALUES ('10000000-0000-4000-8000-000000000000', '70000000-0000-4000-8000-000000000001', 'Fixture', '60000000-0000-4000-8000-000000000001', 'R');
INSERT INTO public.authority_rows (organization_id, process_id, decision_subject, role_label_or_position_id)
  VALUES ('10000000-0000-4000-8000-000000000000', '70000000-0000-4000-8000-000000000002', 'Fixture', '60000000-0000-4000-8000-000000000002');
INSERT INTO public.process_profiles (organization_id, process_id) SELECT organization_id, id FROM public.process_nodes WHERE kind = 'PROCESS';
INSERT INTO public.process_relations (organization_id, source_process_id, target_process_id, relation_type) VALUES
  ('10000000-0000-4000-8000-000000000000', '70000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000002', 'RELATED'),
  ('10000000-0000-4000-8000-000000000000', '70000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000003', 'RELATED');

INSERT INTO public.kpis(id, organization_id, code, name)
  SELECT ('80000000-0000-4000-8000-00000000000' || n)::uuid, '10000000-0000-4000-8000-000000000000',
    'KX' || n, 'Synthetic KPI ' || n
  FROM generate_series(1, 3) AS n;
INSERT INTO public.kpi_org_links (organization_id, kpi_id, position_id)
  SELECT '10000000-0000-4000-8000-000000000000',
    ('80000000-0000-4000-8000-00000000000' || n)::uuid, ('60000000-0000-4000-8000-00000000000' || n)::uuid
  FROM generate_series(1, 3) AS n;

SET LOCAL ROLE anon;
DO $$
BEGIN
  IF has_table_privilege('public.process_nodes', 'SELECT')
    OR has_column_privilege('public.organizations', 'deployment_key', 'SELECT')
    OR has_column_privilege('public.organizations', 'name', 'UPDATE')
  THEN RAISE EXCEPTION 'Legacy anonymous grants survived the cutover'; END IF;
END;
$$;
SET LOCAL ROLE authenticated;

DO $$
DECLARE affected integer;
BEGIN
  PERFORM set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000002","session_id":"30000000-0000-4000-8000-000000000002"}', true);
  IF (SELECT count(*) FROM public.process_nodes) <> 4 OR (SELECT count(*) FROM public.kpis) <> 3
    OR (SELECT count(*) FROM public.persons WHERE extension = '123') <> 1
  THEN RAISE EXCEPTION 'Dedicated viewer lacks organization-wide scoped reads'; END IF;
  UPDATE public.kpis SET name = 'Unauthorized';
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected <> 0 THEN RAISE EXCEPTION 'Viewer modified a KPI'; END IF;
  DELETE FROM public.process_nodes;
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected <> 0 THEN RAISE EXCEPTION 'Viewer deleted an organizational record'; END IF;
  IF has_column_privilege('public.organizations', 'deployment_key', 'SELECT') THEN
    RAISE EXCEPTION 'Browser roles can read the deployment secret';
  END IF;

  PERFORM set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000003","session_id":"30000000-0000-4000-8000-000000000003"}', true);
  IF (SELECT count(*) FROM public.process_nodes) <> 3
    OR (SELECT count(*) FROM public.process_profiles) <> 2
    OR (SELECT count(*) FROM public.process_relations) <> 1
    OR (SELECT count(*) FROM public.kpis) <> 2
    OR (SELECT count(*) FROM public.positions) <> 3
  THEN RAISE EXCEPTION 'Employee access did not combine position scopes or leaked unrelated rows'; END IF;

  PERFORM set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}', true);
  UPDATE public.kpis SET name = 'Authorized';
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected <> 3 THEN RAISE EXCEPTION 'Administrator cannot edit KPIs'; END IF;
  INSERT INTO public.position_visibility_permissions VALUES
    ('10000000-0000-4000-8000-000000000000', '60000000-0000-4000-8000-000000000002', 'view_all_kpis');

  PERFORM set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000003","session_id":"30000000-0000-4000-8000-000000000003"}', true);
  IF (SELECT count(*) FROM public.kpis) <> 3 OR (SELECT count(*) FROM public.process_profiles) <> 2
  THEN RAISE EXCEPTION 'KPI visibility grant was not isolated from process access'; END IF;

  PERFORM set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000003","session_id":"00000000-0000-4000-8000-000000000003"}', true);
  IF EXISTS (SELECT FROM public.persons) OR EXISTS (SELECT FROM public.process_nodes) THEN
    RAISE EXCEPTION 'A missing session can still read organizational data';
  END IF;
END;
$$;

ROLLBACK;
