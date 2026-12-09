-- Legacy exposure shape for the cutover rehearsal.
ALTER TABLE public.organizations ADD COLUMN deployment_key text;
CREATE TABLE public.process_training_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  process_id uuid NOT NULL REFERENCES public.process_nodes(id),
  title text NOT NULL,
  external_url text NOT NULL
);
GRANT SELECT (deployment_key) ON public.organizations TO anon, authenticated;
GRANT UPDATE (name) ON public.organizations TO anon;
GRANT SELECT ON public.process_nodes TO anon, authenticated;
ALTER TABLE public.process_nodes ENABLE ROW LEVEL SECURITY;
CREATE POLICY legacy_public_process_read ON public.process_nodes FOR SELECT TO anon, authenticated USING (true);
