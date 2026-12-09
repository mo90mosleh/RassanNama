BEGIN;
SET LOCAL ROLE authenticated;
DO $$
DECLARE org uuid:='10000000-0000-4000-8000-000000000000'; a uuid:='50000000-0000-4000-8000-000000000011'; b uuid:='50000000-0000-4000-8000-000000000012'; c uuid:='50000000-0000-4000-8000-000000000013'; BEGIN
 PERFORM set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000001","session_id":"30000000-0000-4000-8000-000000000001"}',true);
 INSERT INTO public.org_units(id,organization_id,name)VALUES(a,org,'Synthetic root');INSERT INTO public.org_units(id,organization_id,name,parent_id)VALUES(b,org,'Synthetic child',a),(c,org,'Synthetic grandchild',b);
 BEGIN UPDATE public.org_units SET parent_id=c WHERE id=a;RAISE EXCEPTION 'Unit cycle accepted';EXCEPTION WHEN check_violation THEN NULL;END;
 INSERT INTO public.positions(id,organization_id,org_unit_id,title)VALUES(a,org,a,'Synthetic root role');INSERT INTO public.positions(id,organization_id,org_unit_id,title,reports_to_position_id)VALUES(b,org,a,'Synthetic child role',a),(c,org,a,'Synthetic grandchild role',b);
 BEGIN UPDATE public.positions SET reports_to_position_id=c WHERE id=a;RAISE EXCEPTION 'Position cycle accepted';EXCEPTION WHEN check_violation THEN NULL;END;
 INSERT INTO public.process_nodes(id,organization_id,kind,name,code)VALUES(a,org,'GROUP','Synthetic root group','GUARD1');INSERT INTO public.process_nodes(id,organization_id,kind,name,code,parent_id)VALUES(b,org,'GROUP','Synthetic child group','GUARD2',a),(c,org,'PROCESS','Synthetic descendant','GUARD3',b);
 BEGIN UPDATE public.process_nodes SET parent_id=c WHERE id=a;RAISE EXCEPTION 'Process cycle accepted';EXCEPTION WHEN check_violation THEN NULL;END;
 IF(SELECT parent_id FROM public.org_units WHERE id=a)IS NOT NULL OR(SELECT reports_to_position_id FROM public.positions WHERE id=a)IS NOT NULL OR(SELECT parent_id FROM public.process_nodes WHERE id=a)IS NOT NULL THEN RAISE EXCEPTION 'Rejected change was not rolled back';END IF;
END$$;
ROLLBACK;
