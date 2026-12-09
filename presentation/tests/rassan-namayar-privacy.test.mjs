import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hasNamayarAccess} from '../supabase/functions/namayar-groq-test/authorization.ts';
import {publicTopicForQuestion} from '../supabase/functions/namayar-groq-test/public-topics.ts';

test('only explicit public educational questions are eligible for Groq',()=>{
  assert.equal(publicTopicForQuestion('شاخص کلیدی عملکرد چیست؟'),'kpi');
  assert.equal(publicTopicForQuestion('شاخص کلیدی عملکرد واحد محرمانه چیست؟'),null);
  assert.equal(publicTopicForQuestion('اهداف جاری من چیست؟'),null);
});

test('Namayar membership verification denies unknown or invalid sessions',async ()=>{
  const origin='https://portal.example.invalid';
  const config={url:'https://provider.example.invalid',publishableKey:'fixture',organizationId:'fixture-org'};
  const endpoint=origin+'/namayar';
  assert.equal(await hasNamayarAccess(new Request(endpoint),config,()=>assert.fail('anonymous network request')),false);
  const request=new Request(endpoint,{headers:{Authorization:'Bearer fixture'}});
  assert.equal(await hasNamayarAccess(request,config,async ()=>Response.json(null)),false);
  assert.equal(await hasNamayarAccess(request,config,async ()=>Response.json({fullOkr:false,powerBi:false})),true);
});

test('the staged Groq gateway never sends the browser question, identity, records or history upstream',async ()=>{
  const previousDeno=globalThis.Deno;
  const previousFetch=globalThis.fetch;
  const origin='https://portal.example.invalid';
  const settings={
    RASSAN_PORTAL_ORIGINS:origin, RASSAN_PORTAL_ORGANIZATION_ID:'fixture-org', SUPABASE_URL:'https://provider.example.invalid',
    SUPABASE_ANON_KEY:'fixture-anon', SUPABASE_SERVICE_ROLE_KEY:'fixture-service', GROQ_API_KEY:'fixture-groq',
  };
  let gateway;
  const requests=[];
  try{
    globalThis.Deno={env:{get:key=>settings[key]},serve:handler=>{gateway=handler;}};
    globalThis.fetch=async(input,init)=>{
      const url=new URL(input);
      requests.push([url,init]);
      if(url.pathname.endsWith('/rassan_access_context')){
        return Response.json(new Headers(init.headers).get('authorization')==='Bearer fixture'?{fullOkr:false,powerBi:false}:null);
      }
      if(url.host==='api.groq.com')return Response.json({choices:[{message:{content:'Synthetic general answer'}}],usage:{total_tokens:8}});
      return Response.json(url.pathname.endsWith('namayar_daily_usage')?[{tokens:0,requests:0}]:null);
    };
    await import('../supabase/functions/namayar-groq-test/index.ts');
    const endpoint=origin+'/namayar';
    const response=await gateway(new Request(endpoint,{
      method:'POST',headers:{Origin:origin,Authorization:'Bearer fixture'},
      body:JSON.stringify({topic:'kpi',question:'Private user question',history:[{content:'private history'}],context:{id:'private-record'}}),
    }));
    assert.equal(response.status,200);
    const providerRequests=requests.filter(([url])=>url.host==='api.groq.com');
    assert.equal(providerRequests.length,1);
    const payload=JSON.parse(providerRequests[0][1].body);
    assert.equal(payload.messages.length,2);
    assert.match(payload.messages[1].content,/شاخص کلیدی عملکرد/);
    assert.doesNotMatch(JSON.stringify(payload),/private|fixture-org|fixture-groq/i);

    const denied=await gateway(new Request(endpoint,{
      method:'POST',headers:{Origin:origin,Authorization:'Bearer revoked'},body:JSON.stringify({topic:'kpi'}),
    }));
    assert.equal(denied.status,401);
    assert.equal(requests.filter(([url])=>url.host==='api.groq.com').length,1);
  }finally{
    globalThis.fetch=previousFetch;
    globalThis.Deno=previousDeno;
  }
});
