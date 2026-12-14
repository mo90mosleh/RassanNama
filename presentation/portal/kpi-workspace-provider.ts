import {authClient} from './auth';
import type {Data} from './types';
import type {CommercialKpiV2Profile,CommercialKpiDashboardV4Data,CommercialKpiWidgetV4} from './demo-kpi-contract';
type RecordArgs = {p_kpi:string;p_subject:string;p_date:string;p_value:number;p_expected:number;p_note?:string};
type ImportRow = {kpi_id:string;subject_id:string;date:string;value:number;note?:string};

export function rassanKpiV110(data:Data) {
 return window.__PORTAL_CONFIG__.rassanKpiV110===true && Boolean(data.authorization)
   && !new URLSearchParams(location.search).has('legacyKpi');
}
export function kpiProvider(data:Data) {
 async function rpc<T>(fn:string,params:Record<string,unknown>={}):Promise<T> {
   if(!authClient || !rassanKpiV110(data)) throw Error('اتصال به شاخص‌های سازمان در دسترس نیست.');
   const {data:value,error}=await authClient.rpc(fn,{p_org:data.organization.id,...params})
     .abortSignal(AbortSignal.timeout(20000)).retry(false);
   if(error?.code==='40001')throw Error('این ردیف تغییر کرده؛ دوباره بررسی کنید.');
   if(error?.code==='42501')throw Error('دسترسی لازم برای ثبت وجود ندارد.');
   if(error?.code==='22023')throw Error('بازه، تخصیص، جهت یا تناوب شاخص با شرایط ثبت سازگار نیست.');
   if(error?.code==='23505')throw Error('کد شاخص تکراری است.');
   if(error || value===null)throw Error('دریافت یا ذخیرهٔ شاخص در اتصال سازمانی انجام نشد.');
   return value as T;
 }
 const workspace=(p_kpi?:string)=>rpc<CommercialKpiDashboardV4Data>('rassan_kpi_workspace_v110',{p_kpi:p_kpi??null});
 return {
   dashboard:()=>workspace(),
   profile:(id:string)=>workspace(id),
   entry:async()=>{const r=await workspace();return {subjects:r.subjects,actuals:r.periods.filter(p=>p.kind==='ACTUAL')};},
   layout:(p_widgets:CommercialKpiWidgetV4[],p_expected:number)=>rpc<number>('rassan_kpi_layout_v110',{p_widgets,p_expected}),
   target:(r:RecordArgs)=>rpc<number>('rassan_kpi_record_v110',{...r,p_kind:'TARGET'}),
   actual:(r:RecordArgs)=>rpc<number>('rassan_kpi_record_v110',{...r,p_kind:'ACTUAL'}),
   importActuals:(p_rows:ImportRow[])=>rpc<number>('rassan_kpi_import_v110',{p_rows}),
   saveProfile:(p_profile:CommercialKpiV2Profile,id?:string,expected?:string)=>rpc<string>('rassan_kpi_save_profile_v110',{p_profile,p_id:id??null,p_expected:expected??null}),
 };
}
