import {mapRelationalGovernance,type RelationalRaci,type RelationalDoa} from './process-governance';
import type {Card} from './kpi-monitoring-storage';
import type {PowerBiReport} from './PowerBiReports';
import{authClient,verifiedSession,AuthenticationRequired}from'./auth';import type{Data,KPI,Role,PortalAuthorization,PortalKpiMeasurement}from'./types';
import {createOkrPatch,decodePortalOkr,type PortalOkr} from './okr/portfolio-storage';
import type {OkrPortfolio} from './okr/model';
const config=window.__PORTAL_CONFIG__;
const org=()=>{if(!config.organizationId)throw Error('سازمان مقصد پیکربندی نشده است.');return config.organizationId;};
function fail(error:{code?:string;message?:string}|null){if(!error)return;if(error.code==='23503')throw Error('این رکورد وابستگی دارد یا مرجع انتخاب‌شده معتبر نیست.');if(error.code==='23505')throw Error('این کد یا تخصیص قبلاً ثبت شده است.');if(error.code==='23514')throw Error(error.message?.includes('cycle')?'انتخاب این والد باعث ایجاد چرخه می‌شود.':'اطلاعات با قواعد پایگاه داده سازگار نیست.');if(['42501','PGRST301','PGRST302'].includes(error.code??''))throw Error('اجازهٔ انجام این عملیات را ندارید. دوباره وارد شوید.');throw Error('ارتباط با پایگاه داده یا ثبت تغییرات انجام نشد. دوباره تلاش کنید.');}
async function membershipFor(userId:string):Promise<{role:Role;personId?:string}|null>{
 const{data,error}=await authClient!.from('portal_memberships').select('role,person_id')
  .eq('organization_id',org()).eq('user_id',userId).abortSignal(AbortSignal.timeout(12000)).retry(false).maybeSingle();
 fail(error);
 if(data?.role!=='ADMIN'&&data?.role!=='VIEWER'&&data?.role!=='EMPLOYEE')return null;
 return {role:data.role,personId:data.person_id??undefined};
}
export async function savePortalOkr(organizationId:string,previous:PortalOkr,next:OkrPortfolio):Promise<PortalOkr>{
 if(!authClient)throw new AuthenticationRequired();
 const {data,error}=await authClient.rpc('rassan_save_okr',{
  p_org:organizationId,p_revision:previous.revision,p_patch:createOkrPatch(previous.portfolio,next),
 }).abortSignal(AbortSignal.timeout(15000)).retry(false);
 if(error?.code==='40001')throw Error('اطلاعات OKR تغییر کرده است. پیش از ذخیره صفحه را دوباره بار کنید.');
 fail(error);
 return decodePortalOkr(data);
}
export async function savePortalPowerBiReport(organizationId:string,report:PowerBiReport){
 if(!authClient)throw new AuthenticationRequired();
 const{error}=await authClient.from('power_bi_reports')
  .upsert({...report,organization_id:organizationId},{onConflict:'organization_id,id'})
  .abortSignal(AbortSignal.timeout(12000)).retry(false);
 fail(error);
}
export async function savePortalKpiValue(orgId:string,kpiId:string,date:string,value:number,note:string,requestId:string){
 if(!authClient)throw new AuthenticationRequired();
 const{error}=await authClient.rpc('rassan_register_kpi_value',{
  p_org:orgId,p_kpi:kpiId,p_date:date,p_value:value,p_note:note,p_request:requestId,
 }).abortSignal(AbortSignal.timeout(12000)).retry(false);
 fail(error);
}

export async function savePortalKpiCard(organizationId:string,card:Card){
 if(!authClient)throw new AuthenticationRequired();
 const{error}=await authClient.from('kpi_dashboard_cards').upsert({
  organization_id:organizationId,id:card.id,kpi_id:card.kpiId,kind:card.kind,theme:card.theme??null,labels:card.labels??true,
 },{onConflict:'organization_id,id'}).abortSignal(AbortSignal.timeout(12000)).retry(false);
 fail(error);
}

