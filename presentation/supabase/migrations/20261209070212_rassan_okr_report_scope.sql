BEGIN;

CREATE TABLE public.okr_cycles (
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  id text NOT NULL CHECK (length(btrim(id)) BETWEEN 1 AND 180),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 180),
  status text NOT NULL CHECK (status IN ('PLANNING', 'ACTIVE', 'CLOSED')),
  start_date date NOT NULL,
  end_date date NOT NULL CHECK (end_date >= start_date),
  PRIMARY KEY (organization_id, id)
);

CREATE TABLE public.okr_objectives (
  organization_id uuid NOT NULL,
  id text NOT NULL CHECK (length(btrim(id)) BETWEEN 1 AND 180),
  code text NOT NULL,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 320),
  description text NOT NULL DEFAULT '',
  cycle_id text NOT NULL,
  parent_id text CHECK (parent_id IS DISTINCT FROM id),
  level text NOT NULL CHECK (level IN ('COMPANY', 'DEPARTMENT')),
  owner_unit_id uuid,
  pillar text NOT NULL DEFAULT '',
  confidence text NOT NULL CHECK (confidence IN ('ON_TRACK', 'AT_RISK', 'OFF_TRACK')),
  PRIMARY KEY (organization_id, id),
  UNIQUE (organization_id, cycle_id, id),
  FOREIGN KEY (organization_id, cycle_id)
    REFERENCES public.okr_cycles(organization_id, id) DEFERRABLE,
  FOREIGN KEY (organization_id, cycle_id, parent_id)
    REFERENCES public.okr_objectives(organization_id, cycle_id, id) DEFERRABLE,
  FOREIGN KEY (organization_id, owner_unit_id)
    REFERENCES public.org_units(organization_id, id),
  CHECK (level <> 'DEPARTMENT' OR owner_unit_id IS NOT NULL)
);
CREATE INDEX okr_objectives_owner_unit ON public.okr_objectives(organization_id, owner_unit_id);

CREATE TABLE public.okr_key_results (
  organization_id uuid NOT NULL,
  id text NOT NULL CHECK (length(btrim(id)) BETWEEN 1 AND 180),
  objective_id text NOT NULL,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 320),
  baseline numeric NOT NULL CHECK (baseline > '-Infinity' AND baseline < 'Infinity'),
  target numeric NOT NULL CHECK (target > '-Infinity' AND target < 'Infinity'),
  current numeric NOT NULL CHECK (current > '-Infinity' AND current < 'Infinity'),
  unit text NOT NULL DEFAULT '',
  kpi_id uuid,
  weight numeric NOT NULL CHECK (weight >= 0 AND weight < 'Infinity'),
  PRIMARY KEY (organization_id, id),
  UNIQUE (organization_id, objective_id, id),
  FOREIGN KEY (organization_id, objective_id)
    REFERENCES public.okr_objectives(organization_id, id) DEFERRABLE,
  FOREIGN KEY (organization_id, kpi_id)
    REFERENCES public.kpis(organization_id, id)
);

CREATE TABLE public.okr_checkins (
  organization_id uuid NOT NULL,
  id text NOT NULL CHECK (length(btrim(id)) BETWEEN 1 AND 180),
  objective_id text NOT NULL,
  key_result_id text NOT NULL,
  previous numeric NOT NULL CHECK (previous > '-Infinity' AND previous < 'Infinity'),
  value numeric NOT NULL CHECK (value > '-Infinity' AND value < 'Infinity'),
  confidence text NOT NULL CHECK (confidence IN ('ON_TRACK', 'AT_RISK', 'OFF_TRACK')),
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL,
  PRIMARY KEY (organization_id, id),
  FOREIGN KEY (organization_id, objective_id, key_result_id)
    REFERENCES public.okr_key_results(organization_id, objective_id, id) DEFERRABLE
);
CREATE INDEX okr_checkins_result ON public.okr_checkins(organization_id, objective_id, key_result_id);

CREATE TABLE public.okr_pillars (
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 180),
  active boolean NOT NULL,
  PRIMARY KEY (organization_id, name)
);

CREATE TABLE public.power_bi_reports (
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  id text NOT NULL CHECK (length(btrim(id)) BETWEEN 1 AND 180),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 320),
  embed text NOT NULL CHECK (embed ~* '^https://app[.]powerbi[.]com/(reportEmbed|dashboardEmbed)/?([?][^[:space:]#]+)?$'),
  guide text NOT NULL DEFAULT '' CHECK (guide = '' OR guide ~ '^https://[^[:space:]]+$'),
  area text,
  description text,
  PRIMARY KEY (organization_id, id)
);

