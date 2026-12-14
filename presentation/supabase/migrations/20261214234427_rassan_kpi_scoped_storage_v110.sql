-- Rassan-only. Apply only after the 1.0.2 prerequisites on an isolated rehearsal.
begin;
create schema rassan_kpi_v110;
revoke all on schema rassan_kpi_v110 from public,anon,authenticated;
grant usage on schema rassan_kpi_v110 to authenticated;
create table rassan_kpi_v110.kpi_jalali_months_v3 (
  ordinal integer primary key,
  start_day date not null unique
);
alter table rassan_kpi_v110.kpi_jalali_months_v3 enable row level security;
revoke all on rassan_kpi_v110.kpi_jalali_months_v3 from public,anon,authenticated;

-- The compact month-length string below is pinned to the same Persian calendar
-- that the application uses. 1 = 31 days, 0 = 30 days, 9 = 29 days.
-- 1200/01/01 through the 1701/01/01 exclusive-end sentinel.
with lengths as (select value, n from regexp_split_to_table(
  '111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000009' ||
  '111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009' ||
  '111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009' ||
  '111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009' ||
  '111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009' ||
  '111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000' ||
  '111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009' ||
  '111111000009111111000000111111000009111111000009111111000009111111000009111111000000111111000009111111000009111111000009' ||
  '111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009' ||
  '111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009' ||
  '111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000009111111000000' ||
  '111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009' ||
  '111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000' ||
  '111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009' ||
  '111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009' ||
  '111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009' ||
  '111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009' ||
  '111111000000111111000009111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000' ||
  '111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009' ||
  '111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000' ||
  '111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000009111111000000111111000009' ||
  '111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009' ||
  '111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009' ||
  '111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009' ||
  '111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000' ||
  '111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009' ||
  '111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000' ||
  '111111000009111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009' ||
  '111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009' ||
  '111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009' ||
  '111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009' ||
  '111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000' ||
  '111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009' ||
  '111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000009' ||
  '111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009' ||
  '111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009' ||
  '111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009' ||
  '111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009' ||
  '111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000' ||
  '111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009' ||
  '111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009' ||
  '111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009' ||
  '111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009' ||
  '111111000000111111000009111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000' ||
  '111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009' ||
  '111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000' ||
  '111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000009111111000000111111000009' ||
  '111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009' ||
  '111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009' ||
  '111111000009111111000009111111000000111111000009111111000009111111000009111111000000111111000009111111000009111111000009' ||
  '111111000009', '') with ordinality as split(value,n)),
starts as (select 0 as n,0 as days union all select n::integer,
  sum(case value when '1' then 31 when '0' then 30 else 29 end) over(order by n)::integer from lengths)
insert into rassan_kpi_v110.kpi_jalali_months_v3
select n,date '1821-03-21'+days from starts;
do $$begin
  if (select count(*) from rassan_kpi_v110.kpi_jalali_months_v3)<>6013
    or (select start_day from rassan_kpi_v110.kpi_jalali_months_v3 where ordinal=6012)<>date '2322-03-21'
  then raise exception 'Invalid Persian calendar block'; end if;
end $$;

create function rassan_kpi_v110.kpi_period_v3(p_day date,p_frequency text)
returns table(period_start date,period_end date)
language plpgsql stable set search_path='' as $$
declare m integer; n integer; stride integer; start_value date; next_value date;
begin
  if p_day is null or not isfinite(p_day) or p_day < date '0001-01-08' or p_day > date '9999-12-24'
  then raise exception 'Invalid KPI measurement date' using errcode='22023'; end if;
  if p_frequency='روزانه' then return query select p_day,p_day; return; end if;
  if p_frequency='هفتگی' then
    start_value := p_day - ((extract(dow from p_day)::integer+1)%7);
    return query select start_value,start_value+6; return;
  end if;
  stride := case p_frequency when 'ماهانه' then 1 when 'فصلی' then 3 when 'سالانه' then 12 else null end;
  if stride is null then raise exception 'KPI requires a supported reporting frequency' using errcode='22023'; end if;
  select ordinal into m from rassan_kpi_v110.kpi_jalali_months_v3 where start_day<=p_day order by start_day desc limit 1;
  if m is null or m>=6012 then raise exception 'Date outside supported Persian calendar' using errcode='22023'; end if;
  n := (m/stride)*stride;
  select start_day into start_value from rassan_kpi_v110.kpi_jalali_months_v3 where ordinal=n;
  select start_day into next_value from rassan_kpi_v110.kpi_jalali_months_v3 where ordinal=n+stride;
  return query select start_value,next_value-1;
