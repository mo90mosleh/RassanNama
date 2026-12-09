import{loadLivePages,mutatePages}from'./pages-store';
import type{Data}from './types';
export const ORG='a0000000-0000-4000-8000-000000000001';
export const config=window.__PORTAL_CONFIG__;

export async function loadData():Promise<Data>{
 if(config.mode==='public')return normalize(await loadLivePages());
 const response=await fetch('/api/data',{cache:'no-store',signal:AbortSignal.timeout(25000)});
 const data=await response.json();
 if(!response.ok)throw Error(data.error||'دریافت اطلاعات انجام نشد.');
 return normalize(data);
}
function normalize(data:Data):Data{for(const key of ['units','nodes','kpis','links','documents','profiles','positions','persons','assignments','kpiOrgLinks']as const)data[key]??=[];return data;}
export async function mutate(path:string,method:string,value?:unknown){if(config.authEnabled)return mutatePages(path,method,value);if(config.mode!=='private')throw Error('برای ثبت تغییرات وارد پنل مدیریت شوید.');const r=await fetch('/api/'+path,{method,headers:{'Content-Type':'application/json'},body:value===undefined?undefined:JSON.stringify(value)});let result;try{result=await r.json();}catch{throw Error('پاسخ سامانه قابل دریافت نیست. دوباره تلاش کنید.');}if(!r.ok)throw Error(result.error||'ذخیره انجام نشد.');return result;}
