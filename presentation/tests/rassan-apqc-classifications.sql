BEGIN;
INSERT INTO public.process_nodes (id,organization_id,kind,code,name) VALUES
  ('70000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000000','PROCESS','SYN-P','Synthetic process'),
  ('70000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000000','GROUP',NULL,'Synthetic group');
INSERT INTO auth.users(id,email,email_confirmed_at) VALUES ('20000000-0000-4000-8000-000000000002','viewer-fixture@example.invalid',now());
INSERT INTO auth.sessions(id,user_id) VALUES ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002');
INSERT INTO public.portal_memberships(organization_id,user_id,role) VALUES
  ('10000000-0000-4000-8000-000000000000','20000000-0000-4000-8000-000000000002','VIEWER');

SET LOCAL ROLE authenticated;
DO $$
DECLARE
  org constant uuid := '10000000-0000-4000-8000-000000000000';
  process constant uuid := '70000000-0000-4000-8000-000000000001';
  affected integer;
BEGIN
  PERFORM set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}',true);
  INSERT INTO public.process_apqc_classifications VALUES(org,process,'3.1.1');
  INSERT INTO public.raci_rows(organization_id,process_id,activity_label,role_label_or_position_id,raci_type,note)
  VALUES(org,process,'Synthetic activity','Preserved historical role','C','Synthetic note');
  INSERT INTO public.authority_rows(organization_id,process_id,decision_subject,authority_type)
  VALUES(org,process,'Synthetic decision','Synthetic authority');
  BEGIN
    INSERT INTO public.process_apqc_classifications VALUES(org,'70000000-0000-4000-8000-000000000002','3.1.2');
    RAISE EXCEPTION 'An architecture group received an APQC classification';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000002","session_id":"30000000-0000-4000-8000-000000000002"}',true);
  IF (SELECT apqc_code FROM public.process_apqc_classifications) IS DISTINCT FROM '3.1.1'
     OR (SELECT note FROM public.raci_rows) IS DISTINCT FROM 'Synthetic note'
     OR (SELECT authority_type FROM public.authority_rows) IS DISTINCT FROM 'Synthetic authority'
  THEN RAISE EXCEPTION 'Viewer did not receive authoritative governance fields'; END IF;
  DELETE FROM public.process_apqc_classifications;
  GET DIAGNOSTICS affected=ROW_COUNT;
  IF affected<>0 THEN RAISE EXCEPTION 'Viewer removed an APQC classification'; END IF;
  UPDATE public.raci_rows SET note='Unauthorized';
  GET DIAGNOSTICS affected=ROW_COUNT;
  IF affected<>0 THEN RAISE EXCEPTION 'Viewer changed a governance record'; END IF;
END;
$$;
ROLLBACK;