end $$;
revoke all on function rassan_kpi_v110.kpi_period_v3(date,text) from public,anon,authenticated;

create table rassan_kpi_v110.readings (
  org uuid not null,
  kpi_id uuid not null,
  subject_id text not null,
  kind text not null check (kind in ('ACTUAL','TARGET')),
  period_start date not null,
  period_end date not null check (period_end >= period_start),
  revision integer not null check (revision > 0),
  value numeric not null check (abs(value) <= 1e100),
  note text check (length(note) <= 300),
  direction text,
  saved_at timestamptz not null default clock_timestamp(),
  saved_by uuid not null,
  check ((kind='ACTUAL' and direction is null) or
         (kind='TARGET' and direction is not null and direction in ('HIGHER','LOWER'))),
  foreign key (org,kpi_id) references public.kpis(organization_id,id) on delete restrict,
  primary key (org,kpi_id,subject_id,kind,period_start,period_end,revision)
);
create table rassan_kpi_v110.layouts (
  org uuid not null,
  account uuid not null,
  revision integer not null check (revision>0),
  widgets jsonb not null,
  primary key (org,account)
);
alter table rassan_kpi_v110.readings enable row level security;
alter table rassan_kpi_v110.layouts enable row level security;
revoke all on rassan_kpi_v110.readings, rassan_kpi_v110.layouts from public,anon,authenticated;

-- A Viewer never receives person-level subjects. An employee receives only
-- their own subject; all base KPI access still follows the existing role policy.
create function rassan_kpi_v110.subjects(p_org uuid,p_kpi uuid default null)
returns table(kpi_id uuid,subject_id text,level text,subject_org_id uuid,person_id uuid,active boolean,may_record_actual boolean,
              frequency text,direction text)
language sql stable security definer set search_path='' as $$
  with member as materialized (
    select portal_auth.member_role(p_org) as role, auth.uid() as user_id
  ), links as materialized (
    select distinct k.id,k.frequency,k.preferred_direction,l.position_id,l.org_unit_id,m.role,m.user_id
    from member m join public.kpis k on k.organization_id=p_org
    join public.kpi_org_links l on l.organization_id=k.organization_id and l.kpi_id=k.id
    where m.role is not null and (p_kpi is null or k.id=p_kpi)
      and portal_auth.can_read_kpi(p_org,k.id)
  )
  select l.id,l.org_unit_id::text||'::'||l.id::text,'DEPARTMENT',l.org_unit_id,null::uuid,true,l.role='ADMIN',
         l.frequency,l.preferred_direction
  from links l where l.org_unit_id is not null and l.position_id is null
  union all
  select l.id,l.position_id::text||'::'||l.id::text,'POSITION',l.position_id,null::uuid,true,l.role='ADMIN',
         l.frequency,l.preferred_direction
  from links l where l.position_id is not null and l.org_unit_id is null and (
    l.role in ('ADMIN','VIEWER') or l.position_id in (select portal_auth.assigned_positions(p_org))
  )
  union all
  select distinct l.id,l.position_id::text||':'||a.person_id::text||':'||l.id::text,'POSITION',l.position_id,a.person_id,true,l.role='ADMIN',
         l.frequency,l.preferred_direction
  from links l join public.assignments a on a.organization_id=p_org and a.position_id=l.position_id
  where l.org_unit_id is null and (l.role='ADMIN' or
    (l.role='EMPLOYEE' and exists(select from public.portal_memberships m
      where m.organization_id=p_org and m.user_id=l.user_id and m.person_id=a.person_id)));
