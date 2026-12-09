BEGIN;

CREATE TABLE public.rassan_mail_settings (
  organization_id uuid PRIMARY KEY REFERENCES public.organizations(id),
  settings jsonb NOT NULL CHECK (jsonb_typeof(settings) = 'object'),
  password_ciphertext text,
  revision uuid NOT NULL DEFAULT gen_random_uuid(),
  verified_at timestamptz,
  enabled boolean NOT NULL DEFAULT false,
  CHECK (NOT enabled OR verified_at IS NOT NULL)
);
ALTER TABLE public.rassan_mail_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.rassan_mail_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.rassan_mail_settings TO service_role;

CREATE FUNCTION public.rassan_mail_admin(p_org uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT portal_auth.is_admin(p_org);
$$;
REVOKE ALL ON FUNCTION public.rassan_mail_admin(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rassan_mail_admin(uuid) TO authenticated;

COMMIT;
