import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createSignInHandler} from '../supabase/functions/rassan-sign-in/handler.ts';

const origin='https://portal.example.invalid';
const env={url:'https://auth.example.invalid',publishableKey:'fixture-publishable',serviceKey:'fixture-service',allowedOrigins:[origin]};
const request=(body,from=origin)=>new Request(env.url+'/functions/v1/rassan-sign-in',{
  method:'POST',headers:{Origin:from},body:JSON.stringify(body),
});

test('username sign-in resolves an identity privately and sends only tokens to the allowed browser',async ()=>{
  const calls=[];
  const handle=createSignInHandler(env,async (url,options)=>{
    calls.push([url.pathname,options.headers.apikey,JSON.parse(options.body)]);
    if(url.pathname.endsWith('reserve_sign_in'))return Response.json([{auth_user_id:'fixture-id',auth_email:'fixture@example.invalid'}]);
    if(url.pathname==='/auth/v1/token')return Response.json({user:{id:'fixture-id'},access_token:'access',refresh_token:'refresh'});
    return Response.json(null);
  });

  const response=await handle(request({username:'  vIEwer  ',password:'fixture-password'}));
  assert.equal(response.status,200);
  assert.equal(response.headers.get('cache-control'),'no-store');
  assert.equal(response.headers.get('access-control-allow-origin'),origin);
  assert.deepEqual(await response.json(),{access_token:'access',refresh_token:'refresh'});
  assert.deepEqual(calls,[
    ['/rest/v1/rpc/rassan_reserve_sign_in',env.serviceKey,{p_username:'viewer'}],
    ['/auth/v1/token',env.publishableKey,{email:'fixture@example.invalid',password:'fixture-password'}],
    ['/rest/v1/rpc/rassan_clear_sign_in',env.serviceKey,{p_user:'fixture-id'}],
  ]);
});

test('username sign-in denies untrusted origins, large inputs, unknown users and a mismatched Auth session',async ()=>{
  let upstreamCalls=0;
  const handle=createSignInHandler(env,async url=>{
    upstreamCalls++;
    if(url.pathname.endsWith('reserve_sign_in')){
      if(upstreamCalls===1)return Response.json([]);
      return Response.json([{auth_user_id:'fixture-id',auth_email:'fixture@example.invalid'}]);
    }
    return Response.json({user:{id:'different-id'},access_token:'access',refresh_token:'refresh'});
  });

  const credentials={username:'viewer',password:'fixture-password'};
  assert.equal((await handle(request(credentials,'https://other.example.invalid'))).status,403);
  assert.equal((await handle(request({username:'viewer',password:'x'.repeat(3000)}))).status,401);
  assert.equal(upstreamCalls,0);
  const missing=await handle(request(credentials));
  const mismatched=await handle(request(credentials));
  assert.equal(missing.status,401);
  assert.equal(mismatched.status,401);
  assert.deepEqual(await missing.json(),await mismatched.json());
  assert.equal(upstreamCalls,3);
});
