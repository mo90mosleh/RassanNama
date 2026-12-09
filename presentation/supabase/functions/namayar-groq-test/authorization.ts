type Config={url:string;publishableKey:string;organizationId:string};

export async function hasNamayarAccess(
  request:Request,config:Config,upstream:typeof fetch=fetch,
):Promise<boolean>{
  const authorization=request.headers.get('authorization');
  if(!authorization?.startsWith('Bearer ')||!config.url||!config.organizationId||!config.publishableKey)return false;
  try{
    const response=await upstream(new URL('/rest/v1/rpc/rassan_access_context',config.url),{
      method:'POST',headers:{authorization,apikey:config.publishableKey,'content-type':'application/json'},
      body:JSON.stringify({p_org:config.organizationId}),signal:AbortSignal.timeout(8000),
    });
    if(!response.ok)return false;
    const data=await response.json();
    return Boolean(data&&typeof data.fullOkr==='boolean'&&typeof data.powerBi==='boolean');
  }catch{return false;}
}