$$;
revoke all on function rassan_kpi_v110.subjects(uuid,uuid) from public,anon,authenticated;

create function rassan_kpi_v110.read_workspace(p_org uuid,p_kpi uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 with s as materialized (select * from rassan_kpi_v110.subjects(p_org,p_kpi)),
 periods as (
   select r.kpi_id,r.subject_id,r.kind,r.period_start as start,r.period_end as "end",
     max(r.revision) as revision,
     jsonb_agg(jsonb_build_object('revision',r.revision,'value',r.value,'note',r.note,
                                  'direction',r.direction,'saved_at',r.saved_at) order by r.revision) as revisions
   from rassan_kpi_v110.readings r join s using(kpi_id,subject_id) where r.org=p_org
   group by r.kpi_id,r.subject_id,r.kind,r.period_start,r.period_end
 ), layout as (
   select l.revision,l.widgets from rassan_kpi_v110.layouts l
   where l.org=p_org and l.account=auth.uid() and p_kpi is null
 )
 select jsonb_build_object(
   'subjects',coalesce((select jsonb_agg(to_jsonb(s)-'frequency'-'direction') from s),'[]'::jsonb),
   'periods',coalesce((select jsonb_agg(p order by p.start,p.kpi_id,p.subject_id,p.kind) from periods p),'[]'::jsonb),
   'widgets',coalesce((select jsonb_agg(w order by ord) from layout
     cross join lateral jsonb_array_elements(widgets) with ordinality as x(w,ord)
     where exists(select from s where subject_id=w->>'a')
      and (nullif(w->>'b','') is null or exists(select from s where subject_id=w->>'b'))),'[]'::jsonb),
   'layout_revision',coalesce((select revision from layout),0)
 )
 where auth.uid() is not null and portal_auth.member_role(p_org) is not null;
$$;
create function rassan_kpi_v110.write_reading(
  p_org uuid,p_kpi uuid,p_subject text,p_date date,p_value numeric,p_expected integer,p_kind text,p_note text
) returns integer language plpgsql security definer set search_path='' as $$
declare s record; b record; current_revision integer;
begin
  if auth.uid() is null or not portal_auth.is_admin(p_org) then
    raise exception 'Rassan administrator required' using errcode='42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('rassan-kpi-v110:'||p_org::text,0));
  select * into s from rassan_kpi_v110.subjects(p_org,p_kpi) where subject_id=p_subject;
  if not found or p_value is null or not (abs(p_value)<=1e100) or
      p_expected is null or p_expected<0 or p_expected>=2147483647 or
      p_kind is null or p_kind not in ('ACTUAL','TARGET') or length(p_note)>300 then
    raise exception 'Invalid KPI reading' using errcode='22023';
  end if;
  if p_kind='ACTUAL' and p_date>(statement_timestamp() at time zone 'Asia/Tehran')::date then
    raise exception 'Actual date is in the future' using errcode='22023';
  end if;
  if p_kind='TARGET' and (s.direction is null or s.direction not in ('HIGHER','LOWER')) then
    raise exception 'KPI requires a preferred direction' using errcode='22023';
  end if;
  select * into b from rassan_kpi_v110.kpi_period_v3(p_date,s.frequency);
  select coalesce(max(r.revision),0) into current_revision
  from rassan_kpi_v110.readings r
  where (r.org,r.kpi_id,r.subject_id,r.kind,r.period_start,r.period_end)
      =(p_org,p_kpi,p_subject,p_kind,b.period_start,b.period_end);
  if p_expected<>current_revision then
    raise exception 'KPI revision changed' using errcode='40001';
  end if;
  if exists(select from rassan_kpi_v110.readings r
    where (r.org,r.kpi_id,r.subject_id,r.kind)=(p_org,p_kpi,p_subject,p_kind)
      and daterange(r.period_start,r.period_end,'[]') && daterange(b.period_start,b.period_end,'[]')
      and (r.period_start,r.period_end)<>(b.period_start,b.period_end)) then
    raise exception 'KPI period overlaps existing history' using errcode='22023';
  end if;
  insert into rassan_kpi_v110.readings(org,kpi_id,subject_id,kind,period_start,
    period_end,revision,value,note,direction,saved_by)
  values(p_org,p_kpi,p_subject,p_kind,b.period_start,b.period_end,current_revision+1,
    p_value,p_note,case when p_kind='TARGET' then s.direction end,auth.uid());
  return current_revision+1;
end $$;
create function rassan_kpi_v110.import_readings(p_org uuid,p_rows jsonb) returns integer
language plpgsql security invoker set search_path='' as $$
declare r record;
begin
  if not portal_auth.is_admin(p_org) then raise exception 'Rassan administrator required' using errcode='42501'; end if;
  if p_rows is null or jsonb_typeof(p_rows)<>'array' then raise exception 'Invalid import' using errcode='22023'; end if;
  if jsonb_array_length(p_rows) not between 1 and 5000 then raise exception 'Invalid import size' using errcode='22023'; end if;
  for r in select * from jsonb_to_recordset(p_rows) x(kpi_id uuid,subject_id text,date date,value numeric,note text)
  loop
    perform rassan_kpi_v110.write_reading(p_org,r.kpi_id,r.subject_id,r.date,r.value,0,'ACTUAL',r.note);
  end loop;
  return jsonb_array_length(p_rows);
end $$;

create function rassan_kpi_v110.save_layout(p_org uuid,p_widgets jsonb,p_expected integer) returns integer
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); version integer;
begin
  if actor is null or portal_auth.member_role(p_org) is null then raise exception 'Rassan account required' using errcode='42501'; end if;
  if jsonb_typeof(p_widgets) is distinct from 'array' or p_expected is null or p_expected<0 or p_expected>=2147483647
    or pg_column_size(p_widgets)>65536 then raise exception 'Invalid layout' using errcode='22023'; end if;
  if jsonb_array_length(p_widgets)>60 or jsonb_array_length(p_widgets)<>(select count(distinct w->>'id') from jsonb_array_elements(p_widgets) w)
    or exists (
      with s as materialized (select subject_id from rassan_kpi_v110.subjects(p_org,null))
      select from jsonb_array_elements(p_widgets) w where
         jsonb_typeof(w)<>'object' or length(w->>'id') not between 1 and 80 or
         coalesce(w->>'family','') not in ('line','bar','combo','card','gauge') or
         coalesce(w->>'target','') not in ('none','period','manual','kr') or
         (w->>'target'='manual' and jsonb_typeof(w->'manual') is distinct from 'number') or
         (w->>'family'='combo' and nullif(w->>'b','') is null) or
         not exists(select from s where subject_id=w->>'a') or
         (nullif(w->>'b','') is not null and not exists(select from s where subject_id=w->>'b'))
    ) then raise exception 'Invalid scoped widgets' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('rassan-kpi-layout:'||p_org::text||':'||actor::text,0));
  select revision into version from rassan_kpi_v110.layouts where org=p_org and account=actor;
  if p_expected<>coalesce(version,0) then raise exception 'KPI layout changed' using errcode='40001'; end if;
  insert into rassan_kpi_v110.layouts values(p_org,actor,p_expected+1,p_widgets)
    on conflict (org,account) do update set revision=excluded.revision,widgets=excluded.widgets;
  return p_expected+1;
