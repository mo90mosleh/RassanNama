BEGIN;

CREATE FUNCTION public.rassan_recovery_member_active(p_org uuid,p_user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $$
  SELECT EXISTS (
    SELECT FROM public.portal_memberships AS m JOIN auth.users AS u ON u.id=m.user_id
    WHERE m.organization_id=p_org AND m.user_id=p_user AND m.active AND m.username IS NOT NULL
      AND u.email_confirmed_at IS NOT NULL AND u.email IS NOT NULL AND u.deleted_at IS NULL
      AND (u.banned_until IS NULL OR u.banned_until<=now())
  );
$$;

REVOKE ALL ON FUNCTION public.rassan_recovery_member_active(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rassan_recovery_member_active(uuid,uuid) TO service_role;

COMMIT;
