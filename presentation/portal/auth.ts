import{createClient}from'@supabase/supabase-js';
export class AuthenticationRequired extends Error {
  constructor(message='با حساب سازمانی وارد شوید.'){
    super(message);
    this.name='AuthenticationRequired';
  }
}
const cfg=window.__PORTAL_CONFIG__;
export const authClient=cfg.authEnabled&&cfg.url&&cfg.publishableKey?createClient(cfg.url,cfg.publishableKey,{auth:{flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:'nama-auth-v1'},global:{fetch:(url,options)=>fetch(url,{...options,signal:options?.signal??AbortSignal.timeout(20000)})}}):null;
export const authCallback=()=>new URL('./',location.href).origin+new URL('./',location.href).pathname;
export async function signOut(){if(!authClient)return;const{error}=await authClient.auth.signOut({scope:'local'});if(error)throw Error('خروج انجام نشد؛ اتصال را بررسی کنید.');window.dispatchEvent(new Event('nama:auth'));}
export async function verifiedSession(){if(!authClient)return null;const{data:{session},error}=await authClient.auth.getSession();if(error)throw Error('نشست ورود قابل دریافت نیست. دوباره وارد شوید.');if(!session)return null;const{data:{user},error:invalid}=await authClient.auth.getUser();if(invalid||!user)throw new AuthenticationRequired('نشست ورود معتبر نیست؛ دوباره وارد شوید.');return{session,user};}

export async function signIn(identifier:string,password:string){
 if(!authClient)throw Error('ورود پیکربندی نشده است.');
 const normalized=identifier.trim();
 // Keep the existing email path during verified administrator enrollment.
 if(normalized.includes('@')){
  const{error}=await authClient.auth.signInWithPassword({email:normalized,password});
  if(error)throw Error('ورود انجام نشد. اطلاعات ورود را بررسی کنید.');
  return;
 }
 const{data,error}=await authClient.functions.invoke<{access_token:string;refresh_token:string}>('rassan-sign-in',{
  body:{username:normalized,password},
 });
 if(error||!data?.access_token||!data.refresh_token)throw Error('ورود انجام نشد. اطلاعات ورود را بررسی کنید.');
 const{error:sessionError}=await authClient.auth.setSession(data);
 if(sessionError)throw Error('ورود انجام نشد. دوباره تلاش کنید.');
}
