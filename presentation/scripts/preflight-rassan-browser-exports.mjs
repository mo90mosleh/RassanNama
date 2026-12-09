import {readFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const sectionKeys={
  'nama-kpi-monitoring-v1':{cards:'id',measurements:'measurement',reports:'id'},
  'nama-okr-workspace-v1':{cycles:'id',objectives:'id',keyResults:'id',checkins:'id',pillars:'name'},
  'nama-process-relations-demo-v1':{additions:'id',updates:'id',deletedIds:'value'},
};
const optional=new Set(['reports','pillars']);
const validOrganizationId=id=>typeof id==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id);
const supportedKey=(key,id)=>Object.keys(sectionKeys).find(prefix=>key===prefix+':'+id);

function canonical(value){
  if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
  if(value&&typeof value==='object'){
    return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+canonical(value[key])).join(',')+'}';
  }
  return JSON.stringify(value);
}

function identity(row,key){
  if(key==='value')return typeof row==='string'&&row.trim()?row:null;
  if(key==='measurement')return typeof row?.kpiId==='string'&&row.kpiId.trim()&&
    typeof row.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(row.date)&&Array.isArray(row.revisions)&&row.revisions.length&&
    row.revisions.every(revision=>Number.isFinite(revision?.value)&&typeof revision.savedAt==='string'&&
      Number.isFinite(Date.parse(revision.savedAt)))?JSON.stringify([row.kpiId,row.date]):null;
  return typeof row?.[key]==='string'&&row[key].trim()?row[key]:null;
}

export function preflightBrowserExports(organizationId,exports){
  if(!validOrganizationId(organizationId)){
    throw Error('A valid Rassan organization ID is required in the private manifest.');
  }
  if(!Array.isArray(exports)||!exports.length)throw Error('The private manifest has no export files.');

  const records=new Map();
  const summary={files:0,invalid:0,duplicates:0,conflicts:0};
  const sections={};
  for(const [index,entry] of exports.entries()){
    const position=index+1;
    const prefix=supportedKey(entry?.key,organizationId);
    if(!prefix||!entry.value||typeof entry.value!=='object'||Array.isArray(entry.value)){
      throw Error('Entry '+position+' is not a supported Rassan browser export.');
    }
    summary.files++;
    for(const [section,key] of Object.entries(sectionKeys[prefix])){
      const rows=entry.value[section];
      if(rows===undefined&&optional.has(section))continue;
      if(!Array.isArray(rows)){summary.invalid++;continue;}
      sections[section]??=0;
      for(const row of rows){
        const id=identity(row,key);
        if(!id){summary.invalid++;continue;}
        const group=prefix==='nama-process-relations-demo-v1'?'relations':section;
        const reference=JSON.stringify([group,id]);
        const content=canonical({section,row});
        const previous=records.get(reference);
        if(!previous){
          records.set(reference,new Set([content]));
          sections[section]++;
        }else if(previous.has(content)){
          summary.duplicates++;
        }else{
          if(previous.size===1)summary.conflicts++;
          previous.add(content);
        }
      }
    }
  }
  return {...summary,sections};
}

async function readJson(path,message){
  try{return JSON.parse(await readFile(path,'utf8'));}
  catch{throw Error(message);}
}

async function main(paths){
  if(!paths.length)throw Error('Provide at least one restricted manifest or browser bundle.');
  let organizationId;
  let missing=0;
  const exports=[];
  for(const path of paths){
    const manifest=await readJson(path,'Cannot read a restricted manifest or browser bundle.');
    if(!validOrganizationId(manifest?.organizationId)||!Array.isArray(manifest.entries)){
      throw Error('The restricted manifest needs an organization ID and an entries array.');
    }
    organizationId??=manifest.organizationId;
    if(organizationId!==manifest.organizationId)throw Error('Exports must use the same exact organization ID.');
    const bundle=manifest.format==='rassan-browser-export-v1';
    if(bundle){
      const missingPrefixes=Object.keys(sectionKeys).map(prefix=>prefix+':').filter(prefix=>
        !manifest.entries.some(entry=>entry?.key===prefix+organizationId));
      if(!Array.isArray(manifest.missingPrefixes)||manifest.missingPrefixes.length!==missingPrefixes.length||
        new Set(manifest.missingPrefixes).size!==missingPrefixes.length||
        !manifest.missingPrefixes.every(prefix=>missingPrefixes.includes(prefix))){
        throw Error('The browser bundle has inconsistent missing-prefix metadata.');
      }
      if(new Set(manifest.entries.map(entry=>entry?.key)).size!==manifest.entries.length){
        throw Error('The browser bundle has duplicate storage keys.');
      }
      missing+=missingPrefixes.length;
    }
    for(const [index,entry] of manifest.entries.entries()){
      const position=index+1;
      if(!supportedKey(entry?.key,organizationId))throw Error('Unsupported storage key in entry '+position+'.');
      let value;
      if(bundle){
        if(typeof entry.valueJson!=='string')throw Error('Invalid browser value in entry '+position+'.');
        try{value=JSON.parse(entry.valueJson);}catch{throw Error('Invalid JSON in browser entry '+position+'.');}
      }else{
        if(typeof entry.file!=='string'||!entry.file.trim())throw Error('Invalid file entry '+position+'.');
        value=await readJson(resolve(dirname(path),entry.file),'Cannot read export entry '+position+'.');
      }
      exports.push({key:entry.key,value});
    }
  }

  const result=exports.length?preflightBrowserExports(organizationId,exports):
    {files:0,invalid:0,duplicates:0,conflicts:0,sections:{}};
  if(!exports.length&&!missing)throw Error('The restricted manifests have no export entries.');
  if(missing)result.missing=missing;
  console.log(JSON.stringify(result,null,2));
  if(result.conflicts||result.invalid)process.exitCode=2;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  main(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1;});
}
