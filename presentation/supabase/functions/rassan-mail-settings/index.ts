import ipaddr from 'ipaddr.js';
import nodemailer from 'nodemailer';
import {createMailSettingsHandler,type RecordState,type Settings} from './handler.ts';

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

Deno.serve(createMailSettingsHandler({
  origins:list('RASSAN_PORTAL_ORIGINS'),
  testRecipients:list('RASSAN_SMTP_TEST_RECIPIENTS'),
  cipherKey:env('RASSAN_SMTP_KEY'),
  async isAdmin(authorization){
    if(!url||!organization||!anonKey||!serviceKey)return false;
    const response=await rest('rpc/rassan_mail_admin','POST',{p_org:organization},authorization,anonKey);
    return response.ok&&await response.json()===true;
  },
  async current(){
    const result=await rest('rassan_mail_settings?organization_id=eq.'+encodeURIComponent(organization),'GET');
    if(!result.ok)throw Error('SMTP_STORAGE');
    const rows=await result.json() as RecordState[];
    return rows[0]??null;
  },
  async save(state,previousRevision){
    const path=previousRevision?'rassan_mail_settings?organization_id=eq.'+encodeURIComponent(organization)
      +'&revision=eq.'+encodeURIComponent(previousRevision):'rassan_mail_settings';
    const response=await rest(path,previousRevision?'PATCH':'POST',{...state,organization_id:organization});
    return response.ok&&(await response.json()).length===1;
  },
  verifyEndpoint:ipFor,
  async send(settings,password,recipient){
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
        from:{name:settings.senderName,address:settings.sender},to:{name:'',address:recipient},
        subject:'پیام آزمایشی نما',text:'این پیام برای بررسی ارسال ایمیل از پرتال راسان است.',
      });
      if(!result.accepted.length||result.rejected.length)throw Error('SMTP_REJECTED');
    }finally{transport.close();}
  },
}));
