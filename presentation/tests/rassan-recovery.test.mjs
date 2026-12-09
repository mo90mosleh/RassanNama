import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRecoveryHandler} from '../supabase/functions/rassan-mail-settings/recovery.ts';

const origin='https://portal.example.invalid';
const user='20000000-0000-4000-8000-000000000002';
const other='20000000-0000-4000-8000-000000000001';
const addr='shared+viewer@example.invalid';
const providerToken='synthetic-provider-recovery-token';
const password='synthetic-password-42';

function fixture(overrides={}){
  const calls={reserve:[],generate:[],deliver:[],update:[]};
  const handler=createRecoveryHandler({
    origins:[origin],callback:origin+'/staging/',signingKey:Buffer.alloc(32,1).toString('base64'),
    available:async()=>true,isAdmin:async authorization=>authorization==='Bearer fixture-administrator',
    async reserve(selector){
      calls.reserve.push(selector);
      return selector.email===addr||selector.target===user?{auth_user_id:user,auth_email:addr}:null;
    },
    async generate(identity){calls.generate.push(identity);return {id:identity.auth_user_id,hashedToken:providerToken};},
    async deliver(message){calls.deliver.push(message);},
    async update(id,token,value){calls.update.push([id,token,value]);return calls.update.length===1;},
    ...overrides,
  });
  const post=(body,{authorization,requestOrigin=origin}={})=>handler(new Request(origin+'/functions/v1/fixtures/recovery',{
    method:'POST',body:JSON.stringify(body),headers:{origin:requestOrigin,...(authorization?{authorization}:{})},
  }));
  return {calls,post};
}

test('recovery uses only the verified recipient and keeps its challenge out of the public response',async()=>{
  const {calls,post}=fixture();
  const foreign=await post({action:'request',username:'Viewer',email:addr},{requestOrigin:'https://foreign.example.invalid'});
  assert.equal(foreign.status,403);
  const missing=await post({action:'request',username:'Viewer',email:'shared@example.invalid'});
  const accepted=await post({action:'request',username:'Viewer',email:addr});
  assert.equal(missing.status,202);
  assert.equal(accepted.status,202);
  assert.deepEqual(await missing.json(),await accepted.json());
  assert.deepEqual(calls.generate,[{auth_user_id:user,auth_email:addr}]);
  assert.equal(calls.deliver[0].to,addr);
  const link=new URL(calls.deliver[0].link);
  assert.equal(link.origin,origin);
  assert.equal(link.pathname,'/staging/');
  assert.equal(link.search,'');
  assert.match(link.hash,/^#\/account\/recovery\?challenge=/);
  const challenge=new URLSearchParams(link.hash.split('?')[1]).get('challenge');
  const tampered=await post({action:'complete',challenge:challenge.replace(user,other),password});
  assert.equal(tampered.status,400);
  assert.deepEqual(calls.update,[]);
  const completed=await post({action:'complete',challenge,password});
  assert.deepEqual(await completed.json(),{ok:true});
  assert.deepEqual(calls.update,[[user,providerToken,password]]);
  const replay=await post({action:'complete',challenge,password});
  assert.equal(replay.status,400);
});

test('recovery and administrator reset stay disabled without verified setup',async()=>{
  for(const configuration of [{available:async()=>false},{callback:'https://foreign.example.invalid'},{signingKey:''}]){
    const {calls,post}=fixture(configuration);
    assert.equal((await post({action:'request',username:'Viewer',email:addr})).status,503);
    assert.deepEqual(calls.reserve,[]);
  }
});

test('administrator reset authorizes the actor before picking an exact target and verifies the provider identity',async()=>{
  const denied=fixture();
  const payload={action:'admin_reset',target:user};
  assert.equal((await denied.post(payload,{authorization:'Bearer fixture-viewer'})).status,403);
  assert.deepEqual(denied.calls.reserve,[]);
  assert.equal((await denied.post(payload,{authorization:'Bearer fixture-administrator'})).status,202);
  assert.deepEqual(denied.calls.reserve,[{target:user}]);
  assert.equal(denied.calls.deliver[0].to,addr);
  const mismatch=fixture({generate:async()=>({id:other,hashedToken:providerToken})});
  assert.equal((await mismatch.post(payload,{authorization:'Bearer fixture-administrator'})).status,202);
  assert.deepEqual(mismatch.calls.deliver,[]);
});
