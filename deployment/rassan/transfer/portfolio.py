"""Convert one reconciled legacy OKR portfolio into an atomic staging rehearsal."""
import argparse
import json
import os
from graphlib import TopologicalSorter
from pathlib import Path

def prepare(portfolio, apply=False):
    sections = {}
    for key in ("cycles","objectives","keyResults","checkins","pillars"):
        if key == "pillars" and key not in portfolio:
            continue
        rows = portfolio[key]
        if not isinstance(rows,list):
            raise ValueError(f"{key} must be an array")
        ids = [row["name" if key=="pillars" else "id"] for row in rows]
        if any(not isinstance(i,str) or not i.strip() for i in ids) or len(set(ids))!=len(ids):
            raise ValueError(f"Missing or duplicate identifier in {key}")
        sections[key] = dict(zip(ids,rows))
    graph = TopologicalSorter()
    for item in sections["objectives"].values():
        if item["cycleId"] not in sections["cycles"]:
            raise ValueError("Missing objective cycle")
        parent = item.get("parentId")
        if parent and (parent not in sections["objectives"] or sections["objectives"][parent]["cycleId"]!=item["cycleId"]):
            raise ValueError("Missing or incompatible parent")
        graph.add(item["id"],*([parent] if parent else []))
    list(graph.static_order())
    for item in sections["keyResults"].values():
        if item["objectiveId"] not in sections["objectives"]:
            raise ValueError("Missing key result owner")
    for item in sections["checkins"].values():
        result = sections["keyResults"].get(item["keyResultId"])
        if not result or item["objectiveId"]!=result["objectiveId"]:
            raise ValueError("Unresolved check-in")
    encoded = json.dumps(portfolio,ensure_ascii=False,allow_nan=False).replace("'","''")
    return f"""BEGIN ISOLATION LEVEL SERIALIZABLE;
SET LOCAL standard_conforming_strings=on;
CREATE TEMP TABLE transfer_portfolio(p jsonb) ON COMMIT DROP;
INSERT INTO transfer_portfolio VALUES ('{encoded}'::jsonb);
DO $$ DECLARE incoming jsonb; existing jsonb; initial jsonb;
empty CONSTANT jsonb := '{{"cycles":[],"objectives":[],"keyResults":[],"checkins":[],"pillars":[]}}';
BEGIN
 SELECT p INTO STRICT incoming FROM transfer_portfolio;
 SELECT portfolio,initial_portfolio INTO STRICT existing,initial FROM public.nama_demo_okr WHERE id=1 FOR UPDATE;
 IF EXISTS (SELECT FROM jsonb_array_elements(incoming->'objectives') o WHERE o->>'ownerUnitId' IS NOT NULL
 AND NOT EXISTS (SELECT FROM public.org_units u WHERE u.id::text=o->>'ownerUnitId'))
 OR EXISTS (SELECT FROM jsonb_array_elements(incoming->'keyResults') k WHERE k->>'kpiId' IS NOT NULL
 AND NOT EXISTS (SELECT FROM public.kpis p WHERE p.id::text=k->>'kpiId')) THEN RAISE EXCEPTION 'Missing unit or KPI'; END IF;
 IF existing=empty AND initial=empty THEN
 UPDATE public.nama_demo_okr SET portfolio=incoming,initial_portfolio=incoming WHERE id=1;
 ELSIF existing<>incoming OR initial<>incoming THEN RAISE EXCEPTION 'Existing portfolio differs'; END IF;
END $$;
SELECT jsonb_array_length(p->'objectives') objectives,jsonb_array_length(p->'keyResults') key_results,
 jsonb_array_length(p->'checkins') historical_checkins FROM transfer_portfolio;
{"COMMIT;" if apply else "ROLLBACK;"}"""

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("portfolio",type=Path)
    parser.add_argument("output",type=Path)
    parser.add_argument("--apply",action="store_true")
    args=parser.parse_args()
    sql=prepare(json.loads(args.portfolio.read_text()),args.apply)
    with open(args.output,"x",opener=lambda path,flags: os.open(path,flags,0o600)) as file:
        file.write(sql)
