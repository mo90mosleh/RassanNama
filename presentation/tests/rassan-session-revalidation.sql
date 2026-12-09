BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}',true);
DO $$DECLARE scope jsonb;BEGIN
 scope:=public.rassan_session_scope('10000000-0000-4000-8000-000000000000');
 IF scope->>'role'<>'ADMIN' OR jsonb_typeof(scope->'positions')<>'array' OR scope->'access' IS NULL THEN RAISE EXCEPTION 'Invalid authorization snapshot';END IF;
 IF public.rassan_session_scope('10000000-0000-4000-8000-000000000099') IS NOT NULL THEN RAISE EXCEPTION 'Cross organization scope leaked';END IF;
END$$;
RESET ROLE;
DELETE FROM auth.sessions WHERE id='30000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
DO $$BEGIN
 IF public.rassan_session_scope('10000000-0000-4000-8000-000000000000') IS NOT NULL THEN RAISE EXCEPTION 'Revoked session retained scope';END IF;
 IF has_function_privilege('anon','public.rassan_session_scope(uuid)','EXECUTE')THEN RAISE EXCEPTION 'Anonymous authorization snapshot';END IF;
END$$;
ROLLBACK;