end $$;

create function public.rassan_kpi_workspace_v110(p_org uuid,p_kpi uuid default null) returns jsonb
language sql stable security invoker set search_path='' as $$select rassan_kpi_v110.read_workspace(p_org,p_kpi)$$;
create function public.rassan_kpi_record_v110(
 p_org uuid,p_kpi uuid,p_subject text,p_date date,p_value numeric,p_expected integer,p_kind text,p_note text default null
) returns integer language sql security invoker set search_path='' as $$
 select rassan_kpi_v110.write_reading(p_org,p_kpi,p_subject,p_date,p_value,p_expected,p_kind,p_note)
$$;
create function public.rassan_kpi_import_v110(p_org uuid,p_rows jsonb) returns integer
language sql security invoker set search_path='' as $$select rassan_kpi_v110.import_readings(p_org,p_rows)$$;
create function public.rassan_kpi_layout_v110(p_org uuid,p_widgets jsonb,p_expected integer) returns integer
language sql security invoker set search_path='' as $$select rassan_kpi_v110.save_layout(p_org,p_widgets,p_expected)$$;

revoke all on function rassan_kpi_v110.read_workspace(uuid,uuid),
 rassan_kpi_v110.write_reading(uuid,uuid,text,date,numeric,integer,text,text),
 rassan_kpi_v110.import_readings(uuid,jsonb),rassan_kpi_v110.save_layout(uuid,jsonb,integer),
 public.rassan_kpi_workspace_v110(uuid,uuid),public.rassan_kpi_record_v110(uuid,uuid,text,date,numeric,integer,text,text),
 public.rassan_kpi_import_v110(uuid,jsonb),public.rassan_kpi_layout_v110(uuid,jsonb,integer) from public,anon,authenticated;
