import {useLayoutEffect,useState,type FormEvent} from 'react';
import {config} from './api';
import {Heading,Link,routeQuery} from './ui';

async function submitRecovery(action:Record<string,string>){
  if(!config.url||!config.publishableKey)throw Error('RECOVERY_DISABLED');
  const result=await fetch(new URL('/functions/v1/rassan-mail-settings/recovery',config.url),{
    method:'POST',headers:{apikey:config.publishableKey,'Content-Type':'application/json'},
    body:JSON.stringify(action),signal:AbortSignal.timeout(30000),credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
  });
  if(!result.ok)throw Error('RECOVERY_FAILED');
}

export function PasswordRecovery(){
  const [challenge]=useState(()=>routeQuery().get('challenge')??'');
  const [pending,setPending]=useState(false);
  const [success,setSuccess]=useState(false);
  const [error,setError]=useState('');

  useLayoutEffect(()=>{
    if(!challenge)return;
    const url=new URL(location.href);
    const [path,query]=url.hash.split('?');
    const params=new URLSearchParams(query);
    params.delete('challenge');
    url.hash=path+(params.size?'?'+params.toString():'');
    history.replaceState(history.state,'',url);
  },[challenge]);

  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(pending)return;
    const fields=new FormData(event.currentTarget);
    const password=String(fields.get('password')??'');
    if(challenge&&(password!==fields.get('confirm')||[...password].length<12
      ||new TextEncoder().encode(password).byteLength>72||!/\p{L}/u.test(password)||!/\p{N}/u.test(password))){
      setError('رمز جدید باید با تکرار آن یکسان باشد، دست‌کم ۱۲ نویسه و حداکثر ۷۲ بایت داشته باشد و شامل حرف و عدد باشد.');
      return;
    }
    setPending(true);setError('');
    try{
      await submitRecovery(challenge?{action:'complete',challenge,password}:{action:'request',
        username:String(fields.get('username')??''),email:String(fields.get('email')??'')});
      setSuccess(true);
    }catch{
      setError(challenge?'ثبت رمز انجام نشد. می‌توانید پیوند تازه درخواست کنید.':'درخواست ثبت نشد. بعداً دوباره تلاش کنید یا با مدیر سامانه تماس بگیرید.');
    }finally{setPending(false);}
  }

  return <>
    <Heading title={challenge?'ثبت رمز جدید':'بازیابی رمز عبور'}/>
    <section className="panel settings-panel">
      {success?<p role="status">{challenge?'رمز جدید ثبت شد. برای ورود از رمز جدید استفاده کنید.':
        'اگر نام کاربری و ایمیل با حساب تأییدشده مطابقت داشته باشد، پیوند بازیابی به همان نشانی ارسال می‌شود.'}</p>:
      <form onSubmit={submit}>{challenge?<>
        <label>رمز جدید<input name="password" type="password" autoComplete="new-password" dir="ltr" required maxLength={72}/></label>
        <label>تکرار رمز جدید<input name="confirm" type="password" autoComplete="new-password" dir="ltr" required maxLength={72}/></label>
      </>:<>
        <label>نام کاربری<input name="username" autoComplete="username" dir="ltr" required maxLength={64}/></label>
        <label>ایمیل تأییدشدهٔ همین حساب<input name="email" type="email" autoComplete="email" dir="ltr" required maxLength={254}/></label>
      </>}
      {error&&<p role="alert" className="alert error">{error}</p>}
      <button className="primary" disabled={pending}>{challenge?'ثبت رمز جدید':'درخواست پیوند بازیابی'}</button>
      </form>}
      {challenge&&error&&<button className="text-button" type="button" onClick={()=>location.reload()}>درخواست پیوند تازه</button>}
      <Link className="text-button" to="/login">بازگشت به ورود</Link>
    </section>
  </>;
}
