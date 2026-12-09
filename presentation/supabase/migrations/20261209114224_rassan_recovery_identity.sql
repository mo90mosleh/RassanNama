BEGIN;

CREATE TABLE portal_auth.recovery_attempts (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  attempts smallint NOT NULL CHECK (attempts BETWEEN 1 AND 3),
  expires_at timestamptz NOT NULL
);
ALTER TABLE portal_auth.recovery_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE portal_auth.recovery_attempts FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION portal_auth.reserve_recovery_delivery(p_user uuid)
RETURNS SETOF uuid LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=''
AS $$
  INSERT INTO portal_auth.recovery_attempts AS recorded (user_id,attempts,expires_at)
  VALUES (p_user,1,statement_timestamp()+interval '1 hour')
  ON CONFLICT (user_id) DO UPDATE SET
    attempts=CASE WHEN recorded.expires_at<=statement_timestamp() THEN 1 ELSE recorded.attempts+1 END,
    expires_at=CASE WHEN recorded.expires_at<=statement_timestamp()
      THEN excluded.expires_at ELSE recorded.expires_at END
  WHERE recorded.expires_at<=statement_timestamp() OR recorded.attempts<3
  RETURNING recorded.user_id;
$$;

CREATE FUNCTION public.rassan_reserve_self_recovery(p_org uuid,p_username text,p_email text)
RETURNS TABLE (auth_user_id uuid, auth_email text)
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=''
AS $$
  WITH identity AS MATERIALIZED (
    SELECT i.auth_user_id,i.auth_email
    FROM public.rassan_login_identity(p_username) AS i
    JOIN public.portal_memberships AS m ON m.user_id=i.auth_user_id AND m.organization_id=p_org
    WHERE lower(i.auth_email COLLATE "C")=lower(btrim(p_email) COLLATE "C")
  )
  SELECT i.auth_user_id,i.auth_email FROM identity AS i
  CROSS JOIN LATERAL portal_auth.reserve_recovery_delivery(i.auth_user_id);
$$;

CREATE FUNCTION public.rassan_reserve_admin_reset(p_org uuid,p_target uuid)
RETURNS TABLE (auth_user_id uuid, auth_email text)
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=''
AS $$
  -- The service authenticates the requesting administrator with their live portal session.
  WITH identity AS MATERIALIZED (
    SELECT u.id,u.email
    FROM public.portal_memberships AS m JOIN auth.users AS u ON u.id=m.user_id
    WHERE m.organization_id=p_org AND m.user_id=p_target AND m.active
      AND m.role IN ('VIEWER','EMPLOYEE') AND m.username IS NOT NULL
      AND u.email_confirmed_at IS NOT NULL AND u.email IS NOT NULL AND u.deleted_at IS NULL
      AND (u.banned_until IS NULL OR u.banned_until<=now())
  )
  SELECT i.id,i.email FROM identity AS i
  CROSS JOIN LATERAL portal_auth.reserve_recovery_delivery(i.id);
$$;

REVOKE ALL ON FUNCTION portal_auth.reserve_recovery_delivery(uuid),
  public.rassan_reserve_self_recovery(uuid,text,text), public.rassan_reserve_admin_reset(uuid,uuid)
  FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rassan_reserve_self_recovery(uuid,text,text),
  public.rassan_reserve_admin_reset(uuid,uuid) TO service_role;

COMMIT;
