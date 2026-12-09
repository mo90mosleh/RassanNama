BEGIN;

CREATE FUNCTION public.rassan_claim_admin_username(p_org uuid)
RETURNS void LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=''
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('rassan-account-access:'||p_org::text,0));
  IF NOT portal_auth.is_admin(p_org) OR NOT EXISTS (
    SELECT FROM public.portal_memberships
    WHERE organization_id=p_org AND user_id=(SELECT auth.uid()) AND person_id IS NULL
      AND (username IS NULL OR lower(username)='admin')
  ) THEN
    RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='The existing dedicated administrator must claim this username';
  END IF;
  UPDATE public.portal_memberships SET username='Admin'
  WHERE organization_id=p_org AND user_id=(SELECT auth.uid()) AND username IS DISTINCT FROM 'Admin';
END;
$$;

CREATE FUNCTION public.rassan_enroll_verified_identity(p_org uuid,p_user uuid,p_role text,p_username text,p_person uuid)
RETURNS void LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=''
AS $$
DECLARE
  normalized text := lower(btrim(p_username) COLLATE "C");
  existing public.portal_memberships%ROWTYPE;
BEGIN
  IF NOT portal_auth.is_admin(p_org) THEN
    RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='Account enrollment requires an active administrator';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('rassan-account-access:'||p_org::text,0));
  IF NOT portal_auth.is_admin(p_org) OR p_user=(SELECT auth.uid()) THEN
    RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='Account enrollment denied';
  END IF;
  IF normalized IS NULL OR normalized !~ '^[a-z0-9][a-z0-9_.-]{2,63}$'
    OR NOT coalesce(
      (p_role='VIEWER' AND normalized='viewer' AND p_person IS NULL)
      OR (p_role='EMPLOYEE' AND normalized NOT IN ('admin','viewer') AND p_person IS NOT NULL),
      false
    )
  THEN RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Invalid username, role or person link'; END IF;

  SELECT * INTO existing FROM public.portal_memberships WHERE organization_id=p_org AND user_id=p_user;
  IF FOUND THEN
    IF existing.role=p_role AND lower(existing.username)=normalized AND existing.person_id IS NOT DISTINCT FROM p_person
    THEN RETURN; END IF;
    RAISE EXCEPTION USING ERRCODE='23505', MESSAGE='A membership already exists for this identity';
  END IF;
  IF NOT EXISTS (
    SELECT FROM auth.users WHERE id=p_user AND email_confirmed_at IS NOT NULL AND deleted_at IS NULL
      AND (banned_until IS NULL OR banned_until<=now())
  ) THEN RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='A verified Auth user ID is required'; END IF;

  INSERT INTO public.portal_memberships(organization_id,user_id,role,username,person_id,active)
  VALUES(p_org,p_user,p_role,CASE WHEN p_role='VIEWER' THEN 'Viewer' ELSE normalized END,p_person,false);
END;
$$;

REVOKE ALL ON FUNCTION public.rassan_claim_admin_username(uuid),
  public.rassan_enroll_verified_identity(uuid,uuid,text,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.rassan_claim_admin_username(uuid),
  public.rassan_enroll_verified_identity(uuid,uuid,text,text,uuid) TO authenticated;

COMMIT;
