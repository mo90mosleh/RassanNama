export type Settings = {
  host:string;port:number;encryption:'tls'|'starttls'|'none';
  auth:boolean;username:string;sender:string;senderName:string;
};
export type RecordState = {
  settings:Settings;password_ciphertext:string|null;revision:string;verified_at:string|null;enabled:boolean;
};
type Dependencies={
  origins:string[];
  cipherKey:string;
  testRecipients:string[];
  isAdmin:(authorization:string)=>Promise<boolean>;
  current:()=>Promise<RecordState|null>;
  save:(record:RecordState,previousRevision:string|null)=>Promise<boolean>;
  verifyEndpoint:(settings:Settings)=>void;
  send:(settings:Settings,password:string|null,recipient?:string)=>Promise<void>;
};

const emailPattern=/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/;
const validEmail=(email:string)=>email.length<=254&&emailPattern.test(email);

export function parseSettings(input:unknown):Settings{
  const row=input as Partial<Settings>|undefined;
  if(typeof row?.host!=='string'||!row.host||row.host.length>253||!/^[a-z0-9.:-]+$/i.test(row.host)
    ||typeof row.port!=='number'||!Number.isInteger(row.port)||row.port<1||row.port>65535
    ||!['tls','starttls','none'].includes(row.encryption??'')
    ||typeof row.auth!=='boolean'||typeof row.username!=='string'||row.username.length>254
    ||(row.auth&&(!row.username||row.encryption==='none'))
    ||typeof row.sender!=='string'||!validEmail(row.sender)
    ||typeof row.senderName!=='string'||row.senderName.length>100||/[\r\n<>]/.test(row.senderName))throw Error('SMTP_CONFIG');
  return {host:row.host.toLowerCase(),port:row.port,encryption:row.encryption!,auth:row.auth,
    username:row.auth?row.username:'',sender:row.sender,senderName:row.senderName};
}

async function key(encoded:string){
  const bytes=Uint8Array.from(atob(encoded),value=>value.charCodeAt(0));
  if(bytes.length!==32)throw Error('SMTP_KEY');
  return crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt']);
}
async function seal(value:string,encoded:string){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const result=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(encoded),new TextEncoder().encode(value));
  return btoa(String.fromCharCode(...iv,...new Uint8Array(result)));
}
export async function unseal(value:string,encoded:string){
  const data=Uint8Array.from(atob(value),character=>character.charCodeAt(0));
  const result=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12)},await key(encoded),data.slice(12));
  return new TextDecoder().decode(result);
}

function publicSettings(record:RecordState|null){
  return record?{settings:record.settings,passwordConfigured:Boolean(record.password_ciphertext),
    revision:record.revision,verifiedAt:record.verified_at,enabled:record.enabled}:
    {settings:null,passwordConfigured:false,revision:null,verifiedAt:null,enabled:false};
}

export function createMailSettingsHandler(deps:Dependencies){
  return async (request:Request)=>{
    const origin=request.headers.get('origin')??'';
    const headers=new Headers({'Content-Type':'application/json','Cache-Control':'no-store',Vary:'Origin'});
    const response=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers});
    if(!deps.origins.includes(origin))return response(403,{error:'SMTP_ORIGIN'});
    headers.set('Access-Control-Allow-Origin',origin);
    if(request.method==='OPTIONS'){
      headers.set('Access-Control-Allow-Methods','POST, OPTIONS');
      headers.set('Access-Control-Allow-Headers','authorization, apikey, content-type, x-client-info');
      return new Response(null,{status:204,headers});
    }
    if(request.method!=='POST')return response(405,{error:'SMTP_METHOD'});
    const authorization=request.headers.get('authorization');
    try{
      if(!authorization?.startsWith('Bearer ')||!await deps.isAdmin(authorization))return response(403,{error:'SMTP_ADMIN'});
      const input=await request.text();
      if(input.length>4000)return response(413,{error:'SMTP_CONFIG'});
      const body=JSON.parse(input) as {action?:string;revision?:string|null;settings?:unknown;password?:unknown;recipient?:unknown;enabled?:unknown};
      const current=await deps.current();
      if(body.action==='read')return response(200,publicSettings(current));
      if(body.revision!==(current?.revision??null))return response(409,{error:'SMTP_CHANGED'});

      if(body.action==='save'){
        const settings=parseSettings(body.settings);
        deps.verifyEndpoint(settings);
        const password=typeof body.password==='string'?body.password:'';
        if(password.length>512)return response(400,{error:'SMTP_CONFIG'});
        const sameLogin=current?.settings.host===settings.host&&current.settings.port===settings.port&&current.settings.username===settings.username;
        const ciphertext=!settings.auth?null:password?await seal(password,deps.cipherKey):sameLogin?current!.password_ciphertext:null;
        if(settings.auth&&!ciphertext)return response(400,{error:'SMTP_PASSWORD'});
        const updated={settings,password_ciphertext:ciphertext,revision:crypto.randomUUID(),verified_at:null,enabled:false};
        if(!await deps.save(updated,current?.revision??null))return response(409,{error:'SMTP_CHANGED'});
        return response(200,publicSettings(updated));
      }

      if(!current)return response(409,{error:'SMTP_NOT_CONFIGURED'});
      if(body.action==='enable'){
        if(typeof body.enabled!=='boolean'||body.enabled&&!current.verified_at)return response(409,{error:'SMTP_NOT_VERIFIED'});
        const updated={...current,revision:crypto.randomUUID(),enabled:body.enabled};
        if(!await deps.save(updated,current.revision))return response(409,{error:'SMTP_CHANGED'});
        return response(200,publicSettings(updated));
      }

      if(body.action==='test_connection'||body.action==='test_delivery'){
        deps.verifyEndpoint(current.settings);
        const password=current.password_ciphertext?await unseal(current.password_ciphertext,deps.cipherKey):null;
        if(current.settings.auth&&!password)return response(400,{error:'SMTP_PASSWORD'});
        if(body.action==='test_connection'){
          await deps.send(current.settings,password);
          return response(200,publicSettings(current));
        }
        const recipient=typeof body.recipient==='string'?body.recipient.trim():'';
        if(!validEmail(recipient)||!deps.testRecipients.includes(recipient))return response(403,{error:'SMTP_RECIPIENT'});
        await deps.send(current.settings,password,recipient);
        const updated={...current,revision:crypto.randomUUID(),verified_at:new Date().toISOString()};
        if(!await deps.save(updated,current.revision))return response(409,{error:'SMTP_CHANGED'});
        return response(200,publicSettings(updated));
      }

      return response(400,{error:'SMTP_ACTION'});
    }catch{return response(400,{error:'SMTP_UNAVAILABLE'});}
  };
}