export async function deletePortalKpiCard(organizationId:string,cardId:string){
 if(!authClient)throw new AuthenticationRequired();
 const{error}=await authClient.from('kpi_dashboard_cards').delete().eq('organization_id',organizationId).eq('id',cardId)
  .abortSignal(AbortSignal.timeout(12000)).retry(false);
 fail(error);
}
type KpiProfilePatch=Pick<KPI,'name'|'code'|'description'|'formula_text'|'unit'|'frequency'|'data_source'|'target_value'|'readiness_status'>;
export async function savePortalKpiProfile(orgId:string,before:KPI,patch:KpiProfilePatch){
 if(!authClient)throw new AuthenticationRequired();
 if(!before.updated_at)throw Error('پیش از ویرایش، شناسنامه را دوباره بار کنید.');
 const{data,error}=await authClient.from('kpis').update({...patch,updated_at:new Date().toISOString()})
  .eq('organization_id',orgId).eq('id',before.id).eq('updated_at',before.updated_at).select('id')
  .abortSignal(AbortSignal.timeout(12000)).retry(false);
 fail(error);
 if(data?.length!==1)throw Error('شناسنامه تغییر کرده یا دسترسی شما معتبر نیست. صفحه را دوباره بار کنید.');
}
export async function savePortalApqc(orgId:string,processId:string,code:string){
 if(!authClient)throw new AuthenticationRequired();
 const table=authClient.from('process_apqc_classifications');
 const request=code?table.upsert({organization_id:orgId,process_id:processId,apqc_code:code},{onConflict:'organization_id,process_id'}):
  table.delete().eq('organization_id',orgId).eq('process_id',processId);
 const{error}=await request.abortSignal(AbortSignal.timeout(12000)).retry(false);
 fail(error);
}

