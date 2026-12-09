BEGIN;

CREATE FUNCTION public.rassan_position_scope(p_org uuid,p_position uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'permissions',coalesce((
      SELECT jsonb_agg(permission ORDER BY permission COLLATE "C")
      FROM public.position_visibility_permissions WHERE organization_id=p_org AND position_id=p_position
    ),'[]'),
    'processes',coalesce((
      SELECT jsonb_agg(process_id ORDER BY process_id)
      FROM public.position_process_access WHERE organization_id=p_org AND position_id=p_position
    ),'[]')
  )
  WHERE portal_auth.is_admin(p_org) AND EXISTS (
    SELECT FROM public.positions WHERE organization_id=p_org AND id=p_position
  );
$$;

CREATE FUNCTION public.rassan_save_position_scope(
  p_org uuid,p_position uuid,p_expected jsonb,p_permissions text[],p_processes uuid[]
)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT portal_auth.is_admin(p_org) THEN
    RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='Position scope requires an active administrator';
  END IF;
  IF p_expected IS NULL OR p_permissions IS NULL OR p_processes IS NULL THEN
    RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Complete position scope required';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('rassan-position-scope:'||p_org::text||':'||p_position::text,0));
  IF public.rassan_position_scope(p_org,p_position) IS DISTINCT FROM p_expected THEN
    RAISE EXCEPTION USING ERRCODE='40001', MESSAGE='Position scope changed';
  END IF;
  IF EXISTS (
    SELECT FROM unnest(p_processes) AS item(id) WHERE NOT EXISTS (
      SELECT FROM public.process_nodes AS n WHERE n.organization_id=p_org AND n.id=item.id AND n.kind='PROCESS'
    )
  ) THEN
    RAISE EXCEPTION USING ERRCODE='23503', MESSAGE='Invalid process scope';
  END IF;

  DELETE FROM public.position_visibility_permissions
  WHERE organization_id=p_org AND position_id=p_position AND NOT (permission=ANY(p_permissions));
  INSERT INTO public.position_visibility_permissions (organization_id,position_id,permission)
  SELECT DISTINCT p_org,p_position,permission FROM unnest(p_permissions) AS item(permission)
  ON CONFLICT DO NOTHING;

  DELETE FROM public.position_process_access
  WHERE organization_id=p_org AND position_id=p_position AND NOT (process_id=ANY(p_processes));
  INSERT INTO public.position_process_access (organization_id,position_id,process_id)
  SELECT DISTINCT p_org,p_position,process_id FROM unnest(p_processes) AS item(process_id)
  ON CONFLICT DO NOTHING;

  RETURN public.rassan_position_scope(p_org,p_position);
END;
$$;

CREATE FUNCTION public.rassan_change_personal_admin(p_org uuid,p_user uuid,p_admin boolean)
RETURNS void LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT portal_auth.is_admin(p_org) OR p_user=(SELECT auth.uid()) OR p_admin IS NULL THEN
    RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='Personal administrator change denied';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('rassan-account-access:'||p_org::text,0));
  IF NOT portal_auth.is_admin(p_org) THEN
    RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='Personal administrator change denied';
  END IF;
  IF NOT EXISTS (
    SELECT FROM public.portal_memberships WHERE organization_id=p_org AND user_id=p_user
      AND person_id IS NOT NULL AND role IN ('EMPLOYEE','ADMIN')
  ) THEN
    RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='A linked personal account is required';
  END IF;

  UPDATE public.portal_memberships
  SET role=CASE WHEN p_admin THEN 'ADMIN' ELSE 'EMPLOYEE' END,sessions_revoked_at=clock_timestamp()
  WHERE organization_id=p_org AND user_id=p_user AND role IS DISTINCT FROM CASE WHEN p_admin THEN 'ADMIN' ELSE 'EMPLOYEE' END;
END;
$$;

REVOKE INSERT,UPDATE,DELETE ON public.position_visibility_permissions,public.position_process_access
  FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.rassan_position_scope(uuid,uuid),
  public.rassan_save_position_scope(uuid,uuid,jsonb,text[],uuid[]),public.rassan_change_personal_admin(uuid,uuid,boolean)
  FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.rassan_position_scope(uuid,uuid),
  public.rassan_save_position_scope(uuid,uuid,jsonb,text[],uuid[]),public.rassan_change_personal_admin(uuid,uuid,boolean)
  TO authenticated;

COMMIT;
