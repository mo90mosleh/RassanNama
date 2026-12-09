import {portfolioIsValid, withoutProcessLinks, type OkrPortfolio} from './model';
import type {Data} from '../types';

export function loadPortfolio(orgId: string, _orgName: string, canEdit: boolean): OkrPortfolio {
  try {
    const saved = canEdit ? localStorage.getItem('nama-okr-workspace-v1:' + orgId) : null;
    if (saved) {
      const value: unknown = JSON.parse(saved);
      if (portfolioIsValid(value)) return withoutProcessLinks(value);
    }
  } catch {}
  return {cycles: [], objectives: [], keyResults: [], checkins: []};
}

export function fullWorkspaceObjectives(data:Data){
  if(data.authorization)return data.authorization.fullOkr?data.okr?.portfolio.objectives??[]:[];
  return loadPortfolio(data.organization.id,data.organization.name,data.user.role==='ADMIN').objectives;
}

type StoredCycle = {id:string;title:string;status:OkrPortfolio['cycles'][number]['status'];start_date:string;end_date:string};
type StoredObjective = Omit<OkrPortfolio['objectives'][number],'cycleId'|'parentId'|'ownerUnitId'> & {
  cycle_id:string;parent_id:string|null;owner_unit_id:string|null;
};
type StoredResult = Omit<OkrPortfolio['keyResults'][number],'objectiveId'|'kpiId'> & {objective_id:string;kpi_id:string|null};
type StoredCheckin = Omit<OkrPortfolio['checkins'][number],'objectiveId'|'keyResultId'|'createdAt'> & {
  objective_id:string;key_result_id:string;created_at:string;
};
type StoredPortfolio = {
  revision:string;
  portfolio:{
    cycles:StoredCycle[];
    objectives:StoredObjective[];
    keyResults:StoredResult[];
    checkins:StoredCheckin[];
    pillars:NonNullable<OkrPortfolio['pillars']>;
  };
};
export type PortalOkr = {portfolio:OkrPortfolio;revision:string};

export function decodePortalOkr({revision,portfolio}:StoredPortfolio):PortalOkr {
  return {revision,portfolio:{
    cycles:portfolio.cycles.map(({id,title,status,start_date,end_date})=>({id,title,status,startDate:start_date,endDate:end_date})),
    objectives:portfolio.objectives.map(({id,code,title,description,cycle_id,parent_id,level,owner_unit_id,pillar,confidence})=>
      ({id,code,title,description,cycleId:cycle_id,parentId:parent_id,level,ownerUnitId:owner_unit_id,pillar,confidence})),
    keyResults:portfolio.keyResults.map(({id,objective_id,title,baseline,target,current,unit,kpi_id,weight})=>
      ({id,objectiveId:objective_id,title,baseline,target,current,unit,kpiId:kpi_id,weight})),
    checkins:portfolio.checkins.map(({id,objective_id,key_result_id,previous,value,confidence,note,created_at})=>
      ({id,objectiveId:objective_id,keyResultId:key_result_id,previous,value,confidence,note,createdAt:created_at})),
    pillars:portfolio.pillars.map(({name,active})=>({name,active})),
  }};
}

function changedRows<T>(before:T[],after:T[],key:(row:T)=>string){
  const previous=new Map(before.map(row=>[key(row),JSON.stringify(row)]));
  return after.filter(row=>previous.get(key(row))!==JSON.stringify(row));
}

export function createOkrPatch(before:OkrPortfolio,after:OkrPortfolio){
  return {
    cycles:changedRows(before.cycles,after.cycles,row=>row.id).map(({id,title,status,startDate,endDate})=>
      ({id,title,status,start_date:startDate,end_date:endDate})),
    objectives:changedRows(before.objectives,after.objectives,row=>row.id)
      .map(({id,code,title,description,cycleId,parentId,level,ownerUnitId,pillar,confidence})=>
        ({id,code,title,description,cycle_id:cycleId,parent_id:parentId,level,owner_unit_id:ownerUnitId,pillar,confidence})),
    keyResults:changedRows(before.keyResults,after.keyResults,row=>row.id)
      .map(({id,objectiveId,title,baseline,target,current,unit,kpiId,weight})=>
        ({id,objective_id:objectiveId,title,baseline,target,current,unit,kpi_id:kpiId,weight})),
    checkins:changedRows(before.checkins,after.checkins,row=>row.id)
      .map(({id,objectiveId,keyResultId,previous,value,confidence,note,createdAt})=>
        ({id,objective_id:objectiveId,key_result_id:keyResultId,previous,value,confidence,note,created_at:createdAt})),
    pillars:changedRows(before.pillars??[],after.pillars??[],row=>row.name),
  };
}

export function currentDepartmentObjectives(
  portfolio:OkrPortfolio,
  departmentIds:string[],
  wholeOrganization:boolean,
  date:string,
){
  const current=portfolio.cycles.filter(cycle=>cycle.status==='ACTIVE'&&date>=cycle.startDate&&date<=cycle.endDate);
  const cycleIds=new Set(current.map(cycle=>cycle.id));
  const objectives=portfolio.objectives.filter(goal=>cycleIds.has(goal.cycleId)&&
    (wholeOrganization||goal.level==='DEPARTMENT'&&goal.ownerUnitId!==null&&departmentIds.includes(goal.ownerUnitId)));
  return {current,objectives};
}
