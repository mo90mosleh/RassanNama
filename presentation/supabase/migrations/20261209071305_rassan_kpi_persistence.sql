BEGIN;

-- Keep legacy author references and support new entries from Supabase Auth.
ALTER TABLE public.kpi_measurements
  ALTER COLUMN recorded_by DROP NOT NULL,
  ADD COLUMN auth_recorded_by uuid REFERENCES auth.users(id),
  ADD CONSTRAINT kpi_measurements_has_author CHECK (num_nonnulls(recorded_by, auth_recorded_by) >= 1),
  ADD CONSTRAINT kpi_measurements_organization_measurement_kpi UNIQUE (organization_id, id, kpi_id);

CREATE TABLE public.kpi_measurement_revisions (
  organization_id uuid NOT NULL,
  measurement_id uuid NOT NULL,
  kpi_id uuid NOT NULL,
  id uuid NOT NULL,
  value numeric NOT NULL,
  note text,
  recorded_by uuid,
  auth_recorded_by uuid REFERENCES auth.users(id),
  saved_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, recorded_by) REFERENCES public.users(organization_id, id),
  FOREIGN KEY (organization_id, measurement_id, kpi_id)
    REFERENCES public.kpi_measurements(organization_id, id, kpi_id) ON DELETE RESTRICT,
  CHECK (num_nonnulls(recorded_by, auth_recorded_by) >= 1)
);
CREATE INDEX kpi_measurement_revision_series ON public.kpi_measurement_revisions(organization_id, measurement_id, saved_at);

CREATE TABLE public.kpi_dashboard_cards (
  organization_id uuid NOT NULL,
  id text NOT NULL CHECK (length(btrim(id)) BETWEEN 1 AND 180),
  kpi_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('line', 'bar', 'pie')),
  theme text CHECK (theme IN ('ocean', 'forest', 'sunset')),
  labels boolean NOT NULL DEFAULT true,
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, kpi_id) REFERENCES public.kpis(organization_id, id)
);

ALTER TABLE public.kpi_measurement_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kpi_dashboard_cards ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kpi_measurement_revisions, public.kpi_dashboard_cards FROM PUBLIC, anon, authenticated;
GRANT SELECT (organization_id, measurement_id, kpi_id, id, value, note, saved_at)
  ON public.kpi_measurement_revisions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.kpi_dashboard_cards TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.kpi_measurements FROM PUBLIC, anon, authenticated;

CREATE POLICY rassan_read_measurement_revisions ON public.kpi_measurement_revisions
  FOR SELECT TO authenticated USING (portal_auth.can_read_kpi(organization_id, kpi_id));
CREATE POLICY rassan_read_dashboard_cards ON public.kpi_dashboard_cards
  FOR SELECT TO authenticated USING (portal_auth.can_read_kpi(organization_id, kpi_id));
CREATE POLICY rassan_admin_dashboard_cards ON public.kpi_dashboard_cards
  FOR ALL TO authenticated USING (portal_auth.is_admin(organization_id)) WITH CHECK (portal_auth.is_admin(organization_id));

CREATE FUNCTION public.rassan_kpi_series(p_org uuid)
RETURNS TABLE (measurement_id uuid, kpi_id uuid, period_start date, period_end date, actual_value numeric, note text, created_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT m.id AS measurement_id, m.kpi_id, m.period_start, m.period_end, r.value AS actual_value, r.note, r.saved_at AS created_at
  FROM public.kpi_measurements AS m
  JOIN public.kpi_measurement_revisions AS r ON r.organization_id = m.organization_id AND r.measurement_id = m.id
  WHERE m.organization_id = p_org
  UNION ALL
  SELECT m.id, m.kpi_id, m.period_start, m.period_end, m.actual_value, m.note, m.created_at
  FROM public.kpi_measurements AS m
  WHERE m.organization_id = p_org AND NOT EXISTS (
    SELECT FROM public.kpi_measurement_revisions AS r WHERE r.organization_id = m.organization_id AND r.measurement_id = m.id
  )
  ORDER BY created_at, measurement_id;
$$;

CREATE FUNCTION public.rassan_register_kpi_value(p_org uuid, p_kpi uuid, p_date date, p_value numeric, p_note text, p_request uuid)
RETURNS void LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  previous public.kpi_measurements%ROWTYPE;
  replay public.kpi_measurement_revisions%ROWTYPE;
  measurement uuid;
  actor uuid := auth.uid();
  entry_note text := coalesce(btrim(p_note), '');
BEGIN
  IF NOT portal_auth.is_admin(p_org) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'KPI registration requires an active administrator';
  END IF;
  IF p_request IS NULL OR p_date IS NULL OR p_value IS NULL OR NOT (p_value > '-Infinity' AND p_value < 'Infinity')
    OR length(entry_note) > 4000 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid KPI measurement';
  END IF;
  IF NOT EXISTS (SELECT FROM public.kpis WHERE organization_id = p_org AND id = p_kpi) THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'KPI not found in the organization';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('rassan-kpi:' || p_org::text || ':' || p_kpi::text || ':' || p_date::text, 0));
  SELECT * INTO replay FROM public.kpi_measurement_revisions WHERE organization_id = p_org AND id = p_request;
  IF FOUND THEN
    IF replay.kpi_id = p_kpi AND replay.value = p_value AND replay.note = entry_note
      AND replay.auth_recorded_by = actor AND EXISTS (
        SELECT FROM public.kpi_measurements WHERE organization_id = p_org AND id = replay.measurement_id
          AND period_start = p_date AND period_end = p_date
      )
    THEN RETURN;
    END IF;
    RAISE EXCEPTION USING ERRCODE = '23505', MESSAGE = 'Measurement request id is already in use';
  END IF;

  SELECT * INTO previous FROM public.kpi_measurements
  WHERE organization_id = p_org AND kpi_id = p_kpi AND period_start = p_date AND period_end = p_date;

  IF FOUND THEN
    measurement := previous.id;
    IF NOT EXISTS (
      SELECT FROM public.kpi_measurement_revisions WHERE organization_id = p_org AND measurement_id = measurement
    ) THEN
      INSERT INTO public.kpi_measurement_revisions
        (organization_id, measurement_id, kpi_id, id, value, note, recorded_by, auth_recorded_by, saved_at)
      VALUES (p_org, measurement, p_kpi, gen_random_uuid(), previous.actual_value, previous.note,
              previous.recorded_by, previous.auth_recorded_by, previous.created_at);
    END IF;
    UPDATE public.kpi_measurements SET actual_value = p_value, note = entry_note, auth_recorded_by = actor
      WHERE organization_id = p_org AND id = measurement;
  ELSE
    INSERT INTO public.kpi_measurements (organization_id, kpi_id, period_start, period_end, actual_value, note, auth_recorded_by)
    VALUES (p_org, p_kpi, p_date, p_date, p_value, entry_note, actor)
    RETURNING id INTO measurement;
  END IF;

  INSERT INTO public.kpi_measurement_revisions
    (organization_id, measurement_id, kpi_id, id, value, note, auth_recorded_by)
  VALUES (p_org, measurement, p_kpi, p_request, p_value, entry_note, actor);
END;
$$;

REVOKE ALL ON FUNCTION public.rassan_kpi_series(uuid), public.rassan_register_kpi_value(uuid, uuid, date, numeric, text, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rassan_kpi_series(uuid), public.rassan_register_kpi_value(uuid, uuid, date, numeric, text, uuid)
  TO authenticated;

COMMIT;
