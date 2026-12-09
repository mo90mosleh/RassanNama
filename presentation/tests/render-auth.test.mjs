import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,rm,symlink,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';

process.env.NODE_ENV='test';
const {createHandler}=await import('../render/server.mjs');
const env={APP_ORIGIN:'https://private.example.test'};
const request=(path,options)=>new Request(env.APP_ORIGIN+path,options);

test('Render blocks legacy data and shared-key login even with spoofed identity headers',async ()=>{
  const handle=createHandler(env);
  const headers={'oai-authenticated-user-email':'fixture@example.invalid',cookie:'__Host-rassan=fake'};
  for(const path of ['/api/data','/api/org-units']){
    assert.equal((await handle(request(path,{headers}))).status,401);
  }
  assert.equal((await handle(request('/login',{method:'POST',headers}))).status,405);
  assert.equal((await handle(request('/health'))).status,200);
});

test('Render preserves entry URLs through the same authenticated portal shell',async ()=>{
  const handle=createHandler(env);
  for(const path of ['/login','/organization/chart?tab=fixture','/kpis/power-bi/report-fixture']){
    const response=await handle(request(path));
    assert.equal(response.status,302);
    assert.equal(response.headers.get('location'),'/#'+path);
  }
  const response=await handle(request('/'));
  assert.equal(response.status,200);
  assert.match(await response.text(),/"authEnabled":true/);
  assert.equal(response.headers.get('cache-control'),'no-store');
  for(const path of ['/rassan-presentation.json','/namayar-groq-test.html','/assets/%2E%2E%2Findex.html']){
    assert.equal((await handle(request(path))).status,404);
  }
});

test('Render refuses a legacy snapshot build and assets escaping the artifact',async ()=>{
  const scratch=await mkdtemp(join(tmpdir(),'rassan-render-test-'));
  try{
    const pages=join(scratch,'pages');
    await mkdir(join(pages,'assets'),{recursive:true});
    await writeFile(join(pages,'index.html'),'<script>{"authEnabled":true,"snapshotPath":"./legacy.json"}</script>');
    await writeFile(join(scratch,'outside.js'),'synthetic outside artifact');
    await symlink(join(scratch,'outside.js'),join(pages,'assets','escape.js'));
    const handle=createHandler(env,{pagesRoot:pages});
    assert.equal((await handle(request('/'))).status,503);
    assert.equal((await handle(request('/assets/escape.js'))).status,404);
  }finally{await rm(scratch,{recursive:true,force:true});}
});
