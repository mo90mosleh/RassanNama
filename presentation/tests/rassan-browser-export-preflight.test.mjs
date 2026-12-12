import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';
import {preflightBrowserExports} from '../scripts/preflight-rassan-browser-exports.mjs';

const organization='10000000-0000-4000-8000-000000000000';
const monitoring=(measurements)=>({
  key:'nama-kpi-monitoring-v1:'+organization,
  value:{cards:[],reports:[],measurements},
});
const observation=(value)=>({
  kpiId:'synthetic-kpi',date:'2025-01-02',
  revisions:[{value,savedAt:'2025-01-02T00:00:00Z',note:'synthetic-sensitive-note'}],
});

test('preflight distinguishes exact copies and conflicting historical revisions without emitting records',()=>{
  const summary=preflightBrowserExports(organization,[
    monitoring([observation(1)]),monitoring([observation(1)]),monitoring([observation(2)]),
  ]);
  assert.equal(summary.files,3);
  assert.equal(summary.conflicts,1);
  assert.equal(summary.duplicates,1);
  assert.equal(summary.sections.measurements,1);
  assert.doesNotMatch(JSON.stringify(summary),/synthetic-kpi|synthetic-sensitive-note/);
});

test('preflight flags legacy relationship changes that disagree and refuses unrelated browser keys',()=>{
  const key='nama-process-relations-demo-v1:'+organization;
  const summary=preflightBrowserExports(organization,[
    {key,value:{additions:[],updates:[{id:'fixture-relation'}],deletedIds:[]}},
    {key,value:{additions:[],updates:[],deletedIds:['fixture-relation']}},
  ]);
  assert.equal(summary.conflicts,1);
  assert.throws(()=>preflightBrowserExports(organization,[{key:'nama-auth-v1',value:{}}]),/not a supported/);
});

test('preflight flags invalid measurement history while ignoring absent optional metadata',()=>{
  const entry=monitoring([{kpiId:'synthetic-kpi',date:'2025-01-02',revisions:[]}]);
  delete entry.value.reports;
  const summary=preflightBrowserExports(organization,[entry]);
  assert.equal(summary.invalid,1);
  assert.equal(summary.conflicts,0);
});

const exporter=await readFile(new URL('../scripts/export-rassan-browser-records.js',import.meta.url),'utf8');
const preflight=fileURLToPath(new URL('../scripts/preflight-rassan-browser-exports.mjs',import.meta.url));
const origin='https://rassan.example.invalid';
const prefixes=['nama-kpi-monitoring-v1:','nama-okr-workspace-v1:','nama-process-relations-demo-v1:'];

async function browserBundle(valueJson,expectedOrigin=origin){
  const prompts=[expectedOrigin,organization,'editor-1'];
  const reads=[];
  const alerts=[];
  let blob;
  const window={
    location:{origin},
    prompt:()=>prompts.shift(),
    alert:message=>alerts.push(message),
    setTimeout:callback=>callback(),
    localStorage:{getItem(key){reads.push(key);return key===prefixes[0]+organization?valueJson:null;}},
  };
  window.top=window;
  const link={click(){},remove(){}};
  runInNewContext(exporter,{window,Blob,
    URL:{createObjectURL(value){blob=value;return 'blob:fixture';},revokeObjectURL(){}},
    document:{createElement:()=>link,body:{append(){}}},
  });
  return {reads,alerts,bundle:blob?JSON.parse(await blob.text()):undefined};
}

test('browser snippet reads only the exact three keys and preserves the complete raw value',async()=>{
  const raw=' { "measurements": [], "cards": [] } ';
  const {reads,alerts,bundle}=await browserBundle(raw);
  assert.deepEqual(reads,prefixes.map(prefix=>prefix+organization));
  assert.deepEqual(alerts,[]);
  assert.deepEqual(bundle.entries,[{key:prefixes[0]+organization,valueJson:raw}]);
  assert.deepEqual(bundle.missingPrefixes,prefixes.slice(1));
  const wrongOrigin=await browserBundle(raw,'https://wrong.example.invalid');
  assert.deepEqual(wrongOrigin.reads,[]);
  assert.equal(wrongOrigin.bundle,undefined);
});

test('CLI merges private bundles across profiles and reports conflicts and absent keys only as counts',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'rassan-synthetic-export-'));
  try{
    const paths=[];
    for(const value of [1,2,null]){
      const {bundle}=await browserBundle(value===null?null:JSON.stringify(monitoring([observation(value)]).value));
      const path=join(dir,String(value)+'.json');
      await writeFile(path,JSON.stringify(bundle));
      paths.push(path);
    }
    assert.throws(()=>execFileSync(process.execPath,[preflight,...paths]),error=>{
      assert.equal(error.status,2);
      assert.equal(error.stderr.toString(),'');
      const result=JSON.parse(error.stdout);
      assert.equal(result.conflicts,1);
      assert.equal(result.missing,7);
      assert.doesNotMatch(error.stdout.toString(),/synthetic-sensitive-note|rassan.example/);
      return true;
    });
    const empty=JSON.parse(execFileSync(process.execPath,[preflight,paths[2]]));
    assert.equal(empty.files,0);
    assert.equal(empty.missing,3);
  }finally{await rm(dir,{recursive:true,force:true});}
});
