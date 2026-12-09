import {useState,type FormEvent} from 'react';
import {authClient,verifiedSession} from './auth';
import {go,Heading} from './ui';

export function PasswordChange(){
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');

  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!authClient||pending)return;
    const fields=new FormData(event.currentTarget);
    const current=String(fields.get('current')??'');
    const password=String(fields.get('password')??'');
    if(password!==fields.get('confirm')||password===current||[...password].length<12
      ||new TextEncoder().encode(password).byteLength>72||!/\p{L}/u.test(password)||!/\p{N}/u.test(password)){
      setError('رمز جدید باید متفاوت و مطابق تکرار آن باشد، دست‌کم ۱۲ نویسه و حداکثر ۷۲ بایت داشته باشد و شامل حرف و عدد باشد.');
      return;
    }
    setPending(true);setError('');
    try{
      const identity=await verifiedSession();
      if(!identity){go('/login');return;}
      const {data,error}=await authClient.auth.updateUser({current_password:current,password});
      if(error||data.user?.id!==identity.user.id){
        setError('تغییر رمز انجام نشد. رمز فعلی و معتبر بودن نشست را بررسی کنید.');
        return;
      }
      await authClient.auth.signOut({scope:'global'});
      go('/login');
    }catch{setError('تغییر رمز انجام نشد. وضعیت حساب را پس از ورود دوباره بررسی کنید.');}
    finally{setPending(false);}
  }

  return <>
    <Heading title="تغییر رمز عبور" description="برای تغییر رمز، رمز فعلی را وارد کنید. پس از تغییر، دوباره وارد شوید."/>
    <section className="panel settings-panel">
      <form onSubmit={submit}>
        <label>رمز فعلی<input name="current" type="password" autoComplete="current-password" required dir="ltr" maxLength={128}/></label>
        <label>رمز جدید<input name="password" type="password" autoComplete="new-password" required dir="ltr" maxLength={72}/></label>
        <label>تکرار رمز جدید<input name="confirm" type="password" autoComplete="new-password" required dir="ltr" maxLength={72}/></label>
        {error&&<p role="alert" className="alert error">{error}</p>}
        <button className="primary" disabled={pending}>ذخیرهٔ رمز جدید</button>
      </form>
    </section>
  </>;
}
