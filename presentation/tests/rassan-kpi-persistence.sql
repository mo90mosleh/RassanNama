BEGIN;

INSERT INTO public.users(id, organization_id, username, display_name, password_hash, role) VALUES
  ('90000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000000','synthetic-user','Synthetic legacy author','unusable-fixture','ADMIN');
INSERT INTO public.kpis (id,organization_id,code,name)
VALUES ('80000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000000','SYN-K1','Synthetic KPI');
INSERT INTO public.kpi_measurements (id,organization_id,kpi_id,period_start,period_end,actual_value,note,recorded_by)
VALUES ('81000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000000',
 '80000000-0000-4000-8000-000000000001','2025-01-12','2025-01-12',2.75,'Original note','90000000-0000-4000-8000-000000000001');

INSERT INTO auth.users (id,email,email_confirmed_at) VALUES ('20000000-0000-4000-8000-000000000002','fixture-viewer@example.invalid',now());
INSERT INTO auth.sessions (id,user_id) VALUES ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002');
INSERT INTO public.portal_memberships (organization_id,user_id,role) VALUES
  ('10000000-0000-4000-8000-000000000000','20000000-0000-4000-8000-000000000002','VIEWER');

SET LOCAL ROLE authenticated;
DO $$
DECLARE
  org constant uuid := '10000000-0000-4000-8000-000000000000';
  kpi constant uuid := '80000000-0000-4000-8000-000000000001';
  request constant uuid := '82000000-0000-4000-8000-000000000001';
  affected integer;
BEGIN
  PERFORM set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}', true);
  PERFORM public.rassan_register_kpi_value(org,kpi,'2025-01-12',3.25,'Revised',request);
  PERFORM public.rassan_register_kpi_value(org,kpi,'2025-01-12',3.25,'Revised',request);
  IF (SELECT count(*) FROM public.rassan_kpi_series(org)) <> 2
    OR NOT EXISTS (SELECT FROM public.rassan_kpi_series(org) WHERE actual_value=2.75 AND note='Original note')
    OR NOT EXISTS (SELECT FROM public.kpi_measurements WHERE id='81000000-0000-4000-8000-000000000001' AND actual_value=3.25
      AND recorded_by='90000000-0000-4000-8000-000000000001')
  THEN RAISE EXCEPTION 'Legacy measurement, authorship, or idempotent revision not preserved'; END IF;

  BEGIN
    PERFORM public.rassan_register_kpi_value(org,kpi,'2025-01-12',4,'Conflict',request);
    RAISE EXCEPTION 'A conflicting retry rewrote a revision';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;
  INSERT INTO public.kpi_dashboard_cards(organization_id,id,kpi_id,kind) VALUES (org,'legacy-card-id',kpi,'line');

  PERFORM set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000002","session_id":"30000000-0000-4000-8000-000000000002"}', true);
  IF (SELECT count(*) FROM public.rassan_kpi_series(org)) <> 2 OR NOT EXISTS (SELECT FROM public.kpi_dashboard_cards) THEN
    RAISE EXCEPTION 'Viewer lacks KPI history or card access';
  END IF;
  BEGIN
    PERFORM public.rassan_register_kpi_value(org,kpi,'2025-01-12',12,'Denied',gen_random_uuid());
    RAISE EXCEPTION 'Viewer registered KPI data';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  DELETE FROM public.kpi_dashboard_cards;
  GET DIAGNOSTICS affected=ROW_COUNT;
  IF affected<>0 THEN RAISE EXCEPTION 'Viewer removed configuration'; END IF;
END;
$$;
ROLLBACK;
