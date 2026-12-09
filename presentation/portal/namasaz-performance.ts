import {capturePerformance} from './namasaz-performance-store';
import {createOkrPatch} from './okr/portfolio-storage';

import {strategicPillars,withKeyResult,withObjective} from './okr/model';
import type {ChartKind} from './kpi-monitoring-storage';
import type {Fields,WizardOperation} from './namasaz-records';
import type {Data} from './types';

const availability=[{value:'UNASSESSED',label:'بررسی‌نشده'},{value:'DEFINED',label:'تعریف‌شده'},
  {value:'GAP',label:'نیازمند داده'},{value:'READY',label:'آمادهٔ پایش'}];
const charts=[{value:'line',label:'خطی'},{value:'bar',label:'میله‌ای'},{value:'pie',label:'دایره‌ای'}];
const profileFields=[{name:'name',label:'نام شاخص'},{name:'code',label:'کد شاخص'},{name:'description',label:'تعریف شاخص',multiline:true},
  {name:'formula_text',label:'فرمول محاسبه',multiline:true},{name:'unit',label:'واحد سنجش'},{name:'frequency',label:'تناوب'},
  {name:'data_source',label:'منبع داده',optional:true},{name:'readiness_status',label:'آمادگی داده',options:availability}];

function profile(values:Fields){
  return {name:values.name!,code:values.code!,description:values.description,formula_text:values.formula_text,unit:values.unit,
    frequency:values.frequency,data_source:values.data_source,readiness_status:values.readiness_status!};
}

function numeric(value:string|null){
  const result=value?.replace(/[۰-۹]/g,digit=>String(digit.charCodeAt(0)-1776))
    .replace(/[٠-٩]/g,digit=>String(digit.charCodeAt(0)-1632)).replace('٫','.');
  if(!result||!/^[-+]?\d+(?:\.\d+)?$/.test(result)||!Number.isFinite(Number(result)))throw Error('مقدار عددی معتبر وارد کنید.');
  return Number(result);
}

