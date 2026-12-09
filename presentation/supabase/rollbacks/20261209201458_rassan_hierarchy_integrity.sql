BEGIN;
DROP TRIGGER rassan_hierarchy_guard ON public.org_units;
DROP TRIGGER rassan_hierarchy_guard ON public.positions;
DROP TRIGGER rassan_hierarchy_guard ON public.process_nodes;
DROP FUNCTION portal_auth.guard_hierarchy();
COMMIT;
