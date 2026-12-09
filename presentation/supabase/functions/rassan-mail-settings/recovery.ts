type Identity = {auth_user_id:string;auth_email:string};
type Recipient = {to:string;username?:string;link:string};
type RecoveryDependencies = {
  origins:string[];
  callback:string;
  signingKey:string;
  available:()=>Promise<boolean>;
  isAdmin:(authorization:string)=>Promise<boolean>;
  reserve:(input:{username:string;email:string}|{target:string})=>Promise<Identity|null>;
  generate:(identity:Identity)=>Promise<{id:string;hashedToken:string}|null>;
  deliver:(recipient:Recipient)=>Promise<void>;
  update:(userId:string,hashedToken:string,password:string)=>Promise<boolean>;
  defer?:(task:Promise<void>)=>void;
};

const usernamePattern=/^[a-z0-9][a-z0-9_.-]{2,63}$/i;
const emailPattern=/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/;
const uuidPattern=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const tokenPattern=/^[a-z0-9_-]{20,160}$/i;
const encoder=new TextEncoder();
const toBase64Url=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const base64Bytes=(value:string)=>Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')),character=>character.charCodeAt(0));

async function readInput(request:Request){
  const reader=request.body?.getReader();
  if(!reader)throw Error('RECOVERY_INPUT');
  const decoder=new TextDecoder();
  let content='',length=0;
  try{
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      length+=value.byteLength;
      if(length>2048){await reader.cancel();throw Error('RECOVERY_INPUT');}
      content+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(content+decoder.decode()) as Record<string,unknown>;
  }finally{reader.releaseLock();}
}

export function createRecoveryHandler(deps:RecoveryDependencies){
  return async (request:Request)=>{
    const origin=request.headers.get('origin')??'';
    const headers=new Headers({'Cache-Control':'no-store','Content-Type':'application/json',Vary:'Origin'});
    const respond=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers});
    if(!deps.origins.includes(origin))return respond(403,{error:'RECOVERY_ORIGIN'});
    headers.set('Access-Control-Allow-Origin',origin);
    if(request.method==='OPTIONS'){
      headers.set('Access-Control-Allow-Methods','POST, OPTIONS');
      headers.set('Access-Control-Allow-Headers','authorization, apikey, content-type, x-client-info');
      return new Response(null,{status:204,headers});
    }
    if(request.method!=='POST')return respond(405,{error:'RECOVERY_METHOD'});

    let callback:URL,key:CryptoKey;
    try{
      callback=new URL(deps.callback);
      const bytes=base64Bytes(deps.signingKey);
      if(callback.protocol!=='https:'||!deps.origins.includes(callback.origin)||callback.username||callback.password
        ||callback.search||callback.hash||bytes.length!==32||!await deps.available())throw Error('RECOVERY_OFF');
      key=await crypto.subtle.importKey('raw',bytes,{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
    }catch{return respond(503,{error:'RECOVERY_UNAVAILABLE'});}

    let input:Record<string,unknown>;
    try{input=await readInput(request);if(!input||Array.isArray(input))throw Error('RECOVERY_INPUT');}
    catch{return respond(400,{error:'RECOVERY_INPUT'});}

    if(input.action==='complete'){
      const challenge=typeof input.challenge==='string'?input.challenge:'';
      const password=typeof input.password==='string'?input.password:'';
      if(challenge.length>320||[...password].length<12||encoder.encode(password).byteLength>72
        ||!/\p{L}/u.test(password)||!/\p{N}/u.test(password))return respond(400,{error:'RECOVERY_INVALID'});
      try{
        const [id,expires,token,signature,...extra]=challenge.split('.');
        if(extra.length||!uuidPattern.test(id)||!/^\d{13}$/.test(expires)||Number(expires)<=Date.now()
          ||!tokenPattern.test(token)||!/^[a-z0-9_-]{43}$/i.test(signature)
          ||!await crypto.subtle.verify('HMAC',key,base64Bytes(signature),encoder.encode(`${id}.${expires}.${token}`)))
          return respond(400,{error:'RECOVERY_INVALID'});
        if(await deps.update(id,token,password))return respond(200,{ok:true});
      }catch{/* Keep provider errors and credential details out of responses. */}
      return respond(400,{error:'RECOVERY_INVALID'});
    }

    let target:{target:string}|{username:string;email:string};
    if(input.action==='admin_reset'){
      const authorization=request.headers.get('authorization');
      try{if(!authorization?.startsWith('Bearer ')||!await deps.isAdmin(authorization))throw Error('RECOVERY_ADMIN');}
      catch{return respond(403,{error:'RECOVERY_ADMIN'});}
      if(typeof input.target!=='string'||!uuidPattern.test(input.target))return respond(400,{error:'RECOVERY_INPUT'});
      target={target:input.target};
    }else if(input.action==='request'){
      const username=typeof input.username==='string'?input.username.trim():'';
      const email=typeof input.email==='string'?input.email.trim():'';
      if(!usernamePattern.test(username)||email.length>254||!emailPattern.test(email))return respond(202,{accepted:true});
      target={username,email};
    }else return respond(400,{error:'RECOVERY_ACTION'});

    const task=(async()=>{
      try{
        const identity=await deps.reserve(target);
        const generated=identity?await deps.generate(identity):null;
        if(identity&&generated?.id===identity.auth_user_id&&uuidPattern.test(generated.id)&&tokenPattern.test(generated.hashedToken)){
          const payload=`${generated.id}.${Date.now()+15*60*1000}.${generated.hashedToken}`;
          const signature=await crypto.subtle.sign('HMAC',key,encoder.encode(payload));
          const link=new URL(callback);
          link.hash='/account/recovery?challenge='+payload+'.'+toBase64Url(new Uint8Array(signature));
          await deps.deliver({to:identity.auth_email,username:'username' in target?target.username:undefined,link:link.href});
        }
      }catch{/* Acknowledgment is independent of identity and mail delivery. */}
    })();
    if(deps.defer)deps.defer(task);
    else await task;
    return respond(202,{accepted:true});
  };
}
