BEGIN;
-- Receipts are returned by the same transaction as the write. No browser business-data store.
CREATE FUNCTION public.rassan_namasaz_performance(p_org uuid,p_kind text,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path='' AS $$
DECLARE previous jsonb; saved jsonb; item uuid; portfolio jsonb; patch jsonb; table_name text; section_name text; previous_links jsonb; identifier text:=p_payload->>'id'; BEGIN
 IF NOT portal_auth.is_admin(p_org) THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR octet_length(p_payload::text)>100000 THEN RAISE EXCEPTION 'Invalid payload' USING ERRCODE='22023'; END IF;
 IF p_kind='kpi_create' THEN
  IF EXISTS(SELECT 1 FROM public.kpis WHERE organization_id=p_org AND id=identifier::uuid AND updated_at IS DISTINCT FROM created_at) OR (SELECT count(*) FROM public.kpi_org_links WHERE organization_id=p_org AND kpi_id=identifier::uuid)>1 THEN RAISE EXCEPTION 'Creation changed since first attempt' USING ERRCODE='40001'; END IF;
  item:=public.rassan_create_namasaz_kpi(p_org,identifier::uuid,p_payload->'profile',nullif(p_payload->>'unit','')::uuid,nullif(p_payload->>'position','')::uuid);
 ELSIF p_kind='kpi_edit' THEN
  IF jsonb_typeof(p_payload->'profile') IS DISTINCT FROM 'object' OR length(btrim(coalesce(p_payload->'profile'->>'name',''))) NOT BETWEEN 1 AND 150 OR length(btrim(coalesce(p_payload->'profile'->>'code',''))) NOT BETWEEN 1 AND 150 THEN RAISE EXCEPTION 'Invalid KPI profile' USING ERRCODE='22023'; END IF;
  SELECT to_jsonb(k) INTO previous FROM public.kpis k WHERE k.organization_id=p_org AND k.id=identifier::uuid FOR UPDATE;
  IF previous IS NULL OR (previous->>'updated_at')::timestamptz IS DISTINCT FROM (p_payload->>'expected_at')::timestamptz THEN RAISE EXCEPTION 'KPI revision changed' USING ERRCODE='40001'; END IF;
  IF coalesce(p_payload->'profile'->>'target_value','') IN('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Finite target required' USING ERRCODE='22023'; END IF;
  UPDATE public.kpis SET name=p_payload->'profile'->>'name',code=p_payload->'profile'->>'code',description=p_payload->'profile'->>'description',formula_text=p_payload->'profile'->>'formula_text',unit=p_payload->'profile'->>'unit',frequency=p_payload->'profile'->>'frequency',data_source=p_payload->'profile'->>'data_source',readiness_status=p_payload->'profile'->>'readiness_status',target_value=(p_payload->'profile'->>'target_value')::numeric,updated_at=clock_timestamp()
   WHERE organization_id=p_org AND id=identifier::uuid;
  PERFORM 1 FROM public.kpi_org_links WHERE organization_id=p_org AND kpi_id=identifier::uuid FOR UPDATE;
  SELECT coalesce(jsonb_agg(to_jsonb(l) ORDER BY l.id),'[]') INTO previous_links FROM public.kpi_org_links l WHERE l.organization_id=p_org AND l.kpi_id=identifier::uuid;
  previous:=jsonb_build_object('row',previous,'links',previous_links);
  IF p_payload?'owner_link' THEN
   IF previous_links IS DISTINCT FROM p_payload->'expected_links' THEN RAISE EXCEPTION 'Ownership links changed' USING ERRCODE='40001';END IF;
   IF num_nonnulls(nullif(p_payload->>'unit',''),nullif(p_payload->>'position',''))<>1 THEN RAISE EXCEPTION 'Single ownership required' USING ERRCODE='22023';END IF;
   IF nullif(p_payload->>'owner_link','') IS NULL THEN
    INSERT INTO public.kpi_org_links(organization_id,kpi_id,org_unit_id,position_id)VALUES(p_org,identifier::uuid,nullif(p_payload->>'unit','')::uuid,nullif(p_payload->>'position','')::uuid);
   ELSE
    UPDATE public.kpi_org_links SET org_unit_id=nullif(p_payload->>'unit','')::uuid,position_id=nullif(p_payload->>'position','')::uuid WHERE organization_id=p_org AND kpi_id=identifier::uuid AND id=(p_payload->>'owner_link')::uuid;
    IF NOT FOUND THEN RAISE EXCEPTION 'Ownership link not available' USING ERRCODE='42501';END IF;
   END IF;
  END IF;
  item:=identifier::uuid;
 ELSIF p_kind='card'  THEN
  INSERT INTO public.kpi_dashboard_cards(organization_id,id,kpi_id,kind,theme,labels)
   VALUES(p_org,identifier,(p_payload->'card'->>'kpiId')::uuid,p_payload->'card'->>'kind',null,true) ON CONFLICT(organization_id,id) DO NOTHING;
  SELECT to_jsonb(c) INTO saved FROM public.kpi_dashboard_cards c WHERE c.organization_id=p_org AND c.id=identifier;
  IF saved->>'kpi_id' IS DISTINCT FROM p_payload->'card'->>'kpiId' OR saved->>'kind' IS DISTINCT FROM p_payload->'card'->>'kind' OR saved->>'theme' IS NOT NULL OR saved->>'labels'<>'true' THEN RAISE EXCEPTION 'Card replay changed' USING ERRCODE='40001'; END IF;
 ELSIF p_kind IN('objective','key_result') THEN
  table_name:=CASE WHEN p_kind='objective' THEN 'okr_objectives' ELSE 'okr_key_results' END;
  patch:=p_payload->'patch';section_name:=CASE WHEN p_kind='objective' THEN 'objectives' ELSE 'keyResults' END;
  IF EXISTS(SELECT 1 FROM jsonb_each(patch) e WHERE jsonb_typeof(e.value)<>'array' OR jsonb_array_length(e.value)<>CASE WHEN e.key=CASE WHEN p_kind='objective' THEN 'objectives' ELSE 'keyResults' END THEN 1 ELSE 0 END)
   OR patch->section_name->0->>'id' IS DISTINCT FROM identifier
  THEN RAISE EXCEPTION 'Single creation patch required' USING ERRCODE='22023'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('rassan-okr:'||p_org::text,0));
  EXECUTE format('SELECT to_jsonb(r) FROM public.%I r WHERE organization_id=$1 AND id=$2',table_name) INTO previous USING p_org,identifier;
  IF previous IS NOT NULL THEN RAISE EXCEPTION 'Record already exists' USING ERRCODE='40001'; END IF;
  portfolio:=public.rassan_save_okr(p_org,p_payload->>'revision',patch);
  EXECUTE format('SELECT to_jsonb(r) FROM public.%I r WHERE organization_id=$1 AND id=$2',table_name) INTO saved USING p_org,identifier;
 ELSE RAISE EXCEPTION 'Unsupported operation' USING ERRCODE='22023'; END IF;
 IF item IS NOT NULL THEN
  PERFORM 1 FROM public.kpis WHERE organization_id=p_org AND id=item FOR UPDATE;
  PERFORM 1 FROM public.kpi_org_links WHERE organization_id=p_org AND kpi_id=item FOR UPDATE;
  SELECT jsonb_build_object('row',to_jsonb(k),'links',coalesce((SELECT jsonb_agg(to_jsonb(l) ORDER BY l.id) FROM public.kpi_org_links l WHERE l.organization_id=p_org AND l.kpi_id=item),'[]')) INTO saved
   FROM public.kpis k WHERE k.organization_id=p_org AND k.id=item;
 END IF;
 IF saved IS NULL THEN RAISE EXCEPTION 'Record not saved' USING ERRCODE='40001'; END IF;
 RETURN jsonb_build_object('before',previous,'after',saved,'actor',auth.uid(),'portfolio',portfolio);
END $$;

-- Only the dedicated Admin's authorized inverse operations; never restores a whole portfolio.
CREATE FUNCTION portal_auth.undo_namasaz_performance(p_org uuid,p_kind text,p_id text,p_expected jsonb,p_before jsonb DEFAULT NULL)
RETURNS void LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE actual jsonb; table_name text; row_data jsonb; BEGIN
 IF NOT portal_auth.is_admin(p_org) THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE='42501'; END IF;
 IF p_kind IN('kpi_create','kpi_edit') THEN
  SELECT to_jsonb(k) INTO row_data FROM public.kpis k WHERE organization_id=p_org AND id=p_id::uuid FOR UPDATE;
  PERFORM 1 FROM public.kpi_org_links WHERE organization_id=p_org AND kpi_id=p_id::uuid FOR UPDATE;
  SELECT jsonb_build_object('row',row_data,'links',coalesce(jsonb_agg(to_jsonb(l) ORDER BY l.id),'[]')) INTO actual
   FROM public.kpi_org_links l WHERE l.organization_id=p_org AND l.kpi_id=p_id::uuid;
  IF row_data IS NULL OR actual IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'Record changed' USING ERRCODE='40001'; END IF;
  IF p_kind='kpi_edit' THEN
   IF p_before->'row'->>'id' IS DISTINCT FROM p_id OR p_before->'row'->>'organization_id' IS DISTINCT FROM p_org::text OR jsonb_typeof(p_before->'links') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Invalid inverse' USING ERRCODE='22023'; END IF;
   UPDATE public.kpis SET name=p_before->'row'->>'name',code=p_before->'row'->>'code',description=p_before->'row'->>'description',formula_text=p_before->'row'->>'formula_text',unit=p_before->'row'->>'unit',frequency=p_before->'row'->>'frequency',data_source=p_before->'row'->>'data_source',readiness_status=p_before->'row'->>'readiness_status',target_value=(p_before->'row'->>'target_value')::numeric,updated_at=clock_timestamp() WHERE organization_id=p_org AND id=p_id::uuid;
   DELETE FROM public.kpi_org_links l WHERE l.organization_id=p_org AND l.kpi_id=p_id::uuid AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_before->'links') b WHERE (b->>'id')::uuid=l.id);
   UPDATE public.kpi_org_links l SET org_unit_id=b.org_unit_id,position_id=b.position_id
    FROM jsonb_to_recordset(p_before->'links') AS b(id uuid,org_unit_id uuid,position_id uuid)
    WHERE l.organization_id=p_org AND l.kpi_id=p_id::uuid AND l.id=b.id;

  ELSE
   -- Keep all existing measurement/revision/check-in history; FK checks protect other dependencies.
   IF EXISTS(SELECT 1 FROM public.kpi_measurements WHERE organization_id=p_org AND kpi_id=p_id::uuid) OR EXISTS(SELECT 1 FROM public.kpi_measurement_revisions WHERE organization_id=p_org AND kpi_id=p_id::uuid) THEN RAISE EXCEPTION 'KPI has history' USING ERRCODE='23503'; END IF;
   DELETE FROM public.kpis WHERE organization_id=p_org AND id=p_id::uuid;
  END IF;
 ELSIF p_kind IN('objective','key_result','card') THEN
  IF p_before IS NOT NULL THEN RAISE EXCEPTION 'Creation inverse required' USING ERRCODE='22023'; END IF;
  IF p_kind<>'card' THEN PERFORM pg_advisory_xact_lock(hashtextextended('rassan-okr:'||p_org::text,0)); END IF;
  table_name:=CASE p_kind WHEN 'objective' THEN 'okr_objectives' WHEN 'key_result' THEN 'okr_key_results' ELSE 'kpi_dashboard_cards' END;
  EXECUTE format('SELECT to_jsonb(r) FROM public.%I r WHERE organization_id=$1 AND id::text=$2 FOR UPDATE',table_name) INTO actual USING p_org,p_id;
  IF actual IS NULL OR actual IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'Record changed' USING ERRCODE='40001'; END IF;
  -- Check-ins/descendants prevent removal by existing constraints. Never delete those histories.
  EXECUTE format('DELETE FROM public.%I WHERE organization_id=$1 AND id::text=$2',table_name) USING p_org,p_id;
 ELSE RAISE EXCEPTION 'Unsupported inverse' USING ERRCODE='22023'; END IF;
END $$;
CREATE FUNCTION public.rassan_undo_namasaz_performance(p_org uuid,p_kind text,p_id text,p_expected jsonb,p_before jsonb DEFAULT NULL)
RETURNS void LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path='' AS $$ SELECT portal_auth.undo_namasaz_performance(p_org,p_kind,p_id,p_expected,p_before) $$;
REVOKE ALL ON FUNCTION portal_auth.undo_namasaz_performance(uuid,text,text,jsonb,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION portal_auth.undo_namasaz_performance(uuid,text,text,jsonb,jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.rassan_namasaz_performance(uuid,text,jsonb),public.rassan_undo_namasaz_performance(uuid,text,text,jsonb,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.rassan_namasaz_performance(uuid,text,jsonb),public.rassan_undo_namasaz_performance(uuid,text,text,jsonb,jsonb) TO authenticated;
COMMIT;