CREATE FUNCTION portal_auth.can_read_all_okrs(p_org uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT coalesce(portal_auth.member_role(p_org) IN ('ADMIN', 'VIEWER'), false)
    OR portal_auth.position_permission(p_org, 'view_full_okr');
$$;

CREATE FUNCTION portal_auth.can_read_current_objective(p_org uuid, p_owner uuid, p_level text, p_cycle text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT FROM public.okr_cycles AS c
    WHERE c.organization_id = p_org AND c.id = p_cycle AND c.status = 'ACTIVE'
      AND (now() AT TIME ZONE 'Asia/Tehran')::date BETWEEN c.start_date AND c.end_date
  ) AND (
    coalesce(portal_auth.member_role(p_org) IN ('ADMIN', 'VIEWER'), false)
    OR portal_auth.position_permission(p_org, 'view_org_current_objectives')
    OR (p_level = 'DEPARTMENT' AND EXISTS (
      SELECT FROM public.positions AS p
      WHERE p.organization_id = p_org AND p.org_unit_id = p_owner
        AND p.id IN (SELECT portal_auth.assigned_positions(p_org))
    ))
  );
$$;

CREATE FUNCTION portal_auth.can_read_okr_objective(p_org uuid, p_objective text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT portal_auth.can_read_all_okrs(p_org) OR EXISTS (
    SELECT FROM public.okr_objectives AS o
    WHERE o.organization_id = p_org AND o.id = p_objective
      AND portal_auth.can_read_current_objective(p_org, o.owner_unit_id, o.level, o.cycle_id)
  );
$$;

CREATE FUNCTION portal_auth.can_read_okr_cycle(p_org uuid, p_cycle text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT portal_auth.can_read_all_okrs(p_org) OR EXISTS (
    SELECT FROM public.okr_objectives AS o
    WHERE o.organization_id = p_org AND o.cycle_id = p_cycle
      AND portal_auth.can_read_current_objective(p_org, o.owner_unit_id, o.level, p_cycle)
  );
$$;

CREATE FUNCTION portal_auth.can_view_power_bi(p_org uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT coalesce(portal_auth.member_role(p_org) IN ('ADMIN', 'VIEWER'), false)
    OR portal_auth.position_permission(p_org, 'view_power_bi');
$$;

REVOKE ALL ON FUNCTION portal_auth.can_read_all_okrs(uuid),
  portal_auth.can_read_current_objective(uuid, uuid, text, text), portal_auth.can_read_okr_objective(uuid, text),
  portal_auth.can_read_okr_cycle(uuid, text), portal_auth.can_view_power_bi(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION portal_auth.can_read_all_okrs(uuid), portal_auth.can_read_current_objective(uuid, uuid, text, text),
  portal_auth.can_read_okr_objective(uuid, text), portal_auth.can_read_okr_cycle(uuid, text),
  portal_auth.can_view_power_bi(uuid) TO authenticated;

DO $$
DECLARE
  table_name text;
  predicate text;
BEGIN
  FOR table_name, predicate IN SELECT * FROM (VALUES
    ('okr_cycles', 'portal_auth.can_read_okr_cycle(organization_id, id)'),
    ('okr_objectives', 'portal_auth.can_read_okr_objective(organization_id, id)'),
    ('okr_key_results', 'portal_auth.can_read_okr_objective(organization_id, objective_id)'),
    ('okr_checkins', 'portal_auth.can_read_okr_objective(organization_id, objective_id)'),
    ('okr_pillars', 'portal_auth.can_read_all_okrs(organization_id)'),
    ('power_bi_reports', 'portal_auth.can_view_power_bi(organization_id)')
  ) AS protected_tables(name, condition)
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', table_name);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated', table_name);
    EXECUTE format('CREATE POLICY rassan_read ON public.%I FOR SELECT TO authenticated USING (%s)', table_name, predicate);
    EXECUTE format('CREATE POLICY rassan_admin ON public.%I FOR ALL TO authenticated USING (portal_auth.is_admin(organization_id)) WITH CHECK (portal_auth.is_admin(organization_id))', table_name);
  END LOOP;
END;
$$;

COMMIT;