export async function savePortalGovernance(orgId:string,processId:string,section:'raci'|'doa',id:string,fields:Record<string,string|null>|null){
 if(!authClient)throw new AuthenticationRequired();
 const table=authClient.from(section==='raci'?'raci_rows':'authority_rows');
 const request=fields===null?table.delete().eq('organization_id',orgId).eq('process_id',processId).eq('id',id):
  id?table.update(fields).eq('organization_id',orgId).eq('process_id',processId).eq('id',id):
  table.insert({...fields,organization_id:orgId,process_id:processId});
 const{data,error}=await request.select('id').abortSignal(AbortSignal.timeout(12000)).retry(false);
 fail(error);
 if(data?.length!==1)throw Error('ردیف تغییر کرده یا دسترسی شما معتبر نیست.');
}
export async function loadLivePages():Promise<Data>{const client=authClient;if(!client)throw Error('ورود پیکربندی نشده است.');const identity=await verifiedSession();
 if(!identity)throw new AuthenticationRequired();
 const membership=await membershipFor(identity.user.id);
 if(!membership)throw new AuthenticationRequired('برای این حساب دسترسی فعال به سازمان ثبت نشده است.');
 const {role,personId}=membership;
 const get=async<T,>(table:string,select='*'):Promise<T[]>=>{const{data,error}=await client.from(table).select(select).eq(table==='organizations'?'id':'organization_id',org()).abortSignal(AbortSignal.timeout(12000)).retry(false).returns<T[]>();fail(error);return data??[];};
 const[organizations,units,nodes,profiles,kpis,links,documents,references,relations,requirements,trainingVideos,positions,kpiOrgLinks]=await Promise.all([get<Data['organization']>('organizations','id,name,display_name,primary_color,logo_data_url'),get<NonNullable<Data['units']>[number]>('org_units'),get<NonNullable<Data['nodes']>[number]>('process_nodes'),get<NonNullable<Data['profiles']>[number]>('process_profiles'),get<NonNullable<Data['kpis']>[number]>('kpis'),get<NonNullable<Data['links']>[number]>('process_kpis'),get<NonNullable<Data['documents']>[number]>('documents'),get<NonNullable<Data['references']>[number]>('bpms_references'),get<NonNullable<Data['relations']>[number]>('process_relations'),get<NonNullable<Data['requirements']>[number]>('kpi_data_requirements'),get<NonNullable<Data['trainingVideos']>[number]>('process_training_videos'),get<Data['positions'][number]>('positions'),get<NonNullable<Data['kpiOrgLinks']>[number]>('kpi_org_links')]);
 const [accessResult,okrResult]=await Promise.all([
  client.rpc('rassan_access_context',{p_org:org()}).abortSignal(AbortSignal.timeout(12000)).retry(false),
  client.rpc('rassan_okr_portfolio',{p_org:org()}).abortSignal(AbortSignal.timeout(12000)).retry(false),
 ]);
 fail(accessResult.error);
 fail(okrResult.error);
 if(!accessResult.data)throw new AuthenticationRequired('دسترسی به سازمان در این نشست معتبر نیست.');
 const authorization=accessResult.data as PortalAuthorization;
 const okr=decodePortalOkr(okrResult.data);
 if(!organizations.length)throw new AuthenticationRequired('دسترسی به سازمان در این نشست معتبر نیست.');
 const [persons,assignments,powerBiReports,kpiSeries,dashboardCards,raci,authority,apqc]=await Promise.all([
  get<NonNullable<Data['persons']>[number]>('persons'),
  get<NonNullable<Data['assignments']>[number]>('assignments'),
  authorization.powerBi?get<PowerBiReport>('power_bi_reports','id,name,embed,guide,area,description'):Promise.resolve([]),
  client.rpc('rassan_kpi_series',{p_org:org()}).abortSignal(AbortSignal.timeout(12000)).retry(false),
  get<Omit<Card,'kpiId'|'theme'>&{kpi_id:string;theme:Card['theme']|null}>('kpi_dashboard_cards','id,kpi_id,kind,theme,labels'),
  get<RelationalRaci>('raci_rows','id,process_id,activity_label,role_label_or_position_id,raci_type,note'),
  get<RelationalDoa>('authority_rows','id,process_id,decision_subject,role_label_or_position_id,authority_type,limit_or_condition,notes'),
  get<{process_id:string;apqc_code:string}>('process_apqc_classifications','process_id,apqc_code'),
 ]);
 fail(kpiSeries.error);
 const kpiMeasurements=(kpiSeries.data??[]) as PortalKpiMeasurement[];
 const kpiDashboardCards=dashboardCards.map(({id,kpi_id,kind,theme,labels})=>({id,kpiId:kpi_id,kind,theme:theme??undefined,labels}));
 return{authorization,okr,governance:mapRelationalGovernance(nodes,raci,authority,apqc),governanceRows:{raci,doa:authority},responsibilities:[...raci,...authority],powerBiReports,kpiMeasurements,kpiDashboardCards,organization:organizations[0],units:[...units].sort((a,b)=>a.sort_order-b.sort_order),nodes:[...nodes].sort((a,b)=>(a.code??'').localeCompare(b.code??'')),profiles,kpis,links,documents,references,relations,requirements,trainingVideos,positions,kpiOrgLinks,persons,assignments,user:{id:identity.user.id,personId,name:role==='ADMIN'?'مدیر سازمان':role==='VIEWER'?'مشاهده‌گر':'کاربر واردشده',email:identity.user.email??'',role},dataSource:'live'}as Data;
}
const fieldSets:Record<string,string[]>={'org-units':['name','code','parent_id'],positions:['title','org_unit_id','reports_to_position_id'],persons:['display_name','email','phone','extension','avatar_data_url'],assignments:['person_id','position_id'],organization:['name','display_name','primary_color','logo_data_url'],'training-videos':['process_id','title','external_url'],profiles:['objective','start_event','end_event','inputs','outputs','roles','expected_outcome','notes']};
export async function mutatePages(path:string,method:string,value?:unknown){if(!authClient)throw Error('ورود پیکربندی نشده است.');const identity=await verifiedSession();if(!identity||(await membershipFor(identity.user.id))?.role!=='ADMIN')throw Error('فقط مدیر تأییدشده اجازهٔ ثبت تغییرات دارد.');
 const [kind,id]=path.split('/');
 if(id&&!/^[0-9a-f-]{36}$/i.test(id))throw Error('شناسه معتبر نیست.');
 const input=value&&typeof value==='object'?value as Record<string,unknown>:{};
 const scope=org();
 if(kind==='relations'){
  const table='process_relations';
  if(method==='DELETE'&&id){
   const{data,error}=await authClient.from(table).delete().eq('organization_id',scope).eq('id',id).select('id');fail(error);
   if(!data?.length)throw Error('ارتباط پیدا نشد یا مجوز حذف وجود ندارد.');
   return{ok:true};
  }
  if((method==='POST'&&!id)||(method==='PATCH'&&id)){
   const source=input.source_process_id,target=input.target_process_id,type=input.relation_type,note=input.note;
   if(typeof source!=='string'||typeof target!=='string'||typeof type!=='string'||!['RELATED','PREREQUISITE','INPUT_FROM','OUTPUT_TO'].includes(type)||source===target||![source,target].every(v=>/^[0-9a-f-]{36}$/i.test(v)))throw Error('مبدأ، مقصد یا نوع رابطه معتبر نیست.');
   if(note!==undefined&&note!==null&&(typeof note!=='string'||note.length>400))throw Error('توضیح رابطه باید حداکثر ۴۰۰ کاراکتر باشد.');
   const{data:nodes,error:nodeError}=await authClient.from('process_nodes').select('id').eq('organization_id',scope).eq('kind','PROCESS').in('id',[source,target]);fail(nodeError);
   if(nodes?.length!==2)throw Error('فرآیند مبدأ و مقصد باید در همین سازمان وجود داشته باشند.');
   const record={source_process_id:source,target_process_id:target,relation_type:type,note:typeof note==='string'?note.trim()||null:null};
   const query=authClient.from(table);
   if(method==='POST'){
    const{data,error}=await query.insert({...record,organization_id:scope}).select().single();fail(error);return{record:data};
   }
   const{data,error}=await query.update(record).eq('organization_id',scope).eq('id',id).select().single();fail(error);
   return{record:data};
  }
  throw Error('عملیات ارتباط فرآیندها معتبر نیست.');
 }
 const allowed=fieldSets[kind];
 if(!allowed)throw Error('عملیات پشتیبانی نمی‌شود.');
 const clean:Record<string,string|null>={};for(const field of allowed)if(field in input){const v=input[field];if(v!==null&&typeof v!=='string')throw Error('مقدار فیلد معتبر نیست.');if(typeof v==='string'&&v.length>(kind==='profiles'?4000:field==='avatar_data_url'?300000:field==='logo_data_url'?1400000:field==='email'?254:field==='external_url'?2048:150))throw Error('متن بیش از حد مجاز است.');clean[field]=typeof v==='string'?v.trim()||null:null;}
 if(kind==='persons'){if(clean.extension&&!/^[0-9]{1,10}$/.test(clean.extension))throw Error('داخلی باید شامل حداکثر ۱۰ رقم باشد.');if(clean.avatar_data_url&&!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(clean.avatar_data_url))throw Error('تصویر معتبر نیست.');}
 if(kind==='training-videos'&&method==='POST'){const url=new URL(clean.external_url??'');if(url.protocol!=='https:'||url.username||url.password)throw Error('نشانی ویدئو باید HTTPS و بدون نام کاربری یا رمز باشد.');}
 if(kind==='organization'&&method==='PATCH'){const{data,error}=await authClient.from('organizations').update(clean).eq('id',scope).select('id,name,display_name,primary_color,logo_data_url').single();fail(error);return{organization:data};}
 if(kind==='profiles'&&id&&method==='PUT'){const p=await authClient.from('process_nodes').select('id').eq('organization_id',scope).eq('id',id).eq('kind','PROCESS').single();fail(p.error);const{data,error}=await authClient.from('process_profiles').upsert({...clean,organization_id:scope,process_id:id},{onConflict:'process_id'}).select().single();fail(error);return{profile:data};}
 const table=({'training-videos':'process_training_videos','org-units':'org_units',positions:'positions',persons:'persons',assignments:'assignments'}as Record<string,string>)[kind];if(!table)throw Error('عملیات معتبر نیست.');
 if(method==='POST'&&!id){const{data,error}=await authClient.from(table).insert({...clean,organization_id:scope}).select().single();fail(error);return{record:data};}
 if(method==='PATCH'&&id){const{data,error}=await authClient.from(table).update(clean).eq('organization_id',scope).eq('id',id).select().single();fail(error);return{record:data};}
 if(method==='DELETE'&&id){const{data,error}=await authClient.from(table).delete().eq('organization_id',scope).eq('id',id).select('id');fail(error);if(!data?.length)throw Error('رکورد پیدا نشد یا اجازهٔ حذف ندارید.');return{ok:true};}
 throw Error('عملیات پشتیبانی نمی‌شود.');
}
