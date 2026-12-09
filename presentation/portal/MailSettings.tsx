import {useEffect,useState,type FormEvent} from 'react';
import {authClient} from './auth';

type Settings={host:string;port:number;encryption:'tls'|'starttls'|'none';auth:boolean;username:string;sender:string;senderName:string};
type State={settings:Settings|null;passwordConfigured:boolean;revision:string|null;verifiedAt:string|null;enabled:boolean};
const defaults:Settings={host:'',port:465,encryption:'tls',auth:true,username:'',sender:'',senderName:'نما'};

export function MailSettings(){
  const [state,setState]=useState<State|null>(null);
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [recipient,setRecipient]=useState('');

  async function request(action:string,values:Record<string,unknown>={}){
    if(!authClient)throw Error('ارتباط با سامانه ورود برقرار نیست.');
    const {data,error}=await authClient.functions.invoke<State>('rassan-mail-settings',{
      body:{action,revision:state?.revision??null,...values},
    });
    if(error||!data)throw Error('عملیات SMTP انجام نشد. تنظیمات، مجوز یا نتیجه آزمون را بررسی کنید.');
    setState(data);
  }

  useEffect(()=>{void request('read').catch(error=>setError(error.message));},[]);

  async function perform(action:string,values:Record<string,unknown>,notice:string){
    if(pending)return;
    setPending(true);setError('');setMessage('');
    try{await request(action,values);setMessage(notice);}
    catch(error){setError(error instanceof Error?error.message:'عملیات SMTP انجام نشد.');}
    finally{setPending(false);}
  }

  function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const form=event.currentTarget;
    const fields=new FormData(form);
    const value=(name:string)=>String(fields.get(name)??'').trim();
    const password=String(fields.get('password')??'');
    const passwordField=form.elements.namedItem('password') as HTMLInputElement;
    passwordField.value='';
    void perform('save',{settings:{host:value('host'),port:Number(value('port')),encryption:value('encryption'),
      auth:fields.has('auth'),username:value('username'),sender:value('sender'),senderName:value('senderName')},password},
    'تنظیمات ذخیره شد. پیش از فعال‌سازی، تحویل آزمایشی را بررسی کنید.');
  }

  const settings=state?.settings??defaults;
  return <details className="panel padded">
    <summary id="mail-settings-guide">تنظیمات ایمیل و SMTP</summary>
    {error&&<p role="alert">{error}</p>}
    {message&&<p role="status">{message}</p>}
    {state&&<>
      <p>{state.enabled?'SMTP فعال است.':'SMTP غیرفعال است.'}</p>
      <form className="settings-panel" key={state.revision??'new'} onSubmit={save}>
        <label>سرور SMTP<input name="host" dir="ltr" required defaultValue={settings.host}/></label>
        <label>پورت<input name="port" type="number" required min={1} max={65535} defaultValue={settings.port}/></label>
        <label>رمزنگاری<select name="encryption" defaultValue={settings.encryption}>
          <option value="tls">SSL/TLS</option><option value="starttls">STARTTLS</option><option value="none">رله بدون رمزنگاری</option>
        </select></label>
        <label><input name="auth" type="checkbox" defaultChecked={settings.auth}/> احراز هویت SMTP</label>
        <label>نام کاربری SMTP<input name="username" dir="ltr" defaultValue={settings.username}/></label>
        <label>رمز SMTP<input name="password" type="password" autoComplete="new-password" dir="ltr"
          placeholder={state.passwordConfigured?'رمز قبلاً ذخیره شده است':undefined}/></label>
        <label>ایمیل فرستنده<input name="sender" type="email" required defaultValue={settings.sender}/></label>
        <label>نام فرستنده<input name="senderName" defaultValue={settings.senderName}/></label>
        <button className="primary" disabled={pending}>ذخیره تنظیمات SMTP</button>
      </form>
      {state.settings&&<>
        <button type="button" className="secondary" disabled={pending}
          onClick={()=>void perform('test_connection',{},'اتصال SMTP آزمایش شد.')}>آزمون اتصال</button>
        <form className="settings-panel" onSubmit={event=>{event.preventDefault();void perform('test_delivery',{recipient},'تحویل آزمایشی پذیرفته شد.');}}>
          <label>گیرندهٔ آزمایشی مجاز<input type="email" required value={recipient} onChange={event=>setRecipient(event.target.value)}/></label>
          <button className="secondary" disabled={pending}>ارسال ایمیل آزمایشی</button>
        </form>
        <button type="button" className="secondary" disabled={pending||(!state.verifiedAt&&!state.enabled)}
          onClick={()=>void perform('enable',{enabled:!state.enabled},'وضعیت SMTP ذخیره شد.')}>
          {state.enabled?'غیرفعال‌سازی SMTP':'فعال‌سازی SMTP'}
        </button>
      </>}
    </>}
  </details>;
}
