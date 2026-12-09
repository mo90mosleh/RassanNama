BEGIN;

CREATE FUNCTION public.rassan_create_namasaz_kpi(p_org uuid,p_id uuid,p_profile jsonb,p_unit uuid,p_position uuid)
RETURNS uuid LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path=''
AS $$
DECLARE
  profile public.kpis%ROWTYPE;
  created uuid;
BEGIN
  IF NOT portal_auth.is_admin(p_org) THEN
    RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='KPI creation requires an active administrator';
  END IF;
  profile.code:=nullif(btrim(p_profile->>'code'),'');
  profile.name:=nullif(btrim(p_profile->>'name'),'');
  profile.description:=nullif(btrim(p_profile->>'description'),'');
  profile.formula_text:=nullif(btrim(p_profile->>'formula_text'),'');
  profile.unit:=nullif(btrim(p_profile->>'unit'),'');
  profile.frequency:=nullif(btrim(p_profile->>'frequency'),'');
  profile.data_source:=nullif(btrim(p_profile->>'data_source'),'');
  profile.readiness_status:=p_profile->>'readiness_status';
  IF p_id IS NULL OR num_nonnulls(p_unit,p_position)<>1 OR profile.code IS NULL OR profile.name IS NULL
    OR profile.description IS NULL OR profile.formula_text IS NULL OR profile.unit IS NULL OR profile.frequency IS NULL
    OR length(profile.code)>150 OR length(profile.name)>150 OR length(profile.description)>4000
    OR length(profile.formula_text)>4000 OR length(profile.unit)>150 OR length(profile.frequency)>150
    OR length(profile.data_source)>150 OR coalesce(profile.readiness_status,'') NOT IN ('UNASSESSED','DEFINED','GAP','READY')
  THEN RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Invalid KPI profile or ownership scope'; END IF;

  INSERT INTO public.kpis(id,organization_id,code,name,description,formula_text,unit,frequency,data_source,readiness_status)
  VALUES (p_id,p_org,profile.code,profile.name,profile.description,profile.formula_text,profile.unit,profile.frequency,
    profile.data_source,profile.readiness_status)
  ON CONFLICT (id) DO NOTHING RETURNING id INTO created;

  IF created IS NULL THEN
    IF EXISTS (
      SELECT FROM public.kpis k JOIN public.kpi_org_links l ON l.organization_id=k.organization_id AND l.kpi_id=k.id
      WHERE k.organization_id=p_org AND k.id=p_id
        AND (k.code,k.name,k.description,k.formula_text,k.unit,k.frequency,k.data_source,k.readiness_status)
          IS NOT DISTINCT FROM (profile.code,profile.name,profile.description,profile.formula_text,profile.unit,
            profile.frequency,profile.data_source,profile.readiness_status)
        AND (l.org_unit_id,l.position_id) IS NOT DISTINCT FROM (p_unit,p_position)
    ) THEN RETURN p_id; END IF;
    RAISE EXCEPTION USING ERRCODE='23505', MESSAGE='The existing KPI differs from the requested item';
  END IF;

  INSERT INTO public.kpi_org_links(organization_id,kpi_id,org_unit_id,position_id)
  VALUES (p_org,created,p_unit,p_position);
  RETURN created;
END;
$$;

REVOKE ALL ON FUNCTION public.rassan_create_namasaz_kpi(uuid,uuid,jsonb,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.rassan_create_namasaz_kpi(uuid,uuid,jsonb,uuid,uuid) TO authenticated;

COMMIT;
