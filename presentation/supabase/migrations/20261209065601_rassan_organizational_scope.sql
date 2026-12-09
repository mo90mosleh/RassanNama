BEGIN;

CREATE TABLE public.position_visibility_permissions (
  organization_id uuid NOT NULL,
  position_id uuid NOT NULL,
  permission text NOT NULL CHECK (permission IN (
    'view_all_processes', 'view_all_kpis', 'view_full_okr',
    'view_power_bi', 'view_org_current_objectives'
  )),
  PRIMARY KEY (organization_id, position_id, permission),
  FOREIGN KEY (organization_id, position_id)
    REFERENCES public.positions(organization_id, id) ON DELETE CASCADE
);

CREATE TABLE public.position_process_access (
  organization_id uuid NOT NULL,
  position_id uuid NOT NULL,
  process_id uuid NOT NULL,
  PRIMARY KEY (organization_id, position_id, process_id),
  FOREIGN KEY (organization_id, position_id)
    REFERENCES public.positions(organization_id, id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id, process_id)
    REFERENCES public.process_nodes(organization_id, id) ON DELETE CASCADE
);

CREATE FUNCTION portal_auth.assigned_positions(p_org uuid)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT a.position_id
  FROM public.portal_memberships AS m
  JOIN public.assignments AS a
    ON a.organization_id = m.organization_id AND a.person_id = m.person_id
  WHERE m.organization_id = p_org
    AND m.user_id = (SELECT auth.uid())
    AND portal_auth.member_role(p_org) = 'EMPLOYEE';
$$;

CREATE FUNCTION portal_auth.position_permission(p_org uuid, p_permission text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT FROM public.position_visibility_permissions AS g
    WHERE g.organization_id = p_org AND g.permission = p_permission
      AND g.position_id IN (SELECT portal_auth.assigned_positions(p_org))
  );
$$;

