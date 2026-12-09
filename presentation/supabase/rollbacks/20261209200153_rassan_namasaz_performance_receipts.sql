-- No rows/tables/relationships are removed: these functions are additive only.
BEGIN;
DROP FUNCTION public.rassan_namasaz_performance(uuid,text,jsonb);
DROP FUNCTION public.rassan_undo_namasaz_performance(uuid,text,text,jsonb,jsonb);
DROP FUNCTION portal_auth.undo_namasaz_performance(uuid,text,text,jsonb,jsonb);
COMMIT;
