import {version} from '../package.json';
import {useState, type FormEvent} from 'react';
import {authClient} from './auth';
import type {Role} from './types';
import {Heading, go, errorMessage} from './ui';

export function Login({refresh, message}: {refresh:()=>Promise<Role>;message?:string}) {
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');

  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!authClient||pending)return;
    setPending(true);
    setError('');
    const fields=new FormData(event.currentTarget);
    try{
      const {error}=await authClient.auth.signInWithPassword({
        email:String(fields.get('email')??'').trim(),
        password:String(fields.get('password')??''),
      });
      if(error)throw Error('ورود انجام نشد. اطلاعات ورود را بررسی کنید.');
      go(await refresh()==='ADMIN'?'/admin':'/organization/chart');
    }catch(error){
      setError(errorMessage(error));
    }finally{
      setPending(false);
    }
  }

  return <>
    <Heading title="ورود به نما" description="برای دسترسی به اطلاعات سازمان وارد شوید."/>
    <section className="panel settings-panel">
      <form onSubmit={submit}>
        <label>ایمیل<input name="email" type="email" dir="ltr" required maxLength={254} autoComplete="username"/></label>
        <label>رمز عبور<input name="password" type="password" dir="ltr" required maxLength={128} autoComplete="current-password"/></label>
        {message&&!error&&<p role="status">{message}</p>}
        {error&&<p className="alert error" role="alert">{error}</p>}
        <button className="primary" disabled={pending||!authClient}>{pending?'در حال انجام…':'ورود'}</button>
      </form>
      <small dir="ltr">v{version}</small>
    </section>
  </>;
}
