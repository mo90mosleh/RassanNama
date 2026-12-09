BEGIN;

ALTER TABLE public.portal_memberships ADD COLUMN sessions_revoked_at timestamptz;

CREATE OR REPLACE FUNCTION portal_auth.member_role(p_org uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT m.role
  FROM public.portal_memberships AS m
  JOIN auth.users AS u ON u.id = m.user_id
  JOIN auth.sessions AS s
    ON s.user_id = u.id AND s.id::text = (SELECT auth.jwt()->>'session_id')
  WHERE m.organization_id = p_org
    AND m.user_id = (SELECT auth.uid())
    AND m.active
    AND u.email_confirmed_at IS NOT NULL
    AND u.deleted_at IS NULL
    AND (u.banned_until IS NULL OR u.banned_until <= now())
    AND (s.not_after IS NULL OR s.not_after > now())
    AND (m.sessions_revoked_at IS NULL OR s.created_at > m.sessions_revoked_at)
    AND (SELECT auth.jwt()->>'is_anonymous') IS DISTINCT FROM 'true';
$$;

CREATE FUNCTION public.rassan_account_directory(p_org uuid)
RETURNS TABLE (user_id uuid, username text, role text, person_id uuid, active boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT m.user_id, m.username, m.role, m.person_id, m.active
  FROM public.portal_memberships AS m
  WHERE m.organization_id = p_org AND portal_auth.is_admin(p_org)
  ORDER BY m.role, m.username, m.user_id;
$$;

CREATE FUNCTION public.rassan_change_account_access(p_org uuid, p_user uuid, p_action text)
RETURNS void LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT portal_auth.is_admin(p_org) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Account administration requires an active administrator';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('rassan-account-access:' || p_org::text, 0));
  IF NOT portal_auth.is_admin(p_org)
    OR (p_action = 'deactivate' AND p_user = (SELECT auth.uid()))
  THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Account access change denied';
  END IF;
  IF p_action IS NULL OR p_action NOT IN ('activate', 'deactivate', 'revoke') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Unsupported account access action';
  END IF;

  UPDATE public.portal_memberships AS m
  SET active = CASE WHEN p_action = 'revoke' THEN m.active ELSE p_action = 'activate' END,
      sessions_revoked_at = clock_timestamp()
  WHERE m.organization_id = p_org AND m.user_id = p_user
    AND (p_action = 'revoke' OR m.active IS DISTINCT FROM (p_action = 'activate'));
END;
$$;

REVOKE ALL ON FUNCTION public.rassan_account_directory(uuid), public.rassan_change_account_access(uuid, uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rassan_account_directory(uuid), public.rassan_change_account_access(uuid, uuid, text)
  TO authenticated;

COMMIT;
