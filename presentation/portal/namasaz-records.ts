import {authClient,AuthenticationRequired} from './auth';
import type {Data} from './types';

type Table='process_nodes'|'process_profiles'|'org_units'|'positions';
export type Fields=Record<string,string|null>;
type Option={value:string;label:string};
export type WizardField={name:string;label:string;optional?:boolean;options?:Option[];multiline?:boolean};
export type WizardOperation={
  title:string;
  fields:WizardField[];
  defaults?:(id:string)=>Fields;
  prepare:(values:Fields)=>()=>Promise<string>;
};

const option=(value:string,label:string):Option=>({value,label});
const field=(name:string,label:string,optional=false,multiline=false):WizardField=>({name,label,optional,multiline});
const select=(name:string,label:string,options:Option[],optional=false):WizardField=>({name,label,options,optional});

function pick(fields:WizardField[],source:object):Fields{
  const record=source as Record<string,string|null|undefined>;
  return Object.fromEntries(fields.map(({name})=>[name,record[name]??null]));
}

async function saveRow(organization:string,table:Table,patch:Fields,before?:Fields){
  if(!authClient)throw new AuthenticationRequired();
  const relation=authClient.from(table);
  let request;
  if(before){
    request=relation.update(patch).eq('organization_id',organization);
    for(const [column,value] of Object.entries(before)){
      request=value===null?request.is(column,null):request.eq(column,value);
    }
  }else request=relation.insert({...patch,organization_id:organization});
  const {data,error}=await request.select('id').abortSignal(AbortSignal.timeout(12000)).retry(false);
  if(error?.code==='23505')throw Error('کد تکراری است یا رکورد هم‌زمان ثبت شده است.');
  if(error?.code==='23503'||error?.code==='23514')throw Error('وابستگی رکورد معتبر نیست یا در ساختار چرخه ایجاد می‌کند.');
  if(error||data?.length!==1)throw Error('ثبت انجام نشد. دسترسی و آخرین نسخهٔ رکورد را بررسی کنید.');
  return String(data[0].id);
}

export function namasazOperations(data:Data):{title:string;operations:WizardOperation[]}[]{
  const organization=data.organization.id;
  const groups=data.nodes.filter(node=>node.kind==='GROUP');
  const groupOptions=groups.map(node=>option(node.id,node.name));
  const processes=data.nodes.filter(node=>node.kind==='PROCESS');
  const processOptions=processes.map(node=>option(node.id,node.name));
  const units=data.units.map(unit=>option(unit.id,unit.name));
  const positions=data.positions.map(position=>option(position.id,position.title));
  const processFields=[field('name','نام فرآیند'),field('code','کد فرآیند'),select('parent_id','گروه در معماری فرآیندها',groupOptions),
    select('owner_org_unit_id','دپارتمان مالک',units),field('summary','شرح فرآیند',true,true)];
  const profileFields=[field('objective','هدف'),field('start_event','رویداد آغاز'),field('end_event','رویداد پایان'),
    field('inputs','ورودی‌ها',true),field('outputs','خروجی‌ها',true),field('roles','سمت‌های درگیر',true),
    field('expected_outcome','نتیجهٔ مورد انتظار',true),field('notes','یادداشت',true,true)];
  const groupFields=[field('name','نام گروه'),field('code','کد گروه',true),select('parent_id','گروه بالادست',groupOptions,true),
    field('summary','شرح گروه',true,true)];
  const positionFields=[field('title','عنوان سمت'),select('org_unit_id','دپارتمان',units),
    select('reports_to_position_id','سمت بالادست',positions,true)];
  const unitFields=[field('name','نام دپارتمان'),field('code','کد دپارتمان',true),select('parent_id','دپارتمان بالادست',units,true)];

  function saveProcess(values:Fields,before?:Data['nodes'][number]){
    const patch=pick(processFields,values);
    if(data.nodes.some(node=>node.id!==before?.id&&patch.code?.toLowerCase()===node.code?.toLowerCase()))
      throw Error('این کد قبلاً ثبت شده است.');
    const id=before?.id??crypto.randomUUID();
    return async()=>{
      await saveRow(organization,'process_nodes',{...patch,updated_at:new Date().toISOString(),...(before?{}:{id,kind:'PROCESS'})},
        before?{id,kind:'PROCESS',...pick(processFields,before)}:undefined);
      return '/processes/'+id;
    };
  }

  const chartPath='/organization/chart';
  return [{title:'فرآیندها',operations:[
    {title:'تعریف فرآیند جدید',fields:processFields,prepare:values=>saveProcess(values)},
    {title:'ویرایش فرآیند',fields:[select('record','فرآیند',processOptions),...processFields],
      defaults:id=>pick(processFields,processes.find(node=>node.id===id)??{}),prepare:values=>{
        const before=processes.find(node=>node.id===values.record);
        if(!before)throw Error('فرآیند پیدا نشد.');
        return saveProcess(values,before);
      }},
    {title:'تکمیل یا ویرایش شناسنامهٔ فرآیند',fields:[select('record','فرآیند',processOptions),...profileFields],
      defaults:id=>pick(profileFields,data.profiles.find(profile=>profile.process_id===id)??{}),prepare:values=>{
        const id=values.record;
        if(!id||!processes.some(process=>process.id===id))throw Error('فرآیند پیدا نشد.');
        const record=data.profiles.find(profile=>profile.process_id===id);
        const fields=pick(profileFields,values);
        return async()=>{
          await saveRow(organization,'process_profiles',record?fields:{process_id:id,...fields},
            record?{process_id:id,...pick(profileFields,record)}:undefined);
          return '/processes/'+id;
        };
      }},
    {title:'ویرایش گروه معماری',fields:[select('record','گروه معماری',groupOptions),...groupFields],
      defaults:id=>pick(groupFields,groups.find(group=>group.id===id)??{}),prepare:values=>{
        const before=groups.find(group=>group.id===values.record);
        if(!before)throw Error('گروه پیدا نشد.');
        const patch=pick(groupFields,values);
        return async()=>{
          await saveRow(organization,'process_nodes',{...patch,updated_at:new Date().toISOString()},
            {id:before.id,kind:'GROUP',...pick(groupFields,before)});
          return '/architecture';
        };
      }},
  ]},{title:'چارت سازمانی',operations:[
    {title:'تعریف سمت',fields:positionFields,prepare:values=>{
      const fields={id:crypto.randomUUID(),...pick(positionFields,values)};
      return async()=>{await saveRow(organization,'positions',fields);return chartPath;};
    }},
    {title:'ویرایش سمت و جایگاه آن',fields:[select('record','سمت',positions),...positionFields],
      defaults:id=>pick(positionFields,data.positions.find(position=>position.id===id)??{}),prepare:values=>{
        const before=data.positions.find(position=>position.id===values.record);
        if(!before)throw Error('سمت پیدا نشد.');
        const fields=pick(positionFields,values);
        return async()=>{await saveRow(organization,'positions',fields,{id:before.id,...pick(positionFields,before)});return chartPath;};
      }},
    {title:'تعریف دپارتمان',fields:unitFields,prepare:values=>{
      const fields={id:crypto.randomUUID(),...pick(unitFields,values)};
      return async()=>{await saveRow(organization,'org_units',fields);return chartPath;};
    }},
  ]}];
}