grant execute on function rassan_kpi_v110.read_workspace(uuid,uuid),
 rassan_kpi_v110.write_reading(uuid,uuid,text,date,numeric,integer,text,text),
 rassan_kpi_v110.import_readings(uuid,jsonb),rassan_kpi_v110.save_layout(uuid,jsonb,integer),
 public.rassan_kpi_workspace_v110(uuid,uuid),public.rassan_kpi_record_v110(uuid,uuid,text,date,numeric,integer,text,text),
 public.rassan_kpi_import_v110(uuid,jsonb),public.rassan_kpi_layout_v110(uuid,jsonb,integer) to authenticated;

-- No existing rows are changed by deployment; later administrator edits use
-- optimistic concurrency and retain existing links and aggregate history.
create function rassan_kpi_v110.save_profile(p_org uuid,p_profile jsonb,p_id uuid,p_expected timestamptz)
returns uuid language plpgsql security definer set search_path='' as $$
declare prev public.kpis%rowtype; entry uuid; level text; scope uuid[]; old_scope uuid[];
begin
 if auth.uid() is null or not portal_auth.is_admin(p_org) then raise exception 'Rassan administrator required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('rassan-kpi-v110:'||p_org::text,0));
 if p_id is not null then
   select * into prev from public.kpis where organization_id=p_org and id=p_id for update;
   if not found or prev.updated_at is distinct from p_expected then raise exception 'KPI revision changed' using errcode='40001'; end if;
 end if;
 if nullif(btrim(p_profile->>'name'),'') is null or length(p_profile->>'name')>240 or
    nullif(btrim(p_profile->>'code'),'') is null or length(p_profile->>'code')>80 or
    coalesce(p_profile->>'frequency','') not in ('روزانه','هفتگی','ماهانه','فصلی','سالانه') or
    coalesce(p_profile->>'preferred_direction','') not in ('HIGHER','LOWER') or
    coalesce(p_profile->>'readiness_status','') not in ('UNASSESSED','DEFINED','GAP','READY') or
    coalesce(jsonb_typeof(p_profile->'scope_ids'),'')<>'array' or
    exists(select from unnest(array['description','formula_text','unit','data_source']) k where length(p_profile->>k)>3000)
 then raise exception 'Invalid KPI profile' using errcode='22023'; end if;
 if p_id is not null and prev.preferred_direction is not null and prev.preferred_direction<>p_profile->>'preferred_direction'
 then raise exception 'KPI direction is fixed' using errcode='22023'; end if;
 level:=p_profile->>'level';
 if coalesce(level,'') not in ('POSITION','DEPARTMENT') or jsonb_array_length(p_profile->'scope_ids') not between 1 and 500
 then raise exception 'Invalid allocation scope' using errcode='22023'; end if;
 select array_agg(v::uuid order by v::uuid) into scope from jsonb_array_elements_text(p_profile->'scope_ids') v;
 if cardinality(scope)<>(select count(distinct v) from unnest(scope) v) or exists (
   select from unnest(scope) v where not (case level when 'POSITION' then
     exists(select from public.positions where organization_id=p_org and id=v)
     else exists(select from public.org_units where organization_id=p_org and id=v) end)
 ) then raise exception 'Invalid allocation IDs' using errcode='22023'; end if;
 if p_id is not null and exists(select from rassan_kpi_v110.readings r where r.org=p_org and r.kpi_id=p_id) then
   select array_agg(case when level='POSITION' then l.position_id else l.org_unit_id end
        order by case when level='POSITION' then l.position_id else l.org_unit_id end) into old_scope
   from public.kpi_org_links l where l.organization_id=p_org and l.kpi_id=p_id;
   if old_scope is distinct from scope or prev.frequency is distinct from p_profile->>'frequency' then
     raise exception 'Recorded allocations and cadence must be preserved' using errcode='22023'; end if;
 end if;
 if p_id is not null and prev.frequency is distinct from p_profile->>'frequency'
   and exists(select from public.kpi_measurements m where m.organization_id=p_org and m.kpi_id=p_id)
 then raise exception 'Legacy cadence must be preserved' using errcode='22023'; end if;
 if p_id is null then
   insert into public.kpis(organization_id,code,name,description,formula_text,unit,frequency,preferred_direction,
     readiness_status,data_source)
   values(p_org,btrim(p_profile->>'code'),btrim(p_profile->>'name'),p_profile->>'description',p_profile->>'formula_text',
     p_profile->>'unit',p_profile->>'frequency',p_profile->>'preferred_direction',p_profile->>'readiness_status',p_profile->>'data_source')
   returning id into entry;
 else
   entry:=p_id;
   update public.kpis set code=btrim(p_profile->>'code'),name=btrim(p_profile->>'name'),description=p_profile->>'description',
      formula_text=p_profile->>'formula_text',unit=p_profile->>'unit',frequency=p_profile->>'frequency',
      preferred_direction=p_profile->>'preferred_direction',readiness_status=p_profile->>'readiness_status',
      data_source=p_profile->>'data_source',updated_at=clock_timestamp()
   where organization_id=p_org and id=p_id;
 end if;
 delete from public.kpi_org_links l where l.organization_id=p_org and l.kpi_id=entry and (
    case level when 'POSITION' then l.position_id is null or not l.position_id=any(scope)
               else l.org_unit_id is null or not l.org_unit_id=any(scope) end
 );
 insert into public.kpi_org_links(organization_id,kpi_id,position_id,org_unit_id)
 select p_org,entry,case when level='POSITION' then v end,case when level='DEPARTMENT' then v end
 from unnest(scope) v on conflict do nothing;
 return entry;
end $$;
create function public.rassan_kpi_save_profile_v110(p_org uuid,p_profile jsonb,p_id uuid default null,p_expected timestamptz default null)
returns uuid language sql security invoker set search_path='' as $$
 select rassan_kpi_v110.save_profile(p_org,p_profile,p_id,p_expected)
$$;
revoke all on function rassan_kpi_v110.save_profile(uuid,jsonb,uuid,timestamptz),
 public.rassan_kpi_save_profile_v110(uuid,jsonb,uuid,timestamptz) from public,anon,authenticated;
grant execute on function rassan_kpi_v110.save_profile(uuid,jsonb,uuid,timestamptz),
 public.rassan_kpi_save_profile_v110(uuid,jsonb,uuid,timestamptz) to authenticated;
commit;
