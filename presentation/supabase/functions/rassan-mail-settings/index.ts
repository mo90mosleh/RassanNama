import ipaddr from 'ipaddr.js';
import nodemailer from 'nodemailer';
import {createMailSettingsHandler,unseal,type RecordState,type Settings} from './handler.ts';
import {createRecoveryHandler} from './recovery.ts';

declare const EdgeRuntime:{waitUntil(task:Promise<unknown>):void};

const env=(key:string)=>Deno.env.get(key)??'';
const list=(key:string)=>env(key).split(',').map(value=>value.trim()).filter(Boolean);
const organization=env('RASSAN_PORTAL_ORGANIZATION_ID');
const url=env('SUPABASE_URL'), anonKey=env('SUPABASE_ANON_KEY'), serviceKey=env('SUPABASE_SERVICE_ROLE_KEY');

function ipFor(settings:Settings){
  const endpoints=JSON.parse(env('RASSAN_SMTP_ENDPOINTS')||'{}') as Record<string,string>;
  const endpoint=settings.host+':'+settings.port;
  const ip=Object.hasOwn(endpoints,endpoint)?endpoints[endpoint]:'';
  if(!ipaddr.isValid(ip))throw Error('SMTP_ENDPOINT');
  const range=ipaddr.process(ip).range();
  const internal=env('RASSAN_SMTP_ON_PREMISES')==='true'&&(range==='private'||range==='uniqueLocal');
  if(range!=='unicast'&&!internal)throw Error('SMTP_ENDPOINT');
  if(settings.encryption==='none'&&env('RASSAN_SMTP_ALLOW_PLAINTEXT_RELAY')!=='true')throw Error('SMTP_ENDPOINT');
  return ip;
}

function rest(path:string,method:string,body?:unknown,authorization='Bearer '+serviceKey,key=serviceKey){
  return fetch(new URL('/rest/v1/'+path,url),{
    method,headers:{authorization,apikey:key,'content-type':'application/json',Prefer:'return=representation'},
    ...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(10000),
  });
}

async function isAdmin(authorization:string){
  if(!url||!organization||!anonKey||!serviceKey)return false;
  const response=await rest('rpc/rassan_mail_admin','POST',{p_org:organization},authorization,anonKey);
  return response.ok&&await response.json()===true;
}

async function current(){
  const result=await rest('rassan_mail_settings?organization_id=eq.'+encodeURIComponent(organization),'GET');
  if(!result.ok)throw Error('SMTP_STORAGE');
  const rows=await result.json() as RecordState[];
  return rows[0]??null;
}

async function send(settings:Settings,password:string|null,recipient?:string,mail={subject:'پیام آزمایشی نما',text:'این پیام برای بررسی ارسال ایمیل از پرتال راسان است.'}){
  const transport=nodemailer.createTransport({
    host:ipFor(settings),port:settings.port,secure:settings.encryption==='tls',
    requireTLS:settings.encryption==='starttls',ignoreTLS:settings.encryption==='none',
    connectionTimeout:7000,greetingTimeout:7000,socketTimeout:10000,
    tls:{servername:settings.host,minVersion:'TLSv1.2',rejectUnauthorized:true},
    auth:settings.auth&&password?{user:settings.username,pass:password}:undefined,
    disableFileAccess:true,disableUrlAccess:true,
  });
  try{
    if(!recipient){await transport.verify();return;}
    const result=await transport.sendMail({
      from:{name:settings.senderName,address:settings.sender},to:{name:'',address:recipient},...mail,
    });
    if(!result.accepted.length||result.rejected.length)throw Error('SMTP_REJECTED');
  }finally{transport.close();}
}

