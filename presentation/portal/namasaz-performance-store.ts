import{authClient,verifiedSession,AuthenticationRequired}from'./auth';
import type{WizardReceipt}from'./namasaz-records';
type Kind='kpi_create'|'kpi_edit'|'card'|'objective'|'key_result';
export async function capturePerformance(organization:string,kind:Kind,payload:Record<string,unknown>,href:string):Promise<WizardReceipt>{
 if(!authClient)throw new AuthenticationRequired();
 const{data,error}=await authClient.rpc('rassan_namasaz_performance',{p_org:organization,p_kind:kind,p_payload:payload}).abortSignal(AbortSignal.timeout(15000)).retry(false);
 if(error?.code==='40001')throw Error('اطلاعات تغییر کرده است. پیش‌نمایش تازه بسازید.');
 if(error||!data?.after||!data.actor)throw Error('ثبت تراکنش نماساز انجام نشد. دسترسی، کد و محدودهٔ انتخاب‌شده را بررسی کنید.');
 return{href,undo:async()=>{
  const identity=await verifiedSession();if(!identity||identity.user.id!==data.actor)throw new AuthenticationRequired();
  const result=await authClient!.rpc('rassan_undo_namasaz_performance',{p_org:organization,p_kind:kind,p_id:String(payload.id),p_expected:data.after,p_before:data.before}).abortSignal(AbortSignal.timeout(15000)).retry(false);
  if(result.error?.code==='40001')throw Error('پس از ثبت، رکورد یا ارتباطات آن تغییر کرده است؛ واگردانی انجام نشد.');
  if(result.error?.code==='23503')throw Error('رکورد سابقه یا وابستگی دارد؛ برای حفظ سوابق، واگردانی انجام نشد.');
  if(result.error)throw Error('واگردانی انجام نشد. دسترسی و آخرین نسخهٔ اطلاعات را بررسی کنید.');
 }};
}
