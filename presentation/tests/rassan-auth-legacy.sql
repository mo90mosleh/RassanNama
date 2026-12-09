-- Hosted membership shape and synthetic legacy owner enrollment.
CREATE SCHEMA portal_auth;
REVOKE ALL ON SCHEMA portal_auth FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA portal_auth TO authenticated;
CREATE TABLE portal_auth.owner_emails (email text PRIMARY KEY, organization_id uuid NOT NULL REFERENCES public.organizations(id));
CREATE TABLE public.portal_memberships (
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('ADMIN', 'VIEWER')),
  PRIMARY KEY (organization_id, user_id)
);
ALTER TABLE public.portal_memberships ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.portal_memberships TO authenticated;
CREATE POLICY membership_self_read ON public.portal_memberships
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE FUNCTION portal_auth.is_admin(uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false; $$;
CREATE FUNCTION portal_auth.enroll_verified_owner() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL THEN
    INSERT INTO public.portal_memberships
    SELECT organization_id, NEW.id, 'ADMIN'
    FROM portal_auth.owner_emails WHERE email = lower(NEW.email);
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER portal_enroll_owner AFTER INSERT OR UPDATE OF email, email_confirmed_at ON auth.users
  FOR EACH ROW EXECUTE FUNCTION portal_auth.enroll_verified_owner();

INSERT INTO public.organizations(id, name) VALUES ('10000000-0000-4000-8000-000000000000', 'Synthetic organization');
INSERT INTO portal_auth.owner_emails VALUES ('owner@example.invalid', '10000000-0000-4000-8000-000000000000');
INSERT INTO auth.users (id, email, email_confirmed_at)
VALUES ('20000000-0000-4000-8000-000000000001', 'owner@example.invalid', now());
INSERT INTO auth.sessions (id, user_id)
VALUES ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001');
