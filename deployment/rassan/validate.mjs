import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {PGlite} from '@electric-sql/pglite';

const directory=fileURLToPath(new URL('.',import.meta.url));
const root=join(directory,'../../presentation');
const fixture=readFileSync(join(root,'tests/account-lifecycle-bootstrap.sql'),'utf8');
const db=new PGlite(),work=mkdtempSync(join(tmpdir(),'rassan-db-'));
const org='11111111-1111-4111-8111-111111111111';
const parent={id:'engineering',organization_id:org,name:'Synthetic department'};
const data={organizations:[{id:org,name:'Synthetic'}],org_units:[{id:'support',parent_id:'engineering',organization_id:org,name:'Support'},parent,parent]};
let counter=0;
function plan(input,apply){
  const source=join(work,'export.json'),out=join(work,'plan-'+(counter++)+'.sql');
  writeFileSync(source,JSON.stringify(input));
  const result=execFileSync('python3',[join(directory,'transfer/relational.py'),source,out,'--namespace',org,...(apply ? ['--apply'] : [])]);
  if(input===data) assert.equal(JSON.parse(result).org_units.duplicates,1);
  return readFileSync(out,'utf8');
}
try{
  await db.exec(fixture.split('create table public.persons')[0]);
  await db.exec(execFileSync('python3',[join(directory,'clean_database.py')],{encoding:'utf8'}));
  for (const {tablename} of (await db.query("select tablename from pg_tables where schemaname='public'")).rows) {
    const {rows}=await db.query('select count(*)::int as n from public.'+tablename);
    assert.equal(rows[0].n,Number(tablename==='nama_demo_okr'),tablename);
  }
  assert.equal((await db.query('select count(*)::int n from rassan_init.history')).rows[0].n,15);
  await db.exec(plan(data,false));
  assert.equal((await db.query('select count(*)::int n from organizations')).rows[0].n,0);
  await db.exec(plan(data,true));
  const retry=await db.exec(plan(data,true));
  assert.equal(retry.flatMap(r=>r.rows).filter(r=>r.outcome==='identical').reduce((n,r)=>n+Number(r.count),0),3);
  assert.equal((await db.query('select count(*)::int n from org_units c join org_units p on p.id=c.parent_id')).rows[0].n,1);
  await assert.rejects(db.exec(plan({org_units:[{...parent,name:'Conflicting name'}]},true)),/Conflicting target/);
  await db.exec('rollback');
  await assert.rejects(db.exec(plan({org_units:[{...parent,unmapped:42}]},true)),/Unmapped field/);
  await db.exec('rollback');
  await db.exec('set role anon');
  assert.equal((await db.query('select count(*)::int n from org_units')).rows[0].n,0);
  console.log('Clean initialization, empty business tables, RLS, dry run, stable IDs, relationships, retry and conflict detection passed.');
} finally {
  await db.close();
  rmSync(work,{recursive:true,force:true});
}
