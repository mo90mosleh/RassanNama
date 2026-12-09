BEGIN;

CREATE FUNCTION portal_auth.cut_off_password_sessions()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  UPDATE public.portal_memberships
  SET sessions_revoked_at = clock_timestamp()
  WHERE user_id = NEW.id;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION portal_auth.cut_off_password_sessions() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER rassan_password_session_cutoff
AFTER UPDATE OF encrypted_password ON auth.users
FOR EACH ROW
WHEN (OLD.encrypted_password IS DISTINCT FROM NEW.encrypted_password)
EXECUTE FUNCTION portal_auth.cut_off_password_sessions();

COMMIT;
