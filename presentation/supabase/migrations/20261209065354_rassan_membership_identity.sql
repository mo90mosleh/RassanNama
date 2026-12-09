BEGIN;

ALTER TABLE public.portal_memberships
  ADD COLUMN username text,
  ADD COLUMN person_id uuid,
  ADD COLUMN active boolean NOT NULL DEFAULT true,
  DROP CONSTRAINT portal_memberships_role_check,
  ADD CONSTRAINT portal_memberships_role_check
    CHECK (role IN ('ADMIN', 'VIEWER', 'EMPLOYEE')),
  ADD CONSTRAINT portal_memberships_employee_person_check
    CHECK (role <> 'EMPLOYEE' OR person_id IS NOT NULL),
  ADD CONSTRAINT portal_memberships_username_check
    CHECK (username IS NULL OR username COLLATE "C" ~ '^[A-Za-z0-9][A-Za-z0-9_.-]{2,63}$'),
  ADD CONSTRAINT portal_memberships_person_fkey
    FOREIGN KEY (organization_id, person_id) REFERENCES public.persons(organization_id, id);

CREATE UNIQUE INDEX portal_memberships_username_unique
  ON public.portal_memberships (lower(username COLLATE "C"))
  WHERE username IS NOT NULL;
CREATE UNIQUE INDEX portal_memberships_person_unique
  ON public.portal_memberships (organization_id, person_id)
  WHERE person_id IS NOT NULL;

-- Preserve the administrator's existing Auth identity and credentials.
-- Username assignment is a separate, verified provisioning operation.
DROP TRIGGER IF EXISTS portal_enroll_owner ON auth.users;
REVOKE ALL ON FUNCTION portal_auth.enroll_verified_owner() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON TABLE portal_auth.owner_emails FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION portal_auth.member_role(p_org uuid)
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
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
    AND (SELECT auth.jwt()->>'is_anonymous') IS DISTINCT FROM 'true';
$$;

CREATE OR REPLACE FUNCTION portal_auth.is_admin(p_org uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce(portal_auth.member_role(p_org) = 'ADMIN', false);
$$;

REVOKE ALL ON FUNCTION portal_auth.member_role(uuid), portal_auth.is_admin(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION portal_auth.member_role(uuid), portal_auth.is_admin(uuid) TO authenticated;

DROP POLICY membership_self_read ON public.portal_memberships;
CREATE POLICY membership_self_read ON public.portal_memberships
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) AND portal_auth.member_role(organization_id) IS NOT NULL);

-- A future server-side password endpoint resolves the login target without
-- exposing the mapping to browser roles. Supabase Auth verifies the password.
CREATE FUNCTION public.rassan_login_identity(p_username text)
RETURNS TABLE (auth_user_id uuid, auth_email text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT u.id, u.email
  FROM public.portal_memberships AS m
  JOIN auth.users AS u ON u.id = m.user_id
  WHERE lower(m.username COLLATE "C") = lower(btrim(p_username) COLLATE "C")
    AND btrim(p_username) COLLATE "C" ~ '^[A-Za-z0-9][A-Za-z0-9_.-]{2,63}$'
    AND m.username IS NOT NULL
    AND m.active
    AND u.email_confirmed_at IS NOT NULL
    AND u.deleted_at IS NULL
    AND (u.banned_until IS NULL OR u.banned_until <= now());
$$;

REVOKE ALL ON FUNCTION public.rassan_login_identity(text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.rassan_login_identity(text) TO service_role;

COMMIT;
