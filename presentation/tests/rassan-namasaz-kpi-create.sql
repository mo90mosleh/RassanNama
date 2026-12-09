BEGIN;

INSERT INTO auth.users(id,email,email_confirmed_at) VALUES
  ('20000000-0000-4000-8000-000000000002','fixture-viewer@example.invalid',now());
INSERT INTO auth.sessions(id,user_id) VALUES
  ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002');
INSERT INTO public.portal_memberships(organization_id,user_id,role,active) VALUES
  ('10000000-0000-4000-8000-000000000000','20000000-0000-4000-8000-000000000002','VIEWER',true);
INSERT INTO public.org_units(id,organization_id,name)
VALUES ('50000000-0000-4000-8000-000000000009','10000000-0000-4000-8000-000000000000','Synthetic wizard unit');

SET LOCAL ROLE authenticated;
DO $$
DECLARE
  org constant uuid:='10000000-0000-4000-8000-000000000000';
  kpi constant uuid:='80000000-0000-4000-8000-000000000009';
  unit constant uuid:='50000000-0000-4000-8000-000000000009';
  profile constant jsonb:='{"code":"SYN-NAMASAZ","name":"Synthetic KPI","description":"Synthetic definition","formula_text":"Count","unit":"items","frequency":"Year","readiness_status":"DEFINED"}';
BEGIN
  PERFORM set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000002","session_id":"30000000-0000-4000-8000-000000000002"}',true);
  BEGIN
    PERFORM public.rassan_create_namasaz_kpi(org,kpi,profile,unit,NULL);
    RAISE EXCEPTION 'Viewer inserted a KPI';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  PERFORM set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}',true);
  BEGIN
    PERFORM public.rassan_create_namasaz_kpi(org,kpi,profile,'50000000-0000-4000-8000-000000000099',NULL);
    RAISE EXCEPTION 'Invalid owner was accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL; END;
  IF EXISTS(SELECT FROM public.kpis WHERE id=kpi) THEN RAISE EXCEPTION 'An unowned KPI was committed'; END IF;

  IF public.rassan_create_namasaz_kpi(org,kpi,profile,unit,NULL) IS DISTINCT FROM kpi
    OR public.rassan_create_namasaz_kpi(org,kpi,profile,unit,NULL) IS DISTINCT FROM kpi
  THEN RAISE EXCEPTION 'KPI creation could not be retried'; END IF;

  BEGIN
    PERFORM public.rassan_create_namasaz_kpi(org,kpi,profile||'{"name":"Replacement"}',unit,NULL);
    RAISE EXCEPTION 'A divergent replay was accepted';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  IF (SELECT name FROM public.kpis WHERE id=kpi) IS DISTINCT FROM 'Synthetic KPI'
    OR (SELECT count(*) FROM public.kpi_org_links WHERE kpi_id=kpi AND org_unit_id=unit)<>1
  THEN RAISE EXCEPTION 'KPI identity, profile or scope changed during replay'; END IF;
END;
$$;

ROLLBACK;
