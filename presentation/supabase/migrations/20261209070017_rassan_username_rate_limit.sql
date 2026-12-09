BEGIN;

CREATE TABLE portal_auth.username_attempts (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  attempts smallint NOT NULL,
  expires_at timestamptz NOT NULL
);
ALTER TABLE portal_auth.username_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE portal_auth.username_attempts FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.rassan_reserve_sign_in(p_username text)
RETURNS TABLE (auth_user_id uuid, auth_email text)
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
  WITH identity AS MATERIALIZED (SELECT * FROM public.rassan_login_identity(p_username)),
    attempt AS (
      INSERT INTO portal_auth.username_attempts AS current (user_id, attempts, expires_at)
      SELECT i.auth_user_id, 1, statement_timestamp() + interval '15 minutes'
      FROM identity AS i
      ON CONFLICT (user_id) DO UPDATE
        SET attempts = CASE WHEN current.expires_at <= statement_timestamp() THEN 1 ELSE current.attempts + 1 END,
            expires_at = CASE WHEN current.expires_at <= statement_timestamp()
                              THEN statement_timestamp() + interval '15 minutes' ELSE current.expires_at END
        WHERE current.expires_at <= statement_timestamp() OR current.attempts < 12
      RETURNING current.user_id
    )
  SELECT i.auth_user_id, i.auth_email FROM identity AS i JOIN attempt AS a ON a.user_id = i.auth_user_id;
$$;

CREATE FUNCTION public.rassan_clear_sign_in(p_user uuid)
RETURNS void
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
  DELETE FROM portal_auth.username_attempts WHERE user_id = p_user;
$$;

REVOKE ALL ON FUNCTION public.rassan_reserve_sign_in(text), public.rassan_clear_sign_in(uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.rassan_reserve_sign_in(text), public.rassan_clear_sign_in(uuid)
  TO service_role;

COMMIT;