const mailSettings=createMailSettingsHandler({
  origins:list('RASSAN_PORTAL_ORIGINS'),
  testRecipients:list('RASSAN_SMTP_TEST_RECIPIENTS'),
  cipherKey:env('RASSAN_SMTP_KEY'),
  isAdmin,
  current,
  async save(state,previousRevision){
    const path=previousRevision?'rassan_mail_settings?organization_id=eq.'+encodeURIComponent(organization)
      +'&revision=eq.'+encodeURIComponent(previousRevision):'rassan_mail_settings';
    const response=await rest(path,previousRevision?'PATCH':'POST',{...state,organization_id:organization});
    return response.ok&&(await response.json()).length===1;
  },
  verifyEndpoint:ipFor,
  send,
});

function authRequest(path:string,method:string,key:string,body?:unknown,token=key){
  return fetch(new URL('/auth/v1/'+path,url),{
    method,headers:{authorization:'Bearer '+token,apikey:key,'content-type':'application/json'},
    ...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(10000),
  });
}

async function recoverySmtp(){
  if(env('RASSAN_PASSWORD_RECOVERY_ENABLED')!=='true'||!url||!organization||!anonKey||!serviceKey)return null;
  const state=await current();
  if(!state?.enabled||!state.verified_at||state.settings.encryption==='none')return null;
  ipFor(state.settings);
  const password=state.password_ciphertext?await unseal(state.password_ciphertext,env('RASSAN_SMTP_KEY')):null;
  if(state.settings.auth&&!password)return null;
  return {settings:state.settings,password};
}

const recovery=createRecoveryHandler({
  origins:list('RASSAN_PORTAL_ORIGINS'),
  callback:env('RASSAN_PASSWORD_RECOVERY_CALLBACK'),
  signingKey:env('RASSAN_PASSWORD_RECOVERY_KEY'),
  defer:typeof EdgeRuntime==='undefined'?undefined:task=>EdgeRuntime.waitUntil(task),
  async available(){return Boolean(await recoverySmtp());},
  isAdmin,
  async reserve(input){
    const response='target' in input
      ? await rest('rpc/rassan_reserve_admin_reset','POST',{p_org:organization,p_target:input.target})
      : await rest('rpc/rassan_reserve_self_recovery','POST',{p_org:organization,p_username:input.username,p_email:input.email});
    if(!response.ok)return null;
    return (await response.json())[0]??null;
  },
  async generate(identity){
    const result=await authRequest('admin/generate_link','POST',serviceKey,{type:'recovery',email:identity.auth_email});
    if(!result.ok)return null;
    const data=await result.json();
    return typeof data.id==='string'&&typeof data.hashed_token==='string'?{id:data.id,hashedToken:data.hashed_token}:null;
  },
  async deliver({to,username,link}){
    const relay=await recoverySmtp();
    if(!relay)throw Error('RECOVERY_DISABLED');
    const account=username?'نام کاربری درخواست‌شده '+username+' است.\n':'';
    await send(relay.settings,relay.password,to,{
      subject:'بازیابی رمز پرتال راسان',
      text:account+'برای ثبت رمز جدید از نشانی زیر استفاده کنید. این پیوند تا ۱۵ دقیقه معتبر است.\n'+link+
        '\nاگر خودتان درخواست نداده‌اید یا مدیر سامانه با شما هماهنگ نکرده است، این پیام را نادیده بگیرید.',
    });
  },
  async update(userId,hashedToken,password){
    const active=await rest('rpc/rassan_recovery_member_active','POST',{p_org:organization,p_user:userId});
    if(!active.ok||await active.json()!==true)return false;
    const verified=await authRequest('verify','POST',anonKey,{type:'recovery',token_hash:hashedToken});
    if(!verified.ok)return false;
    const session=await verified.json();
    if(session.user?.id!==userId||typeof session.access_token!=='string')return false;
    const result=await authRequest('user','PUT',anonKey,{password},session.access_token);
    if(!result.ok)return false;
    const account=await result.json();
    if((account.user??account).id!==userId)return false;
    // The database cutoff denies every existing portal session even if Auth logout is unavailable.
    await authRequest('logout?scope=global','POST',anonKey,undefined,session.access_token).catch(()=>undefined);
    return true;
  },
});

Deno.serve(request=>new URL(request.url).pathname.endsWith('/recovery')?recovery(request):mailSettings(request));
