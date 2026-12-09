BEGIN;
INSERT INTO auth.users(id,email,email_confirmed_at) VALUES('20000000-0000-4000-8000-000000000002','fixture-viewer@example.invalid',now());
INSERT INTO auth.sessions(id,user_id) VALUES('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002');
INSERT INTO public.portal_memberships(organization_id,user_id,role,active) VALUES('10000000-0000-4000-8000-000000000000','20000000-0000-4000-8000-000000000002','VIEWER',true);
INSERT INTO public.org_units(id,organization_id,name) VALUES('50000000-0000-4000-8000-000000000009','10000000-0000-4000-8000-000000000000','Synthetic receipt unit');
INSERT INTO public.org_units(id,organization_id,name) VALUES('50000000-0000-4000-8000-000000000008','10000000-0000-4000-8000-000000000000','Second synthetic receipt unit');
INSERT INTO public.positions(id,organization_id,org_unit_id,title)VALUES('60000000-0000-4000-8000-000000000009','10000000-0000-4000-8000-000000000000','50000000-0000-4000-8000-000000000009','Second synthetic receipt role');
SET LOCAL ROLE authenticated;
DO $$
DECLARE org uuid:='10000000-0000-4000-8000-000000000000'; receipt jsonb; edited jsonb; links jsonb; owner_link uuid; other_link uuid; portfolio jsonb; item text:='80000000-0000-4000-8000-000000000009'; payload jsonb:=jsonb_build_object('id',item,'unit','50000000-0000-4000-8000-000000000009','profile','{"code":"SYN-UNDO","name":"Synthetic KPI","description":"Definition","formula_text":"Count","unit":"items","frequency":"Year","readiness_status":"DEFINED"}'::jsonb); BEGIN
 PERFORM set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000002","session_id":"30000000-0000-4000-8000-000000000002"}',true);
 BEGIN PERFORM public.rassan_namasaz_performance(org,'kpi_create',payload);RAISE EXCEPTION 'Viewer wrote';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.rassan_undo_namasaz_performance(org,'objective','anything','{}');RAISE EXCEPTION 'Viewer undid';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 PERFORM set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}',true);
 receipt:=public.rassan_namasaz_performance(org,'kpi_create',payload);
 IF receipt->'after'->'row'->>'id'<>item OR jsonb_array_length(receipt->'after'->'links')<>1 THEN RAISE EXCEPTION 'Atomic receipt incomplete';END IF;
 IF public.rassan_namasaz_performance(org,'kpi_create',payload)->'after' IS DISTINCT FROM receipt->'after' THEN RAISE EXCEPTION 'KPI replay changed receipt';END IF;
 INSERT INTO public.kpi_org_links(organization_id,kpi_id,position_id)VALUES(org,item::uuid,'60000000-0000-4000-8000-000000000009')RETURNING id INTO other_link;
 SELECT id INTO owner_link FROM public.kpi_org_links WHERE organization_id=org AND kpi_id=item::uuid AND org_unit_id IS NOT NULL;
 SELECT jsonb_agg(to_jsonb(l)ORDER BY id)INTO links FROM public.kpi_org_links l WHERE organization_id=org AND kpi_id=item::uuid;
 BEGIN
  PERFORM public.rassan_namasaz_performance(org,'kpi_edit',jsonb_build_object('id',item,'expected_at',receipt->'after'->'row'->>'updated_at','profile',(payload->'profile')||'{"name":"Must roll back"}','owner_link',owner_link,'unit','50000000-0000-4000-8000-000000000099','position',null,'expected_links',links));
  RAISE EXCEPTION 'Invalid ownership accepted';
 EXCEPTION WHEN foreign_key_violation THEN NULL;END;
 IF(SELECT name FROM public.kpis WHERE id=item::uuid)<>'Synthetic KPI' THEN RAISE EXCEPTION 'Invalid link did not roll back profile';END IF;
 edited:=public.rassan_namasaz_performance(org,'kpi_edit',jsonb_build_object('id',item,'expected_at',receipt->'after'->'row'->>'updated_at','profile',(payload->'profile')||'{"name":"Edited KPI"}','owner_link',owner_link,'unit','50000000-0000-4000-8000-000000000008','position',null,'expected_links',links));
 IF NOT EXISTS(SELECT FROM public.kpi_org_links WHERE id=owner_link AND org_unit_id='50000000-0000-4000-8000-000000000008')OR NOT EXISTS(SELECT FROM public.kpi_org_links WHERE id=other_link)THEN RAISE EXCEPTION 'Ownership identities were not preserved';END IF;

 BEGIN PERFORM public.rassan_undo_namasaz_performance(org,'kpi_create',item,receipt->'after');RAISE EXCEPTION 'Stale inverse accepted';EXCEPTION WHEN serialization_failure THEN NULL;END;
 PERFORM public.rassan_undo_namasaz_performance(org,'kpi_edit',item,edited->'after',edited->'before');
 IF NOT EXISTS(SELECT FROM public.kpi_org_links WHERE id=owner_link AND org_unit_id='50000000-0000-4000-8000-000000000009')OR NOT EXISTS(SELECT FROM public.kpi_org_links WHERE id=other_link)THEN RAISE EXCEPTION 'Previous links not preserved';END IF;
 IF (SELECT name FROM public.kpis WHERE id=item::uuid)<>'Synthetic KPI' THEN RAISE EXCEPTION 'Profile not restored';END IF;
 receipt:=public.rassan_namasaz_performance(org,'card',jsonb_build_object('id','synthetic-card','card',jsonb_build_object('kpiId',item,'kind','line')));
 IF public.rassan_namasaz_performance(org,'card',jsonb_build_object('id','synthetic-card','card',jsonb_build_object('kpiId',item,'kind','line')))->'after' IS DISTINCT FROM receipt->'after' THEN RAISE EXCEPTION 'Card replay changed'; END IF;
 PERFORM public.rassan_undo_namasaz_performance(org,'card','synthetic-card',receipt->'after');
 portfolio:=public.rassan_okr_portfolio(org);
 portfolio:=public.rassan_save_okr(org,portfolio->>'revision','{"cycles":[{"id":"undo-cycle","title":"Synthetic","status":"ACTIVE","start_date":"2025-01-01","end_date":"2030-01-01"}]}');
 receipt:=public.rassan_namasaz_performance(org,'objective',jsonb_build_object('id','undo-objective','revision',portfolio->>'revision','patch','{"cycles":[],"objectives":[{"id":"undo-objective","code":"U1","title":"Synthetic undo goal","description":"","cycle_id":"undo-cycle","parent_id":null,"level":"COMPANY","owner_unit_id":null,"pillar":"","confidence":"ON_TRACK"}],"keyResults":[],"checkins":[],"pillars":[]}'::jsonb));
 portfolio:=receipt->'portfolio';
 edited:=public.rassan_namasaz_performance(org,'key_result',jsonb_build_object('id','undo-result','revision',portfolio->>'revision','patch','{"cycles":[],"objectives":[],"keyResults":[{"id":"undo-result","objective_id":"undo-objective","title":"Synthetic result","baseline":0,"target":5,"current":0,"unit":"","kpi_id":null,"weight":1}],"checkins":[],"pillars":[]}'::jsonb));
 BEGIN PERFORM public.rassan_undo_namasaz_performance(org,'objective','undo-objective',receipt->'after');RAISE EXCEPTION 'Dependent objective removed';EXCEPTION WHEN foreign_key_violation THEN NULL;END;
 portfolio:=public.rassan_save_okr(org,edited->'portfolio'->>'revision','{"checkins":[{"id":"keep-history","objective_id":"undo-objective","key_result_id":"undo-result","previous":0,"value":0,"confidence":"ON_TRACK","note":"immutable","created_at":"2025-02-01T10:00:00Z"}]}');
 BEGIN PERFORM public.rassan_undo_namasaz_performance(org,'key_result','undo-result',edited->'after');RAISE EXCEPTION 'Historical result removed';EXCEPTION WHEN foreign_key_violation THEN NULL;END;
 IF (SELECT count(*) FROM public.okr_checkins WHERE id='keep-history')<>1 THEN RAISE EXCEPTION 'Check-in history lost';END IF;
 -- A separate unmodified creation with no dependencies is reversible.
 receipt:=public.rassan_namasaz_performance(org,'objective',jsonb_build_object('id','undo-empty','revision',portfolio->>'revision','patch','{"cycles":[],"objectives":[{"id":"undo-empty","code":"U2","title":"Empty synthetic goal","description":"","cycle_id":"undo-cycle","parent_id":null,"level":"COMPANY","owner_unit_id":null,"pillar":"","confidence":"ON_TRACK"}],"keyResults":[],"checkins":[],"pillars":[]}'::jsonb));
 PERFORM public.rassan_undo_namasaz_performance(org,'objective','undo-empty',receipt->'after');
 IF EXISTS(SELECT FROM public.okr_objectives WHERE id='undo-empty') THEN RAISE EXCEPTION 'Empty goal not undone';END IF;
END $$;
RESET ROLE;
DO $$BEGIN
 IF has_function_privilege('anon','public.rassan_namasaz_performance(uuid,text,jsonb)','EXECUTE') OR has_function_privilege('anon','portal_auth.undo_namasaz_performance(uuid,text,text,jsonb,jsonb)','EXECUTE') THEN RAISE EXCEPTION 'Anonymous receipt grants';END IF;
 IF EXISTS(SELECT FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN('rassan_namasaz_performance','rassan_undo_namasaz_performance') AND p.prosecdef) THEN RAISE EXCEPTION 'Exposed definer';END IF;
END$$;
ROLLBACK;
