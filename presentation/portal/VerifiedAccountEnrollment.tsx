import {useState,type FormEvent} from 'react';
import {authClient} from './auth';
import type {Data} from './types';

export function VerifiedAccountEnrollment({data,canClaimAdmin,onChange}:{
  data:Data;canClaimAdmin:boolean;onChange:()=>Promise<void>;
}){
  const [role,setRole]=useState<'VIEWER'|'EMPLOYEE'>('EMPLOYEE');
  const [pending,setPending]=useState(false);
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const org=data.organization.id;

  async function run(action:string,payload:Record<string,string|null>,success:string){
    if(!authClient||pending)return false;
    setPending(true);setError('');setNotice('');
    try{
      const {error}=await authClient.rpc(action,{p_org:org,...payload})
        .abortSignal(AbortSignal.timeout(12000)).retry(false);
      if(error)throw Error(error.code==='23505'?'نام کاربری، هویت یا شخص قبلاً ثبت شده است.':'ثبت حساب انجام نشد. شناسهٔ تأییدشده و مجوز را بررسی کنید.');
      await onChange();setNotice(success);return true;
    }catch(error){setError(error instanceof Error?error.message:'ثبت حساب انجام نشد.');return false;}
    finally{setPending(false);}
  }

  async function enroll(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const form=event.currentTarget;
    const fields=new FormData(form);
    const saved=await run('rassan_enroll_verified_identity',{
      p_user:String(fields.get('userId')??'').trim(),
      p_role:role,p_username:role==='VIEWER'?'Viewer':String(fields.get('username')??''),
      p_person:role==='EMPLOYEE'?String(fields.get('person')??''):null,
    },'حساب غیرفعال ثبت شد.');
    if(saved)form.reset();
  }

  return <details>
    <summary>ثبت حساب تأییدشده</summary>
    <p>پس از تأیید هویت در سامانهٔ احراز هویت، شناسهٔ همان کاربر را ثبت کنید. حساب تازه غیرفعال می‌ماند تا مدیر آن را فعال کند.</p>
    {canClaimAdmin&&<button type="button" className="secondary" disabled={pending}
      onClick={()=>void run('rassan_claim_admin_username',{},'نام کاربری Admin برای حساب فعلی ثبت شد.')}>ثبت نام کاربری Admin برای حساب فعلی</button>}
    <form className="settings-panel" onSubmit={enroll}>
      <label>نوع حساب<select value={role} onChange={event=>setRole(event.target.value as 'VIEWER'|'EMPLOYEE')}>
        <option value="EMPLOYEE">حساب کارکنان</option><option value="VIEWER">حساب Viewer</option>
      </select></label>
      <label>شناسهٔ کاربر تأییدشده<input name="userId" dir="ltr" required autoComplete="off"
        pattern="[0-9A-Fa-f]{8}(?:-[0-9A-Fa-f]{4}){3}-[0-9A-Fa-f]{12}"/></label>
      {role==='EMPLOYEE'?<>
        <label>نام کاربری<input name="username" dir="ltr" required minLength={3} maxLength={64} autoComplete="off"/></label>
        <label>شخص سازمانی<select required name="person"><option value="">انتخاب شخص</option>
          {data.persons.map(person=><option key={person.id} value={person.id}>{person.display_name}</option>)}
        </select></label>
      </>:<p>نام کاربری این حساب Viewer است.</p>}
      <button className="primary" disabled={pending}>ثبت حساب غیرفعال</button>
    </form>
    {error&&<p role="alert">{error}</p>}
    {notice&&<p role="status">{notice}</p>}
  </details>;
}
