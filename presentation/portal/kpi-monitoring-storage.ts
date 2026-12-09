import type {Data} from './types';
import type {PowerBiReport} from './PowerBiReports';

export type ChartKind = 'line' | 'bar' | 'pie';
export type Theme = 'ocean' | 'forest' | 'sunset';
export type Card = {id: string; kpiId: string; kind: ChartKind; theme?: Theme; labels?: boolean; derived?: boolean};
type Revision = {value: number; note: string; actor: string; savedAt: string};
export type Measurement = {id?:string;start?:string;kpiId: string; date: string; revisions: Revision[]};
export type Model = {cards: Card[]; measurements: Measurement[]; reports: PowerBiReport[]};

const empty: Model = {cards: [], measurements: [], reports: []};
export const current = (measurement: Measurement) => measurement.revisions[measurement.revisions.length - 1];
export function storageKey(data: Data) { return 'nama-kpi-monitoring-v1:' + data.organization.id; }

export function read(key: string): Model {
  try {
    const saved: Model | null = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (Array.isArray(saved?.cards) && Array.isArray(saved.measurements)) {
      return {...saved,reports:Array.isArray(saved.reports)?saved.reports:[]};
    }
  } catch {}
  return empty;
}

export function monitoringForData(data:Data):Model {
  if(!data.authorization)return read(storageKey(data));

  const measurements=new Map<string,Measurement>();
  for(const row of data.kpiMeasurements??[]){
    const key=row.measurement_id;
    const measurement=measurements.get(key)??{id:key,start:row.period_start,kpiId:row.kpi_id,date:row.period_end,revisions:[]};
    measurement.revisions.push({value:row.actual_value,note:row.note??'',actor:'',savedAt:row.created_at});
    measurement.revisions.sort((left,right)=>left.savedAt.localeCompare(right.savedAt));
    measurements.set(key,measurement);
  }
  const measuredKpis=new Set([...measurements.values()].map(measurement=>measurement.kpiId));
  const cards:Card[]=data.kpiDashboardCards?.length?data.kpiDashboardCards:
    data.kpis.filter(kpi=>measuredKpis.has(kpi.id)).map(kpi=>({id:kpi.id,kpiId:kpi.id,kind:'line',derived:true}));
  return {cards,measurements:[...measurements.values()],reports:availablePowerBiReports(data)};
}

export function availablePowerBiReports(data:Data) {
  if(data.authorization)return data.authorization.powerBi?data.powerBiReports??[]:[];
  return read(storageKey(data)).reports;
}

export function latestKpiObservation(data: Data, id: string) {
  const latest = monitoringForData(data).measurements.filter(row => row.kpiId === id)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  return latest && {...current(latest),date:latest.date,start:latest.start};
}

export function latestKpiValue(data:Data,id:string){return latestKpiObservation(data,id);}
