BEGIN;
-- Compact authorization snapshot. Every organizational query remains under RLS.
CREATE FUNCTION public.rassan_session_scope(p_org uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
 SELECT jsonb_build_object(
 'role', portal_auth.member_role(p_org),
 'person', (SELECT m.person_id FROM public.portal_memberships m WHERE m.organization_id=p_org AND m.user_id=auth.uid()),
 'positions', coalesce((SELECT jsonb_agg(DISTINCT a.position_id ORDER BY a.position_id) FROM public.assignments a JOIN public.portal_memberships m ON m.organization_id=a.organization_id AND m.person_id=a.person_id WHERE m.organization_id=p_org AND m.user_id=auth.uid()), '[]'),
 'nodes', coalesce((SELECT jsonb_agg(n.id ORDER BY n.id) FROM public.process_nodes n WHERE n.organization_id=p_org), '[]'),
 'kpis', coalesce((SELECT jsonb_agg(k.id ORDER BY k.id) FROM public.kpis k WHERE k.organization_id=p_org), '[]'),
 'access', public.rassan_access_context(p_org))
 WHERE portal_auth.member_role(p_org) IS NOT NULL;
$$;
REVOKE ALL ON FUNCTION public.rassan_session_scope(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rassan_session_scope(uuid) TO authenticated;
COMMIT;
