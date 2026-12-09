BEGIN;
-- Authorized synthetic records for the candidate backup exercise.
INSERT INTO public.users (id,organization_id,username,display_name,password_hash,role)
VALUES ('90000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000000',
  'legacy-fixture','Synthetic legacy author','unusable-fixture','ADMIN');
INSERT INTO public.process_nodes (id,organization_id,kind,code,name)
VALUES ('70000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000000','PROCESS','SYN-P','فرآیند آزمایشی');
INSERT INTO public.documents (organization_id,process_id,title,doc_type,external_url,uploaded_by)
VALUES ('10000000-0000-4000-8000-000000000000','70000000-0000-4000-8000-000000000001',
  'سند آزمایشی','PDF','https://example.invalid/fixture.pdf','90000000-0000-4000-8000-000000000001');
INSERT INTO public.kpis(id,organization_id,code,name,target_value)
VALUES ('80000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000000','SYN-K','شاخص آزمایشی',9);
INSERT INTO public.kpi_measurements (id,organization_id,kpi_id,period_start,period_end,actual_value,note,recorded_by)
VALUES ('81000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000000',
  '80000000-0000-4000-8000-000000000001','2025-02-05','2025-02-05',2,'اندازه‌گیری پیشین','90000000-0000-4000-8000-000000000001');
INSERT INTO auth.users(id,email,email_confirmed_at) VALUES ('20000000-0000-4000-8000-000000000002','viewer-fixture@example.invalid',now());
INSERT INTO auth.sessions (id,user_id) VALUES ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002');
INSERT INTO public.portal_memberships (organization_id,user_id,role,username) VALUES
  ('10000000-0000-4000-8000-000000000000','20000000-0000-4000-8000-000000000002','VIEWER','Viewer');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}',true);
SELECT public.rassan_register_kpi_value('10000000-0000-4000-8000-000000000000','80000000-0000-4000-8000-000000000001',
  '2025-02-05',3,'اصلاح آزمایشی','82000000-0000-4000-8000-000000000001');
DO $$
DECLARE org constant uuid := '10000000-0000-4000-8000-000000000000';
BEGIN
  PERFORM public.rassan_save_okr(org,public.rassan_okr_portfolio(org)->>'revision','{
    "cycles":[{"id":"fixture-cycle","title":"دوره آزمایشی","status":"CLOSED","start_date":"2025-01-01","end_date":"2025-04-01"}],
    "objectives":[{"id":"fixture-objective","code":"OBJ","title":"هدف آزمایشی","description":"","cycle_id":"fixture-cycle","level":"COMPANY","pillar":"","confidence":"ON_TRACK"}],
    "keyResults":[{"id":"fixture-kr","objective_id":"fixture-objective","title":"نتیجه آزمایشی","baseline":0,"target":9,"current":3,"unit":"","weight":1,"kpi_id":"80000000-0000-4000-8000-000000000001"}],
    "checkins":[{"id":"fixture-checkin","objective_id":"fixture-objective","key_result_id":"fixture-kr","previous":0,"value":3,"confidence":"ON_TRACK","note":"ثبت آزمایشی","created_at":"2025-02-05T10:00:00Z"}]
  }');
END;
$$;
COMMIT;
