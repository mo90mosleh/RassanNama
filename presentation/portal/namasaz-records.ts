import{assertHierarchy}from'./namasaz-revision';
import {authClient,verifiedSession,AuthenticationRequired} from './auth';
import type {Data} from './types';

type Table='process_nodes'|'process_profiles'|'org_units'|'positions';
export type Fields=Record<string,string|null>;
type Option={value:string;label:string};
export type WizardField={name:string;label:string;optional?:boolean;options?:Option[];multiline?:boolean};
export type WizardReceipt={href:string;undo?:()=>Promise<void>};
export type WizardOperation={
  title:string;
  fields:WizardField[];
  defaults?:(id:string)=>Fields;
  prepare:(values:Fields)=>()=>Promise<string|WizardReceipt>;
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
  const identity=await verifiedSession();
  if(!identity)throw new AuthenticationRequired();
  const relation=authClient.from(table);
  let request;
  if(before){
    request=relation.update(patch).eq('organization_id',organization);
    for(const [column,value] of Object.entries(before)){
      request=value===null?request.is(column,null):request.eq(column,value);
    }
  }else request=relation.insert({...patch,organization_id:organization});
  const {data,error}=await request.select('*').abortSignal(AbortSignal.timeout(12000)).retry(false);
  if(error?.code==='23505')throw Error('کد تکراری است یا رکورد هم‌زمان ثبت شده است.');
  if(error?.code==='23503'||error?.code==='23514')throw Error('وابستگی رکورد معتبر نیست یا در ساختار چرخه ایجاد می‌کند.');
  if(error||data?.length!==1)throw Error('ثبت انجام نشد. دسترسی و آخرین نسخهٔ رکورد را بررسی کنید.');
  const after=data[0] as Record<string,unknown>,id=String(after.id);
  return {id,undo:async()=>{
    const current=await verifiedSession();
    if(!identity||!current||current.user.id!==identity.user.id)throw new AuthenticationRequired();
    let undo=before?authClient!.from(table).update(before):authClient!.from(table).delete();
    undo=undo.eq('organization_id',organization).eq('id',id);
    // Match the complete returned row: never overwrite an intervening edit, even to another field.
    for(const[column,value]of Object.entries(after)){
      if(value!==null&&!['string','number','boolean'].includes(typeof value))throw Error('این رکورد برای واگردانی مستقیم مناسب نیست.');
      undo=value===null?undo.is(column,null):undo.eq(column,value);
    }
    const result=await undo.select('id').abortSignal(AbortSignal.timeout(12000)).retry(false);
    if(result.error?.code==='23503')throw Error('این رکورد وابستگی تازه دارد؛ واگردانی انجام نشد.');
    if(result.error||result.data?.length!==1)throw Error('رکورد تغییر کرده یا دسترسی شما لغو شده است؛ واگردانی انجام نشد.');
  }};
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
  const profileFields=[field('objective','هدف',false,true),field('start_event','رویداد آغاز',false,true),field('end_event','رویداد پایان',false,true),
    field('inputs','ورودی‌ها',true,true),field('outputs','خروجی‌ها',true,true),field('roles','سمت‌های درگیر',true,true),
    field('expected_outcome','نتیجهٔ مورد انتظار',true,true),field('notes','یادداشت',true,true)];
  const groupFields=[field('name','نام گروه'),field('code','کد گروه',true),select('parent_id','گروه بالادست',groupOptions,true),
    field('summary','شرح گروه',true,true)];
  const positionFields=[field('title','عنوان سمت'),select('org_unit_id','دپارتمان',units),
    select('reports_to_position_id','سمت بالادست',positions,true)];
  const unitFields=[field('name','نام دپارتمان'),field('code','کد دپارتمان',true),select('parent_id','دپارتمان بالادست',units,true)];

  function saveProcess(values:Fields,before?:Data['nodes'][number]){
    const patch=pick(processFields,values);
    if(data.nodes.some(node=>node.id!==before?.id&&patch.code?.toLowerCase()===node.code?.toLowerCase()))
      throw Error('این کد قبلاً ثبت شده است.');
    const id=before?.id??crypto.randomUUID();assertHierarchy(data.nodes,id,patch.parent_id,'parent_id');
    return async()=>{
      const saved=await saveRow(organization,'process_nodes',{...patch,updated_at:new Date().toISOString(),...(before?{}:{id,kind:'PROCESS'})},
        before?{id,kind:'PROCESS',...pick(processFields,before)}:undefined);
      return {href:'/processes/'+id,undo:saved.undo};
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
          const saved=await saveRow(organization,'process_profiles',record?fields:{process_id:id,...fields},
            record?{process_id:id,...pick(profileFields,record)}:undefined);
          return {href:'/processes/'+id,undo:saved.undo};
        };
      }},
    {title:'ویرایش گروه معماری',fields:[select('record','گروه معماری',groupOptions),...groupFields],
      defaults:id=>pick(groupFields,groups.find(group=>group.id===id)??{}),prepare:values=>{
        const before=groups.find(group=>group.id===values.record);
        if(!before)throw Error('گروه پیدا نشد.');
        const patch=pick(groupFields,values);assertHierarchy(data.nodes,before.id,patch.parent_id,'parent_id');
        if(patch.code&&data.nodes.some(n=>n.id!==before.id&&n.code?.toLowerCase()===patch.code?.toLowerCase()))throw Error('این کد قبلاً ثبت شده است.');
        return async()=>{
          const saved=await saveRow(organization,'process_nodes',{...patch,updated_at:new Date().toISOString()},
            {id:before.id,kind:'GROUP',...pick(groupFields,before)});
          return {href:'/architecture',undo:saved.undo};
        };
      }},
  ]},{title:'چارت سازمانی',operations:[
    {title:'تعریف سمت',fields:positionFields,prepare:values=>{
      const fields:Fields&{id:string}={id:crypto.randomUUID(),...pick(positionFields,values)};assertHierarchy(data.positions,fields.id,fields.reports_to_position_id,'reports_to_position_id');
      return async()=>{const saved=await saveRow(organization,'positions',fields);return {href:chartPath,undo:saved.undo};};
    }},
    {title:'ویرایش سمت و جایگاه آن',fields:[select('record','سمت',positions),...positionFields],
      defaults:id=>pick(positionFields,data.positions.find(position=>position.id===id)??{}),prepare:values=>{
        const before=data.positions.find(position=>position.id===values.record);
        if(!before)throw Error('سمت پیدا نشد.');
        const fields=pick(positionFields,values);assertHierarchy(data.positions,before.id,fields.reports_to_position_id,'reports_to_position_id');
        return async()=>{const saved=await saveRow(organization,'positions',fields,{id:before.id,...pick(positionFields,before)});return {href:chartPath,undo:saved.undo};};
      }},
    {title:'تعریف دپارتمان',fields:unitFields,prepare:values=>{
      const fields:Fields&{id:string}={id:crypto.randomUUID(),...pick(unitFields,values)};assertHierarchy(data.units,fields.id,fields.parent_id,'parent_id');
      return async()=>{const saved=await saveRow(organization,'org_units',fields);return {href:chartPath,undo:saved.undo};};
    }},
  ]}];
}
