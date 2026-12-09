import {authClient,AuthenticationRequired} from './auth';
import {savePortalKpiCard,savePortalKpiProfile,savePortalOkr} from './pages-store';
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
        return async()=>{await savePortalOkr(organization,okr,next);return '/okr/'+id;};
      }},
    {title:'تعریف نتیجهٔ کلیدی',fields:[{name:'objective',label:'هدف',options:okr.portfolio.objectives.map(goal=>({value:goal.id,label:goal.title}))},
      {name:'title',label:'عنوان نتیجهٔ کلیدی'},{name:'baseline',label:'مقدار پایه'},{name:'target',label:'مقدار هدف'},
      {name:'unit',label:'واحد سنجش'},{name:'kpi',label:'شاخص مرتبط',optional:true,options:indicators}],prepare:values=>{
        const baseline=numeric(values.baseline),target=numeric(values.target);
        const objective=okr.portfolio.objectives.find(goal=>goal.id===values.objective);
        if(!objective||!okr.portfolio.cycles.some(cycle=>cycle.id===objective.cycleId&&cycle.status!=='CLOSED'))
          throw Error('برای ثبت نتیجه، هدفی در دورهٔ باز انتخاب کنید.');
        const next=withKeyResult(okr.portfolio,{id:crypto.randomUUID(),objectiveId:objective.id,title:values.title!,
          baseline,target,current:baseline,unit:values.unit!,kpiId:values.kpi,weight:1});
        return async()=>{await savePortalOkr(organization,okr,next);return '/okr/'+objective.id;};
      }},
  ];
  return [{title:'شاخص‌ها',operations:[
    {title:'تعریف شاخص و شناسنامه',fields:[...profileFields,{name:'ownerUnit',label:'دپارتمان مرتبط',optional:true,options:units},
      {name:'ownerPosition',label:'سمت مرتبط',optional:true,options:positions}],prepare:values=>{
        if(Boolean(values.ownerUnit)===Boolean(values.ownerPosition))throw Error('یک دپارتمان یا یک سمت مرتبط انتخاب کنید.');
        const id=crypto.randomUUID();
        const payload=profile(values);
        return async()=>{
          if(!authClient)throw new AuthenticationRequired();
          const {data,error}=await authClient.rpc('rassan_create_namasaz_kpi',{p_org:organization,p_id:id,p_profile:payload,
            p_unit:values.ownerUnit,p_position:values.ownerPosition}).abortSignal(AbortSignal.timeout(12000)).retry(false);
          if(error||data!==id)throw Error('ثبت شاخص و محدودهٔ آن انجام نشد. کد و محدودهٔ انتخاب‌شده را بررسی کنید.');
          return '/kpis/'+id;
        };
      }},
    {title:'ویرایش شناسنامهٔ شاخص',fields:[{name:'record',label:'شاخص',options:indicators},...profileFields],
      defaults:id=>Object.fromEntries(profileFields.map(({name})=>{
        const kpi=data.kpis.find(item=>item.id===id);
        const current=kpi?.[name as keyof typeof kpi];
        return [name,typeof current==='string'?current:null];
      })),prepare:values=>{
        const before=data.kpis.find(kpi=>kpi.id===values.record);
        if(!before)throw Error('شاخص پیدا نشد.');
        const payload=profile(values);
        return async()=>{await savePortalKpiProfile(organization,before,{...payload,target_value:before.target_value});return '/kpis/'+before.id;};
      }},
    {title:'ساخت کارت نمودار',fields:[{name:'indicator',label:'شاخص',options:indicators},{name:'chart',label:'نوع نمودار',options:charts}],
      prepare:values=>{
        const card={id:crypto.randomUUID(),kpiId:values.indicator!,kind:values.chart as ChartKind};
        return async()=>{await savePortalKpiCard(organization,card);return '/kpis';};
      }},
  ]},{title:'اهداف و نتایج کلیدی',operations:actions}];
}
