BEGIN;

CREATE TABLE public.process_apqc_classifications (
  organization_id uuid NOT NULL,
  process_id uuid NOT NULL,
  apqc_code text NOT NULL CHECK (apqc_code ~ '^[0-9]{1,2}([.][0-9]{1,3}){1,5}$'),
  PRIMARY KEY (organization_id,process_id),
  FOREIGN KEY (organization_id,process_id) REFERENCES public.process_nodes(organization_id,id)
);
ALTER TABLE public.process_apqc_classifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.process_apqc_classifications FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.process_apqc_classifications TO authenticated;
CREATE POLICY rassan_apqc_read ON public.process_apqc_classifications FOR SELECT TO authenticated
  USING (portal_auth.can_read_process(organization_id,process_id));
CREATE POLICY rassan_apqc_admin ON public.process_apqc_classifications FOR ALL TO authenticated
  USING (portal_auth.is_admin(organization_id)) WITH CHECK (portal_auth.is_admin(organization_id) AND EXISTS (
    SELECT FROM public.process_nodes node WHERE node.organization_id=process_apqc_classifications.organization_id
      AND node.id=process_apqc_classifications.process_id AND node.kind='PROCESS'
  ));

COMMIT;
