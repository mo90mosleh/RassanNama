import {readFileSync,writeFileSync} from 'node:fs';
import {preflightBrowserExports} from '../../../presentation/scripts/preflight-rassan-browser-exports.mjs';

// This function runs only in the private target tab. The default is a read-only comparison.
export function restoreProfile(bundle, targetOrigin, apply = false, storage = localStorage) {
  if (location.origin !== targetOrigin || !targetOrigin.startsWith('https://')) throw Error('Incorrect target origin');
  const expected = new Set(['nama-kpi-monitoring-v1:', 'nama-process-relations-demo-v1:'].map(prefix=>prefix+bundle.organizationId));
  const pending = [], result = {unchanged:0,planned:0,applied:0};
  for (const {key,valueJson} of bundle.entries) {
    if (!expected.delete(key)) throw Error('Unexpected or duplicate storage key');
    const before = storage.getItem(key);
    if (before === valueJson) { result.unchanged++; continue; }
    if (before !== null) throw Error('Target profile has different records; reconcile privately');
    pending.push({key,valueJson});
  }
  result.planned=pending.length;
  if (!apply) return result;
  const written=[];
  try {
    for(const {key,valueJson} of pending) {
      if(storage.getItem(key)!==null) throw Error('Target changed after comparison');
      storage.setItem(key,valueJson);
      written.push({key,valueJson});
      if(storage.getItem(key)!==valueJson) throw Error('Read-back failed');
    }
    result.applied=written.length;
  } catch(error) {
    for(const {key,valueJson} of written.reverse()) if(storage.getItem(key)===valueJson) storage.removeItem(key);
    throw error;
  }
  return result;
}

import {pathToFileURL} from 'node:url';
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , path, targetOrigin, output, mode] = process.argv;
  if (!path || !output || !targetOrigin || (mode && mode!=='--apply')) throw Error('Use BUNDLE HTTPS_ORIGIN NEW_PRIVATE_SCRIPT [--apply]');
  if (new URL(targetOrigin).origin!==targetOrigin || !targetOrigin.startsWith('https://')) throw Error('Use the exact private HTTPS origin');
  const bundle=JSON.parse(readFileSync(path,'utf8'));
  if(bundle.format!=='rassan-browser-export-v1') throw Error('Expected a reconciled browser export');
  const rows=bundle.entries.map(({key,valueJson})=>({key,value:JSON.parse(valueJson)}));
  const report=preflightBrowserExports(bundle.organizationId,rows);
  if(report.invalid || report.conflicts) throw Error('Invalid or conflicting browser records');
  const entries=bundle.entries.filter(({key})=>!key.startsWith('nama-okr-workspace-v1:'));
  const deployment={organizationId:bundle.organizationId,entries};
  writeFileSync(output,'('+restoreProfile.toString()+')('+JSON.stringify(deployment)+','+JSON.stringify(targetOrigin)+','+Boolean(mode)+');',{flag:'wx',mode:0o600});
  console.log(JSON.stringify({profileKeys:entries.length,okrBundlesForPortfolioImport:rows.length-entries.length,report}));
}