CREATE FUNCTION portal_auth.can_read_process(p_org uuid, p_process uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT CASE portal_auth.member_role(p_org)
    WHEN 'ADMIN' THEN true
    WHEN 'VIEWER' THEN true
    WHEN 'EMPLOYEE' THEN portal_auth.position_permission(p_org, 'view_all_processes') OR EXISTS (
      WITH RECURSIVE assigned AS (
        SELECT portal_auth.assigned_positions(p_org) AS position_id
      ), direct AS (
        SELECT g.process_id
        FROM public.position_process_access AS g JOIN assigned AS a USING (position_id)
        WHERE g.organization_id = p_org
        UNION
        SELECT r.process_id FROM public.raci_rows AS r
        JOIN assigned AS a ON r.role_label_or_position_id = a.position_id::text
        WHERE r.organization_id = p_org
        UNION
        SELECT d.process_id FROM public.authority_rows AS d
        JOIN assigned AS a ON d.role_label_or_position_id = a.position_id::text
        WHERE d.organization_id = p_org
      ), visible(id) AS (
        SELECT d.process_id FROM direct AS d
        UNION
        SELECT n.parent_id FROM public.process_nodes AS n JOIN visible AS v ON v.id = n.id
        WHERE n.organization_id = p_org AND n.parent_id IS NOT NULL
      )
      SELECT FROM visible AS v WHERE v.id = p_process
    )
    ELSE false
  END;
$$;

CREATE FUNCTION portal_auth.can_read_kpi(p_org uuid, p_kpi uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT CASE portal_auth.member_role(p_org)
    WHEN 'ADMIN' THEN true
    WHEN 'VIEWER' THEN true
    WHEN 'EMPLOYEE' THEN portal_auth.position_permission(p_org, 'view_all_kpis') OR EXISTS (
      SELECT FROM public.kpi_org_links AS g
      WHERE g.organization_id = p_org AND g.kpi_id = p_kpi
        AND g.position_id IN (SELECT portal_auth.assigned_positions(p_org))
    )
    ELSE false
  END;
$$;

REVOKE ALL ON FUNCTION portal_auth.assigned_positions(uuid),
  portal_auth.position_permission(uuid, text), portal_auth.can_read_process(uuid, uuid),
  portal_auth.can_read_kpi(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION portal_auth.can_read_process(uuid, uuid),
  portal_auth.can_read_kpi(uuid, uuid) TO authenticated;

-- Replace legacy permissive policies only on these organizational tables.
-- The existing Render capability and Pages snapshot must be removed at cutover.
DO $$
DECLARE
  table_name text;
  policy_name text;
  column_names text;
  predicate text;
BEGIN
  FOR table_name, predicate IN
    SELECT * FROM (VALUES
      ('organizations', 'portal_auth.member_role(id) IS NOT NULL'),
      ('org_units', 'portal_auth.member_role(organization_id) IS NOT NULL'),
      ('positions', 'portal_auth.member_role(organization_id) IS NOT NULL'),
      ('persons', 'portal_auth.member_role(organization_id) IS NOT NULL'),
      ('assignments', 'portal_auth.member_role(organization_id) IS NOT NULL'),
      ('process_nodes', 'portal_auth.can_read_process(organization_id, id)'),
      ('process_profiles', 'portal_auth.can_read_process(organization_id, process_id)'),
      ('process_models', 'portal_auth.can_read_process(organization_id, process_id)'),
      ('bpms_references', 'portal_auth.can_read_process(organization_id, process_id)'),
      ('documents', 'portal_auth.can_read_process(organization_id, process_id)'),
      ('raci_rows', 'portal_auth.can_read_process(organization_id, process_id)'),
      ('authority_rows', 'portal_auth.can_read_process(organization_id, process_id)'),
      ('process_training_videos', 'portal_auth.can_read_process(organization_id, process_id)'),
      ('process_relations', 'portal_auth.can_read_process(organization_id, source_process_id) AND portal_auth.can_read_process(organization_id, target_process_id)'),
      ('kpis', 'portal_auth.can_read_kpi(organization_id, id)'),
      ('kpi_org_links', 'portal_auth.can_read_kpi(organization_id, kpi_id)'),
      ('kpi_data_requirements', 'portal_auth.can_read_kpi(organization_id, kpi_id)'),
      ('kpi_measurements', 'portal_auth.can_read_kpi(organization_id, kpi_id)'),
      ('process_kpis', 'portal_auth.can_read_kpi(organization_id, kpi_id) AND portal_auth.can_read_process(organization_id, process_id)'),
      ('position_visibility_permissions', 'portal_auth.is_admin(organization_id)'),
      ('position_process_access', 'portal_auth.is_admin(organization_id)')
    ) AS organization_tables(name, condition)
  LOOP
    FOR policy_name IN SELECT p.policyname FROM pg_policies AS p
      WHERE p.schemaname = 'public' AND p.tablename = table_name
    LOOP
      EXECUTE format('DROP POLICY %I ON public.%I', policy_name, table_name);
    END LOOP;

    SELECT string_agg(quote_ident(a.attname), ', ' ORDER BY a.attnum)
      INTO column_names FROM pg_attribute AS a
      WHERE a.attrelid = format('public.%I', table_name)::regclass AND a.attnum > 0 AND NOT a.attisdropped;
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', table_name);
    EXECUTE format('REVOKE ALL (%s) ON TABLE public.%I FROM PUBLIC, anon, authenticated', column_names, table_name);
    EXECUTE format('CREATE POLICY rassan_read ON public.%I FOR SELECT TO authenticated USING (%s)', table_name, predicate);

    IF table_name <> 'organizations' THEN
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated', table_name);
      EXECUTE format('CREATE POLICY rassan_admin ON public.%I FOR ALL TO authenticated USING (portal_auth.is_admin(organization_id)) WITH CHECK (portal_auth.is_admin(organization_id))', table_name);
    END IF;
  END LOOP;
END;
$$;

-- The deployment capability is an internal secret, including for browser Admins.
GRANT SELECT (id, name, display_name, primary_color, logo_path, logo_data_url)
  ON public.organizations TO authenticated;
GRANT UPDATE (name, display_name, primary_color, logo_path, logo_data_url)
  ON public.organizations TO authenticated;
CREATE POLICY rassan_admin_brand ON public.organizations
  FOR UPDATE TO authenticated USING (portal_auth.is_admin(id)) WITH CHECK (portal_auth.is_admin(id));

COMMIT;
