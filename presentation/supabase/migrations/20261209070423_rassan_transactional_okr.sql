BEGIN;

-- Read all sections in one statement, under the caller's RLS, and return
-- the revision of the exact portfolio the administrator will be editing.
CREATE FUNCTION public.rassan_okr_portfolio(p_org uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  WITH payload AS (
    SELECT jsonb_build_object(
      'cycles', coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY c.start_date, c.id) FROM public.okr_cycles c WHERE c.organization_id = p_org), '[]'),
      'objectives', coalesce((SELECT jsonb_agg(to_jsonb(o) ORDER BY o.id) FROM public.okr_objectives o WHERE o.organization_id = p_org), '[]'),
      'keyResults', coalesce((SELECT jsonb_agg(to_jsonb(k) ORDER BY k.id) FROM public.okr_key_results k WHERE k.organization_id = p_org), '[]'),
      'checkins', coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY c.created_at, c.id) FROM public.okr_checkins c WHERE c.organization_id = p_org), '[]'),
      'pillars', coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.name COLLATE "C") FROM public.okr_pillars p WHERE p.organization_id = p_org), '[]')
    ) AS value
  )
  SELECT jsonb_build_object(
    'portfolio', value,
    'revision', encode(sha256(convert_to(value::text, 'UTF8')), 'hex')
  ) FROM payload;
$$;

CREATE FUNCTION public.rassan_access_context(p_org uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'fullOkr', portal_auth.can_read_all_okrs(p_org),
    'powerBi', portal_auth.can_view_power_bi(p_org),
    'orgCurrentObjectives', coalesce(portal_auth.member_role(p_org) IN ('ADMIN', 'VIEWER'), false)
      OR portal_auth.position_permission(p_org, 'view_org_current_objectives'),
    'departmentIds', coalesce((
      SELECT jsonb_agg(DISTINCT p.org_unit_id) FROM public.positions AS p
      WHERE p.organization_id = p_org AND p.id IN (SELECT portal_auth.assigned_positions(p_org))
    ), '[]')
  )
  WHERE portal_auth.member_role(p_org) IS NOT NULL;
$$;

CREATE FUNCTION public.rassan_save_okr(p_org uuid, p_revision text, p_patch jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  existing jsonb;
BEGIN
  IF NOT portal_auth.is_admin(p_org) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'OKR administration requires an active administrator';
  END IF;
  IF jsonb_typeof(p_patch) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'An OKR change object is required';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('rassan-okr:' || p_org::text, 0));
  existing := public.rassan_okr_portfolio(p_org);
  IF (existing->>'revision') IS DISTINCT FROM p_revision THEN
    RAISE EXCEPTION USING ERRCODE = '40001', MESSAGE = 'The OKR portfolio has changed';
  END IF;

  INSERT INTO public.okr_cycles (organization_id, id, title, status, start_date, end_date)
  SELECT p_org, id, title, status, start_date, end_date
  FROM jsonb_to_recordset(p_patch->'cycles') AS r(id text, title text, status text, start_date date, end_date date)
  ON CONFLICT (organization_id, id) DO UPDATE
  SET title = excluded.title, status = excluded.status, start_date = excluded.start_date, end_date = excluded.end_date;

  INSERT INTO public.okr_objectives (organization_id, id, code, title, description, cycle_id, parent_id, level, owner_unit_id, pillar, confidence)
  SELECT p_org, id, code, title, description, cycle_id, parent_id, level, owner_unit_id, pillar, confidence
  FROM jsonb_to_recordset(p_patch->'objectives') AS r(
    id text, code text, title text, description text, cycle_id text, parent_id text, level text, owner_unit_id uuid, pillar text, confidence text
  )
  ON CONFLICT (organization_id, id) DO UPDATE
  SET code = excluded.code, title = excluded.title, description = excluded.description, cycle_id = excluded.cycle_id,
      parent_id = excluded.parent_id, level = excluded.level, owner_unit_id = excluded.owner_unit_id, pillar = excluded.pillar,
      confidence = excluded.confidence;

  IF EXISTS (
    WITH RECURSIVE ancestry(start_id, parent_id) AS (
      SELECT id, parent_id FROM public.okr_objectives WHERE organization_id = p_org AND parent_id IS NOT NULL
      UNION
      SELECT a.start_id, o.parent_id FROM ancestry AS a
      JOIN public.okr_objectives AS o ON o.organization_id = p_org AND o.id = a.parent_id
      WHERE o.parent_id IS NOT NULL
    )
    SELECT FROM ancestry WHERE start_id = parent_id
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'OKR objectives cannot contain an ancestry cycle';
  END IF;

  INSERT INTO public.okr_key_results (organization_id, id, objective_id, title, baseline, target, current, unit, kpi_id, weight)
  SELECT p_org, id, objective_id, title, baseline, target, current, unit, kpi_id, weight
  FROM jsonb_to_recordset(p_patch->'keyResults') AS r(
    id text, objective_id text, title text, baseline numeric, target numeric, current numeric, unit text, kpi_id uuid, weight numeric
  )
  ON CONFLICT (organization_id, id) DO UPDATE
  SET objective_id = excluded.objective_id, title = excluded.title, baseline = excluded.baseline,
      target = excluded.target, current = excluded.current, unit = excluded.unit, kpi_id = excluded.kpi_id, weight = excluded.weight;

  INSERT INTO public.okr_checkins (organization_id, id, objective_id, key_result_id, previous, value, confidence, note, created_at)
  SELECT p_org, id, objective_id, key_result_id, previous, value, confidence, note, created_at
  FROM jsonb_to_recordset(p_patch->'checkins') AS r(
    id text, objective_id text, key_result_id text, previous numeric, value numeric, confidence text, note text, created_at timestamptz
  );

  INSERT INTO public.okr_pillars (organization_id, name, active)
  SELECT p_org, name, active
  FROM jsonb_to_recordset(p_patch->'pillars') AS r(name text, active boolean)
  ON CONFLICT (organization_id, name) DO UPDATE SET active = excluded.active;

  RETURN public.rassan_okr_portfolio(p_org);
END;
$$;

-- Browser writes use the revision-checked transaction.
REVOKE INSERT, UPDATE, DELETE ON public.okr_cycles, public.okr_objectives, public.okr_key_results, public.okr_checkins, public.okr_pillars
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rassan_okr_portfolio(uuid), public.rassan_access_context(uuid),
  public.rassan_save_okr(uuid, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rassan_okr_portfolio(uuid), public.rassan_access_context(uuid),
  public.rassan_save_okr(uuid, text, jsonb) TO authenticated;

COMMIT;
