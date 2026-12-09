BEGIN;
UPDATE public.portal_memberships SET username = 'Admin';
SET LOCAL ROLE service_role;
DO $$
BEGIN
  FOR attempt IN 1..12 LOOP
    IF NOT EXISTS (SELECT FROM public.rassan_reserve_sign_in('AdMiN')) THEN
      RAISE EXCEPTION 'Valid attempt % unexpectedly denied', attempt;
    END IF;
  END LOOP;
  IF EXISTS (SELECT FROM public.rassan_reserve_sign_in('admin'))
    OR EXISTS (SELECT FROM public.rassan_reserve_sign_in('missing'))
  THEN RAISE EXCEPTION 'A capped or unknown identity was disclosed'; END IF;
  PERFORM public.rassan_clear_sign_in('20000000-0000-4000-8000-000000000001');
  IF NOT EXISTS (SELECT FROM public.rassan_reserve_sign_in('admin')) THEN
    RAISE EXCEPTION 'Successful sign-in could not reset rate limit';
  END IF;
END;
$$;
RESET ROLE;
DO $$
BEGIN
  IF has_function_privilege('anon', 'public.rassan_reserve_sign_in(text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.rassan_clear_sign_in(uuid)', 'EXECUTE')
  THEN RAISE EXCEPTION 'Browser roles can manage sign-in attempts'; END IF;
END;
$$;
ROLLBACK;