export function performanceOperations(data:Data):{title:string;operations:WizardOperation[]}[]{
  const organization=data.organization.id;
  const units=data.units.map(unit=>({value:unit.id,label:unit.name}));
  const positions=data.positions.map(position=>({value:position.id,label:position.title}));
  const ownershipFields=[{name:'owner_link',label:'ارتباط سازمانی برای ویرایش',optional:true,options:(data.kpiOrgLinks??[]).filter(l=>l.id).map(l=>({value:l.id!,label:(data.kpis.find(k=>k.id===l.kpi_id)?.name??'شاخص')+' · '+(l.org_unit_id?data.units.find(u=>u.id===l.org_unit_id)?.name:data.positions.find(p=>p.id===l.position_id)?.title)}))},{name:'ownerUnit',label:'دپارتمان مرتبط',optional:true,options:units},{name:'ownerPosition',label:'سمت مرتبط',optional:true,options:positions}];
  const indicators=data.kpis.map(kpi=>({value:kpi.id,label:kpi.name}));
  const okr=data.okr;
  const actions:WizardOperation[]=!okr?[]:[
    {title:'تعریف هدف',fields:[{name:'title',label:'عنوان هدف'},{name:'description',label:'شرح هدف',multiline:true,optional:true},
      {name:'cycle',label:'دوره',options:okr.portfolio.cycles.filter(cycle=>cycle.status!=='CLOSED').map(cycle=>({value:cycle.id,label:cycle.title}))},
      {name:'pillar',label:'محور استراتژیک',options:strategicPillars(okr.portfolio).filter(pillar=>pillar.active).map(pillar=>({value:pillar.name,label:pillar.name}))},
      {name:'parent',label:'هدف بالادست',optional:true,options:okr.portfolio.objectives.map(goal=>({value:goal.id,label:goal.title}))},
      {name:'unit',label:'دپارتمان مسئول',optional:true,options:units}],prepare:values=>{
        const id=crypto.randomUUID();
        const next=withObjective(okr.portfolio,{id,code:'O-'+id.slice(0,8),title:values.title!,description:values.description??'',
          cycleId:values.cycle!,parentId:values.parent,level:values.unit?'DEPARTMENT':'COMPANY',ownerUnitId:values.unit,
          pillar:values.pillar!,confidence:'ON_TRACK'});
        return ()=>capturePerformance(organization,'objective',{id,revision:okr.revision,patch:createOkrPatch(okr.portfolio,next)},'/okr/'+id);
      }},
    {title:'تعریف نتیجهٔ کلیدی',fields:[{name:'objective',label:'هدف',options:okr.portfolio.objectives.map(goal=>({value:goal.id,label:goal.title}))},
      {name:'title',label:'عنوان نتیجهٔ کلیدی'},{name:'baseline',label:'مقدار پایه'},{name:'target',label:'مقدار هدف'},
      {name:'unit',label:'واحد سنجش'},{name:'kpi',label:'شاخص مرتبط',optional:true,options:indicators}],prepare:values=>{
        const baseline=numeric(values.baseline),target=numeric(values.target);
        const objective=okr.portfolio.objectives.find(goal=>goal.id===values.objective);
        if(!objective||!okr.portfolio.cycles.some(cycle=>cycle.id===objective.cycleId&&cycle.status!=='CLOSED'))
          throw Error('برای ثبت نتیجه، هدفی در دورهٔ باز انتخاب کنید.');
        const id=crypto.randomUUID();
        const next=withKeyResult(okr.portfolio,{id,objectiveId:objective.id,title:values.title!,
          baseline,target,current:baseline,unit:values.unit!,kpiId:values.kpi,weight:1});
        return ()=>capturePerformance(organization,'key_result',{id,revision:okr.revision,patch:createOkrPatch(okr.portfolio,next)},'/okr/'+objective.id);
      }},
  ];
  return [{title:'شاخص‌ها',operations:[
    {title:'تعریف شاخص و شناسنامه',fields:[...profileFields,{name:'ownerUnit',label:'دپارتمان مرتبط',optional:true,options:units},
      {name:'ownerPosition',label:'سمت مرتبط',optional:true,options:positions}],prepare:values=>{
        if(Boolean(values.ownerUnit)===Boolean(values.ownerPosition))throw Error('یک دپارتمان یا یک سمت مرتبط انتخاب کنید.');
        const id=crypto.randomUUID();
        const payload=profile(values);
        return ()=>capturePerformance(organization,'kpi_create',{id,profile:payload,unit:values.ownerUnit,position:values.ownerPosition},'/kpis/'+id);
      }},
    {title:'ویرایش شناسنامهٔ شاخص',fields:[{name:'record',label:'شاخص',options:indicators},...profileFields,...ownershipFields],
      defaults:id=>({...Object.fromEntries(profileFields.map(({name})=>{
        const kpi=data.kpis.find(item=>item.id===id);
        const current=kpi?.[name as keyof typeof kpi];
        return [name,typeof current==='string'?current:null];
      })),owner_link:(data.kpiOrgLinks??[]).find(l=>l.kpi_id===id)?.id??null,ownerUnit:(data.kpiOrgLinks??[]).find(l=>l.kpi_id===id)?.org_unit_id??null,ownerPosition:(data.kpiOrgLinks??[]).find(l=>l.kpi_id===id)?.position_id??null}),prepare:values=>{
        const before=data.kpis.find(kpi=>kpi.id===values.record);
        if(!before)throw Error('شاخص پیدا نشد.');
        if(Boolean(values.ownerUnit)===Boolean(values.ownerPosition))throw Error('یک دپارتمان یا یک سمت مرتبط انتخاب کنید.');
        if(values.owner_link&&!(data.kpiOrgLinks??[]).some(l=>l.id===values.owner_link&&l.kpi_id===before.id))throw Error('ارتباط انتخاب‌شده متعلق به این شاخص نیست.');
        const payload=profile(values);
        return ()=>capturePerformance(organization,'kpi_edit',{id:before.id,expected_at:before.updated_at,profile:{...payload,target_value:before.target_value},owner_link:values.owner_link,unit:values.ownerUnit,position:values.ownerPosition,expected_links:(data.kpiOrgLinks??[]).filter(l=>l.kpi_id===before.id).sort((a,b)=>(a.id??'').localeCompare(b.id??''))},'/kpis/'+before.id);
      }},
    {title:'ساخت کارت نمودار',fields:[{name:'indicator',label:'شاخص',options:indicators},{name:'chart',label:'نوع نمودار',options:charts}],
      prepare:values=>{
        const card={id:crypto.randomUUID(),kpiId:values.indicator!,kind:values.chart as ChartKind};
        return ()=>capturePerformance(organization,'card',{id:card.id,card},'/kpis');
      }},
  ]},{title:'اهداف و نتایج کلیدی',operations:actions}];
}
