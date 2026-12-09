BEGIN;
CREATE OR REPLACE FUNCTION portal_auth.guard_hierarchy() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE parent_column text; parent uuid; cyclic boolean; BEGIN
 IF TG_TABLE_SCHEMA<>'public' OR TG_TABLE_NAME NOT IN('org_units','positions','process_nodes') THEN RAISE EXCEPTION 'Unsupported hierarchy' USING ERRCODE='22023';END IF;
 parent_column:=CASE WHEN TG_TABLE_NAME='positions' THEN 'reports_to_position_id' ELSE 'parent_id' END;
 parent:=nullif(to_jsonb(NEW)->>parent_column,'')::uuid;
 PERFORM pg_advisory_xact_lock(hashtextextended('rassan-hierarchy:'||TG_TABLE_NAME||':'||NEW.organization_id::text,0));
 IF parent IS NOT NULL THEN
  EXECUTE format('WITH RECURSIVE ancestors AS (SELECT id,%1$I AS parent FROM public.%2$I WHERE organization_id=$1 AND id=$2 UNION SELECT n.id,n.%1$I FROM public.%2$I n JOIN ancestors a ON n.id=a.parent WHERE n.organization_id=$1) SELECT EXISTS(SELECT 1 FROM ancestors WHERE id=$3)',parent_column,TG_TABLE_NAME) INTO cyclic USING NEW.organization_id,parent,NEW.id;
  IF parent=NEW.id OR cyclic THEN RAISE EXCEPTION 'Hierarchy cycle is not allowed' USING ERRCODE='23514';END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION portal_auth.guard_hierarchy() FROM PUBLIC,anon,authenticated;
DO $$DECLARE relation text;column_name text;BEGIN
 FOREACH relation IN ARRAY ARRAY['org_units','positions','process_nodes'] LOOP
  column_name:=CASE WHEN relation='positions' THEN 'reports_to_position_id' ELSE 'parent_id' END;
  EXECUTE format('DROP TRIGGER IF EXISTS rassan_hierarchy_guard ON public.%I',relation);
  EXECUTE format('CREATE TRIGGER rassan_hierarchy_guard BEFORE INSERT OR UPDATE OF %I,organization_id ON public.%I FOR EACH ROW EXECUTE FUNCTION portal_auth.guard_hierarchy()',column_name,relation);
 END LOOP;
END $$;
COMMIT;
