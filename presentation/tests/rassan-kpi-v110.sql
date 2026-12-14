BEGIN;
INSERT INTO public.org_units(id,organization_id,name,code) VALUES
 ('40000000-0000-4000-8000-000000000022','10000000-0000-4000-8000-000000000000','Synthetic KPI department','SYN-UNIT');
INSERT INTO public.positions(id,organization_id,org_unit_id,title) VALUES
 ('50000000-0000-4000-8000-000000000022','10000000-0000-4000-8000-000000000000','40000000-0000-4000-8000-000000000022','Synthetic KPI position');
INSERT INTO public.persons(id,organization_id,display_name) VALUES
 ('60000000-0000-4000-8000-000000000022','10000000-0000-4000-8000-000000000000','Synthetic member');
INSERT INTO public.assignments(organization_id,person_id,position_id) VALUES
 ('10000000-0000-4000-8000-000000000000','60000000-0000-4000-8000-000000000022','50000000-0000-4000-8000-000000000022');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}',true);
DO $$
DECLARE
 org constant uuid:='10000000-0000-4000-8000-000000000000';
 loc constant text:='50000000-0000-4000-8000-000000000022';
 person constant text:='60000000-0000-4000-8000-000000000022';
 legacy constant uuid:='80000000-0000-4000-8000-000000000001';
 k uuid; a text; b text; v jsonb; widgets jsonb;
BEGIN
 k:=public.rassan_kpi_save_profile_v110(org,jsonb_build_object('name','Fixture scoped KPI','code','SYN-V110',
     'preferred_direction','HIGHER','frequency','ماهانه','readiness_status','DEFINED','level','POSITION','scope_ids',jsonb_build_array(loc)));
 PERFORM set_config('rassan_fixture.kpi',k::text,true);
 a:=loc||':'||person||':'||k::text;
 b:=loc||'::'||k::text;
 IF public.rassan_kpi_record_v110(org,k,a,'2025-02-05',75,0,'TARGET')<>1
 OR public.rassan_kpi_record_v110(org,k,a,'2025-02-06',80,1,'TARGET')<>2
 OR public.rassan_kpi_record_v110(org,k,b,'2025-02-05',77,0,'TARGET')<>1
 THEN RAISE EXCEPTION 'Revision failed'; END IF;
 v:=public.rassan_kpi_workspace_v110(org,k);
 IF NOT (v->'periods' @> jsonb_build_array(jsonb_build_object('subject_id',a,'revision',2,'revisions','[{"value":75},{"value":80}]'::jsonb)))
 THEN RAISE EXCEPTION 'Per-allocation revision history missing'; END IF;
 IF NOT (v->'periods' @> '[{"kind":"TARGET","start":"2025-01-20","end":"2025-02-18"}]'::jsonb)
 THEN RAISE EXCEPTION 'Jalali period mismatch'; END IF;
 BEGIN
   PERFORM public.rassan_kpi_import_v110(org,jsonb_build_array(
      jsonb_build_object('kpi_id',k,'subject_id',a,'date','2025-02-05','value',78),
      jsonb_build_object('kpi_id',k,'subject_id','invalid','date','2025-02-05','value',81)));
   RAISE EXCEPTION 'Invalid import accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 IF jsonb_array_length(public.rassan_kpi_workspace_v110(org,k)->'periods')<>2
 THEN RAISE EXCEPTION 'Partial import persisted'; END IF;
 IF public.rassan_kpi_import_v110(org,jsonb_build_array(jsonb_build_object('kpi_id',k,'subject_id',a,'date','2025-02-05','value',78)))<>1
 THEN RAISE EXCEPTION 'Valid import failed'; END IF;
 widgets:=jsonb_build_array(jsonb_build_object('id','fixture-widget','family','card','a',a,'target','period'));
 IF public.rassan_kpi_layout_v110(org,widgets,0)<>1 THEN RAISE EXCEPTION 'Private chart layout revision did not advance'; END IF;
 v:=public.rassan_kpi_workspace_v110(org);
 IF v->'widgets'<>widgets THEN RAISE EXCEPTION 'Private chart layout did not persist: %',v->'widgets'; END IF;
 IF jsonb_array_length(public.rassan_kpi_workspace_v110(org,legacy)->'periods')<>0
 OR (SELECT count(*) FROM public.rassan_kpi_series(org) WHERE kpi_id=legacy)<>2
 THEN RAISE EXCEPTION 'Legacy records changed or were reattributed'; END IF;
 IF public.rassan_kpi_workspace_v110('10000000-0000-4000-8000-000000000099') IS NOT NULL
 THEN RAISE EXCEPTION 'Cross-org read allowed'; END IF;
END $$;

SELECT set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000002","session_id":"30000000-0000-4000-8000-000000000002"}',true);
DO $$
DECLARE org constant uuid:='10000000-0000-4000-8000-000000000000';
 k uuid:=current_setting('rassan_fixture.kpi')::uuid;
 p constant text:='60000000-0000-4000-8000-000000000022';
 v jsonb:=public.rassan_kpi_workspace_v110(org);
BEGIN
 IF v::text like '%'||p||'%' OR jsonb_array_length(v->'periods')<>1 OR jsonb_array_length(v->'widgets')<>0
 THEN RAISE EXCEPTION 'Viewer saw a person/another account, or lost allowed role series'; END IF;
 BEGIN
   PERFORM public.rassan_kpi_record_v110(org,k,'50000000-0000-4000-8000-000000000022::'||k::text,'2025-02-05',55,1,'TARGET');
   RAISE EXCEPTION 'Viewer wrote a KPI entry';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF has_table_privilege('authenticated','rassan_kpi_v110.readings','select')
   OR has_function_privilege('anon','public.rassan_kpi_workspace_v110(uuid,uuid)','execute')
 THEN RAISE EXCEPTION 'Unexpected raw table or anonymous grant'; END IF;
END $$;
ROLLBACK;
