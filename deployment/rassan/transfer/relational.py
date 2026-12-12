"""Generate a private PostgreSQL rehearsal from table-keyed JSON arrays. Default rolls back."""
import argparse
import json
import os
import re
import uuid
from pathlib import Path
from graphlib import TopologicalSorter

TABLES = """organizations org_units positions persons assignments process_nodes process_profiles process_models
process_relations bpms_references documents raci_rows authority_rows kpis process_kpis kpi_org_links
kpi_data_requirements kpi_measurements process_training_videos""".split()
PARENTS = {"organization_id":"organizations","org_unit_id":"org_units","owner_org_unit_id":"org_units",
           "person_id":"persons","owner_person_id":"persons","position_id":"positions",
           "reports_to_position_id":"positions","process_id":"process_nodes","kpi_id":"kpis",
           "source_process_id":"process_nodes","target_process_id":"process_nodes"}
def identity(table, value, namespace):
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{table} requires a stable nonempty identifier")
    try:
        return str(uuid.UUID(value))
    except ValueError:
        return str(uuid.uuid5(namespace, table + ":" + value))

def prepare(data, namespace):
    rows, order, counts = {}, TopologicalSorter(), {}
    for table, records in data.items():
        if table not in TABLES or not isinstance(records,list):
            raise ValueError(f"Unmapped collection {table}")
        counts[table] = dict(input=len(records), duplicates=0)
        for record in records:
            row = dict(record)
            if any(not re.fullmatch(r"[a-z][a-z0-9_]*", key) for key in row):
                raise ValueError(f"Invalid column in {table}")
            row["id"] = identity(table,row["id"],namespace)
            key = table,row["id"]
            for field, parent in {**PARENTS, "parent_id":table}.items():
                if row.get(field) is not None:
                    row[field] = identity(parent,row[field],namespace)
                    order.add(key,(parent,row[field]))
            role = row.get("role_label_or_position_id")
            if role and table in ("raci_rows","authority_rows"):
                # Legacy text can be either a position key or a free-form role.
                if any(p["id"] == role for p in data.get("positions",[])):
                    row["role_label_or_position_id"] = identity("positions",role,namespace)
            if key in rows:
                if rows[key] != row:
                    raise ValueError(f"Divergent duplicate in {table}")
                counts[table]["duplicates"] += 1
            rows[key] = row
            order.add(key)
    return [(key[0],rows[key]) for key in order.static_order() if key in rows],counts

def sql(data, namespace, apply):
    rows, counts = prepare(data,namespace)
    # The catalog rejects every unknown column. Existing IDs must match every supplied field.
    statements = ["BEGIN ISOLATION LEVEL SERIALIZABLE;", "SET LOCAL standard_conforming_strings=on;",
                  "CREATE TEMP TABLE transfer_counts(t text, outcome text) ON COMMIT DROP;"]
    for table,row in rows:
        payload = json.dumps(row,ensure_ascii=False).replace("'","''")
        columns = ", ".join('"'+key+'"' for key in row)
        # Keep payload outside executable PL/pgSQL and dollar-quoted function bodies.
        statements.extend([f"SELECT set_config('rassan.transfer_row','{payload}',true) IS NOT NULL;",
            f"""DO $$ DECLARE src jsonb := current_setting('rassan.transfer_row')::jsonb;
              saved jsonb; incoming jsonb; BEGIN
              SELECT to_jsonb(x) INTO incoming FROM jsonb_populate_record(null::public.{table},src) x;
              IF EXISTS(SELECT FROM jsonb_object_keys(src) k WHERE NOT incoming ? k) THEN
                RAISE EXCEPTION 'Unmapped field in {table}'; END IF;
              SELECT to_jsonb(x) INTO saved FROM public.{table} x WHERE id=(src->>'id')::uuid;
              IF saved IS NULL THEN
                INSERT INTO public.{table} ({columns}) SELECT {columns} FROM jsonb_populate_record(null::public.{table},src);
                INSERT INTO transfer_counts VALUES ('{table}','inserted');
              ELSIF EXISTS(SELECT FROM jsonb_object_keys(src) k WHERE saved->k IS DISTINCT FROM incoming->k) THEN
                RAISE EXCEPTION 'Conflicting target row in {table}';
              ELSE INSERT INTO transfer_counts VALUES ('{table}','identical'); END IF;
            END $$;"""])
    statements += ["SELECT t,outcome,count(*) FROM transfer_counts GROUP BY t,outcome ORDER BY t,outcome;",
                   "COMMIT;" if apply else "ROLLBACK;"]
    return "\n".join(statements), counts

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export",type=Path)
    parser.add_argument("output",type=Path,help="New private SQL file, contains exported records")
    parser.add_argument("--namespace",required=True,type=uuid.UUID,help="Stable private deployment namespace")
    parser.add_argument("--apply",action="store_true",help="Emit COMMIT for authorized private staging")
    args = parser.parse_args()
    statements, counts = sql(json.loads(args.export.read_text(),parse_float=str),args.namespace,args.apply)
    with open(args.output,"x",opener=lambda path,flags: os.open(path,flags,0o600)) as output:
        output.write(statements)
    print(json.dumps(counts,sort_keys=True))
