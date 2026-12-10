import rassanLogo from './assets/rassan-en.png';
import namaLogo from './assets/nama-wordmark.png';
import './login.css';
import {version} from '../package.json';
import {useState, type FormEvent} from 'react';
import {authClient, signIn} from './auth';
import {config} from './api';
import type {Role} from './types';
import {Heading, Link, go, errorMessage} from './ui';
import {DashboardSlideshow} from './DashboardWidgets';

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
      await signIn(String(fields.get('identifier')??''),String(fields.get('password')??''));
      go(await refresh()==='ADMIN'?'/admin':'/organization/chart');
    }catch(error){
      setError(errorMessage(error));
    }finally{
      setPending(false);
    }
  }

  return <div className="login-layout" dir="rtl">
    <div className="login-page"><div className="login-brands" aria-label="نما برای راسان"><img src={namaLogo} alt="نما"/><span aria-hidden="true"/><img src={rassanLogo} alt="راسان"/></div>
      <Heading title="ورود به نما" description="برای دسترسی به اطلاعات سازمان وارد شوید."/>
      <section className="panel settings-panel" data-tour="portal-login">
        <form onSubmit={submit}>
          <label>نام کاربری یا ایمیل<input name="identifier" type="text" dir="ltr" required maxLength={254} autoComplete="username" autoCapitalize="none" spellCheck={false}/></label>
          <label>رمز عبور<input name="password" type="password" dir="ltr" required maxLength={128} autoComplete="current-password"/></label>
          {message&&!error&&<p role="status">{message}</p>}
          {error&&<p className="alert error" role="alert">{error}</p>}
          <button className="primary" disabled={pending||!authClient}>{pending?'در حال انجام…':'ورود'}</button>
        </form>
        {config.passwordRecoveryEnabled&&<Link className="text-button" to="/account/recovery">فراموشی رمز عبور</Link>}
        <small dir="ltr">v{version}</small>
      </section>
    </div>
    <DashboardSlideshow linkToModules={false}/>
  </div>;
}
