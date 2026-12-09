import {VerifiedAccountEnrollment} from './VerifiedAccountEnrollment';
import {useEffect,useState} from 'react';
import {authClient,signOut} from './auth';
import {Modal} from './Modal';
import {config} from './api';
import type {Data} from './types';

type AccountRow={user_id:string;username:string|null;role:'ADMIN'|'VIEWER'|'EMPLOYEE';person_id:string|null;active:boolean};
type Action='activate'|'deactivate'|'revoke'|'promote'|'demote'|'reset';
const roles={ADMIN:'مدیر',VIEWER:'مشاهده‌گر',EMPLOYEE:'حساب کارکنان'};
const actions={activate:'فعال‌سازی',deactivate:'غیرفعال‌سازی',revoke:'لغو نشست‌ها',promote:'اعطای دسترسی مدیریت',demote:'حذف دسترسی مدیریت',reset:'درخواست بازنشانی رمز'};

export function AccountAccess({data}:{data:Data}){
  const orgId=data.organization.id;
  const [accounts,setAccounts]=useState<AccountRow[]|null>(null);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [pending,setPending]=useState(false);
  const [confirm,setConfirm]=useState<{account:AccountRow;action:Action}|null>(null);

  async function readAccounts(){
    if(!authClient)throw Error('ارتباط با سامانه ورود برقرار نیست.');
    const {data,error}=await authClient.rpc('rassan_account_directory',{p_org:orgId})
      .abortSignal(AbortSignal.timeout(10000)).retry(false);
    if(error)throw Error('دریافت فهرست حساب‌ها انجام نشد.');
    return data as AccountRow[];
  }

  useEffect(()=>{
    let current=true;
    void readAccounts().then(
      accounts=>{if(current)setAccounts(accounts);},
      error=>{if(current)setError(error.message);},
    );
    return()=>{current=false;};
  },[orgId]);

  async function change(){
    if(!authClient||pending||!confirm)return;
    const {account,action}=confirm;
    setPending(true);
    setMessage('');
    setError('');
    try{
      if(action==='reset'){
        const {error}=await authClient.functions.invoke('rassan-mail-settings/recovery',{
          body:{action:'admin_reset',target:account.user_id},signal:AbortSignal.timeout(30000),
        });
        if(error)throw Error('درخواست بازنشانی ثبت نشد. فعال بودن بازیابی را بررسی کنید.');
        setConfirm(null);
        setMessage('درخواست ثبت شد. اگر حساب و ایمیل آن تأیید شده باشند، پیوند به نشانی همان حساب ارسال می‌شود.');
        return;
      }
      const changeRole=action==='promote'||action==='demote';
      const args=changeRole?{p_org:orgId,p_user:account.user_id,p_admin:action==='promote'}:
        {p_org:orgId,p_user:account.user_id,p_action:action};
      const {error}=await authClient.rpc(changeRole?'rassan_change_personal_admin':'rassan_change_account_access',args).abortSignal(AbortSignal.timeout(10000)).retry(false);
      if(error)throw Error('تغییر دسترسی انجام نشد.');
      setConfirm(null);
      setMessage('وضعیت دسترسی به‌روزرسانی شد.');
      if(action==='revoke'&&account.user_id===data.user.id)await signOut();
      else setAccounts(await readAccounts());
    }catch(error){
      setError(error instanceof Error?error.message:'تغییر دسترسی انجام نشد.');
    }finally{setPending(false);}
  }

  const name=(account:AccountRow)=>account.username??
    data.persons.find(person=>person.id===account.person_id)?.display_name??roles[account.role];

  return <section className="panel padded" aria-labelledby="account-access-title">
    <h2 id="account-access-title">دسترسی حساب‌ها</h2>
    {message&&<p role="status">{message}</p>}
    {error&&!confirm&&<p role="alert">{error}</p>}
    {!accounts&&!error&&<p role="status">در حال دریافت حساب‌ها…</p>}
    {accounts?.length===0&&<p>حسابی برای نمایش وجود ندارد.</p>}
    {accounts?.length ? <table>
      <thead><tr><th scope="col">حساب</th><th scope="col">نقش</th><th scope="col">وضعیت</th><th scope="col">اقدام</th></tr></thead>
      <tbody>{accounts.map(account=>{
        const own=account.user_id===data.user.id;
        return <tr key={account.user_id}>
          <td>{name(account)}</td><td>{roles[account.role]}</td><td>{account.active?'فعال':'غیرفعال'}</td>
          <td>
            {!own&&<button type="button" className="text-button"
              onClick={()=>setConfirm({account,action:account.active?'deactivate':'activate'})}>
              {account.active?actions.deactivate:actions.activate}
            </button>}
            {account.active&&<button type="button" className="text-button"
              onClick={()=>setConfirm({account,action:'revoke'})}>{actions.revoke}</button>}
            {config.passwordRecoveryEnabled&&account.active&&account.username&&account.role!=='ADMIN'&&
              <button type="button" className="text-button" onClick={()=>setConfirm({account,action:'reset'})}>{actions.reset}</button>}
            {!own&&account.person_id&&account.role!=='VIEWER'&&<button type="button" className="text-button"
              onClick={()=>setConfirm({account,action:account.role==='ADMIN'?'demote':'promote'})}>
              {account.role==='ADMIN'?actions.demote:actions.promote}
            </button>}
          </td>
        </tr>;
      })}</tbody>
    </table> :null}
    {accounts&&<VerifiedAccountEnrollment data={data} canClaimAdmin={accounts.some(account=>
      account.user_id===data.user.id&&account.role==='ADMIN'&&!account.person_id&&!account.username
    )} onChange={async()=>setAccounts(await readAccounts())}/>}
    {confirm&&<Modal className="panel padded" label="تأیید تغییر دسترسی" onClose={()=>{if(!pending)setConfirm(null);}}>
      <h2>{actions[confirm.action]} {name(confirm.account)}</h2>
      <p>{confirm.action==='reset'?'پیوند به ایمیل تأییدشدهٔ همین حساب ارسال می‌شود. نشست‌های فعلی پس از تغییر رمز لغو می‌شوند.':
        'نشست‌های فعلی این حساب دیگر به داده‌های سازمان دسترسی نخواهند داشت.'}</p>
      {error&&<p role="alert">{error}</p>}
      <button type="button" className="primary" disabled={pending} onClick={()=>void change()}>تأیید</button>
      <button type="button" className="text-button" disabled={pending} onClick={()=>setConfirm(null)}>انصراف</button>
    </Modal>}
  </section>;
}
