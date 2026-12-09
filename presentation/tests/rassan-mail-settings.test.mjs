import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMailSettingsHandler,parseSettings} from '../supabase/functions/rassan-mail-settings/handler.ts';

const origin='https://portal.example.invalid';
const settings={host:'mail.example.invalid',port:465,encryption:'tls',auth:true,username:'fixture-login',
  sender:'fixture-sender@example.invalid',senderName:'Synthetic portal'};
const recipient='fixture-recipient@example.invalid';
function setup(){
  let state=null;
  const messages=[];
  const handler=createMailSettingsHandler({
    origins:[origin],testRecipients:[recipient],cipherKey:Buffer.alloc(32,1).toString('base64'),
    isAdmin:async bearer=>bearer==='Bearer fixture-admin',
    current:async()=>state,
    save:async (replacement,previous)=>{
      if((state?.revision??null)!==previous)return false;
      state=replacement;
      return true;
    },
    verifyEndpoint(config){
      if(config.host!==settings.host)throw Error('Unapproved SMTP relay');
    },
    async send(config,password,to){
      messages.push({config,password,to});
    },
  });
  async function invoke(body,authorization='Bearer fixture-admin'){
    const response=await handler(new Request(origin+'/smtp',{
      method:'POST',headers:{Origin:origin,Authorization:authorization},body:JSON.stringify(body),
    }));
    return {status:response.status,result:await response.json()};
  }
  return {invoke,messages,saved:()=>state};
}

test('SMTP configuration stays disabled until approved test delivery, with no plaintext returned or stored',async()=>{
  const {invoke,messages,saved}=setup();
  assert.equal((await invoke({action:'read'},'Bearer fixture-viewer')).status,403);
  assert.equal((await invoke({action:'read'})).result.enabled,false);
  const save=await invoke({action:'save',settings,revision:null,password:'synthetic-mail-password'});
  assert.equal(save.status,200);
  assert.equal(save.result.passwordConfigured,true);
  assert.equal(save.result.enabled,false);
  assert.doesNotMatch(JSON.stringify(save.result),/ciphertext|synthetic-mail-password/);
  assert.doesNotMatch(JSON.stringify(saved()),/synthetic-mail-password/);

  const revision=save.result.revision;
  assert.equal((await invoke({action:'enable',revision,enabled:true})).status,409);
  assert.equal((await invoke({action:'test_delivery',revision,recipient:'other@example.invalid'})).status,403);
  assert.equal((await invoke({action:'test_connection',revision})).status,200);
  assert.equal(messages[0].to,undefined);
  const tested=await invoke({action:'test_delivery',revision,recipient});
  assert.equal(tested.status,200);
  assert.equal(messages[1].password,'synthetic-mail-password');
  assert.equal(messages[1].to,recipient);
  assert.equal((await invoke({action:'enable',revision,enabled:true})).status,409);
  assert.equal((await invoke({action:'enable',revision:tested.result.revision,enabled:true})).result.enabled,true);
});

test('transport options distinguish implicit TLS, STARTTLS and a no-auth relay',()=>{
  assert.equal(parseSettings(settings).encryption,'tls');
  assert.equal(parseSettings({...settings,encryption:'starttls'}).encryption,'starttls');
  const relay=parseSettings({...settings,encryption:'none',auth:false});
  assert.equal(relay.username,'');
  assert.throws(()=>parseSettings({...settings,encryption:'none'}),/SMTP_CONFIG/);
  assert.throws(()=>parseSettings({...settings,senderName:'header\r\ninjection'}),/SMTP_CONFIG/);
});
