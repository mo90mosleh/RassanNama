import {test} from 'node:test';
import assert from 'node:assert/strict';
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
