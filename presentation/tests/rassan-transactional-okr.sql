BEGIN;
SET LOCAL ROLE authenticated;
DO $$
DECLARE
  org constant uuid := '10000000-0000-4000-8000-000000000000';
  revision text;
  updated jsonb;
BEGIN
  PERFORM set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}', true);
  revision := public.rassan_okr_portfolio(org)->>'revision';
  updated := public.rassan_save_okr(org, revision, '{
    "cycles":[{"id":"legacy-cycle","title":"Synthetic cycle","status":"ACTIVE","start_date":"2025-01-01","end_date":"2025-04-01"}],
    "objectives":[{"id":"legacy-objective","code":"O1","title":"Synthetic objective","description":"","cycle_id":"legacy-cycle","level":"COMPANY","pillar":"","confidence":"ON_TRACK"}],
    "keyResults":[{"id":"legacy-result","objective_id":"legacy-objective","title":"Synthetic result","baseline":0,"target":95,"current":46.5,"unit":"","weight":1}],
    "checkins":[{"id":"legacy-checkin","objective_id":"legacy-objective","key_result_id":"legacy-result","previous":0,"value":46.5,"confidence":"ON_TRACK","note":"","created_at":"2025-02-01T10:30:00Z"}]
  }');
  IF updated->>'revision' = revision
    OR updated->'portfolio'->'checkins'->0->>'id' IS DISTINCT FROM 'legacy-checkin'
    OR (updated->'portfolio'->'keyResults'->0->>'current')::numeric IS DISTINCT FROM 46.5
  THEN RAISE EXCEPTION 'Applied portfolio or historic check-in was not preserved'; END IF;
  BEGIN
    PERFORM public.rassan_save_okr(org, revision, '{"pillars":[{"name":"Stale writer","active":true}]}');
    RAISE EXCEPTION 'Stale edit accepted';
  EXCEPTION WHEN serialization_failure THEN
    NULL;
  END;
  BEGIN
    PERFORM public.rassan_save_okr(org, updated->>'revision', '{
      "pillars":[{"name":"Must roll back","active":true}],
      "checkins":[{"id":"legacy-checkin","objective_id":"legacy-objective","key_result_id":"legacy-result","previous":0,"value":100,"confidence":"ON_TRACK","note":"","created_at":"2025-02-01T10:30:00Z"}]
    }');
    RAISE EXCEPTION 'Historical check-in overwritten';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;
  BEGIN
    PERFORM public.rassan_save_okr(org, updated->>'revision', '{
      "cycles":[{"id":"must-roll-back","title":"Synthetic partial record","status":"ACTIVE","start_date":"2025-01-01","end_date":"2025-04-01"}],
      "keyResults":[{"id":"invalid","objective_id":"missing","title":"Synthetic result","baseline":0,"target":2,"current":1,"unit":"","weight":1}]
    }');
    RAISE EXCEPTION 'Invalid reference accepted';
  EXCEPTION WHEN foreign_key_violation THEN
    NULL;
  END;
  IF public.rassan_okr_portfolio(org)->>'revision' <> updated->>'revision'
    OR has_table_privilege('public.okr_checkins','UPDATE')
    OR NOT (public.rassan_access_context(org)->>'fullOkr')::boolean
  THEN RAISE EXCEPTION 'A failed transaction altered the baseline or browser can bypass revisions';
  END IF;

  PERFORM set_config('request.jwt.claims', '{"sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000002"}', true);
  IF jsonb_array_length(public.rassan_okr_portfolio(org)->'portfolio'->'objectives') <> 0 THEN
    RAISE EXCEPTION 'An invalid session received a portfolio';
  END IF;
  BEGIN
    PERFORM public.rassan_save_okr(org, updated->>'revision', '{}');
    RAISE EXCEPTION 'An invalid session changed a portfolio';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END;
$$;
ROLLBACK;
