import {useState,type FormEvent} from 'react';
import type {Data} from './types';
import {apqcByCode} from './apqc-reference';
import {raciRoles,type GovernanceSection,type RelationalDoa,type RelationalRaci} from './process-governance';
import {savePortalApqc,savePortalGovernance} from './pages-store';
import {errorMessage} from './ui';

type RecordRow=RelationalRaci|RelationalDoa;
export function RelationalGovernance({data,id,section,refresh}:{
  data:Data;id:string;section:GovernanceSection;refresh:()=>Promise<void>;
}){
  const admin=data.user.role==='ADMIN';
  const raci=section==='raci';
  const rows:RecordRow[]=(data.governanceRows?.[raci?'raci':'doa']??[]).filter(row=>row.process_id===id);
  const [editing,setEditing]=useState<RecordRow|null|undefined>(undefined);
  const [pending,setPending]=useState(false);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  const apqc=data.governance?.[id]?.apqc??'';
  const positionName=(id:string|null)=>data.positions.find(p=>p.id===id)?.title??id??'—';

  async function perform(action:()=>Promise<void>){
    if(pending||!admin)return;
    setPending(true);setError('');setMessage('');
    try{await action();await refresh();setEditing(undefined);setMessage('تغییرات ثبت شد.');}
    catch(error){setError(errorMessage(error));}
    finally{setPending(false);}
  }
  function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(section==='apqc'||editing===undefined)return;
    const form=new FormData(event.currentTarget);
    const value=(key:string)=>String(form.get(key)??'').trim();
    const common={role_label_or_position_id:value('position')||null};
    const fields=raci?
      {...common,activity_label:value('label'),raci_type:value('kind'),note:value('note')||null}:
      {...common,decision_subject:value('label'),authority_type:value('kind')||null,limit_or_condition:value('limit')||null,notes:value('note')||null};
    void perform(()=>savePortalGovernance(data.organization.id,id,section,editing?.id??'',fields));
  }

  const status=<>{error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}</>;
  if(section==='apqc')return <>
    <p>{apqc?<><bdi>{apqc}</bdi> · {apqcByCode.get(apqc)??'نیازمند بررسی'}</>:'طبقه‌بندی ثبت نشده است.'}</p>
    {admin&&<label>دسته مرجع APQC<select value={apqc} disabled={pending}
      onChange={event=>{const code=event.target.value;void perform(()=>savePortalApqc(data.organization.id,id,code));}}>
      <option value="">بدون طبقه‌بندی</option>
      {apqc&&!apqcByCode.has(apqc)&&<option value={apqc}>{apqc}</option>}
      {Array.from(apqcByCode,([code,title])=><option key={code} value={code}>{code} · {title}</option>)}
    </select></label>}
    {status}
  </>;

  const raciEdit=editing&&'activity_label' in editing?editing:null;
  const doaEdit=editing&&'decision_subject' in editing?editing:null;
  const position=editing?.role_label_or_position_id??'';

  return <>
    {rows.length?<ul>{rows.map(row=><li key={row.id}>
      {'activity_label' in row?
        <><strong>{row.activity_label}</strong> · {positionName(row.role_label_or_position_id)} · {raciRoles[row.raci_type]}
          {row.note&&<p>{row.note}</p>}</>:
        <><strong>{row.decision_subject}</strong> · {positionName(row.role_label_or_position_id)}
          {row.authority_type&&<span> · {row.authority_type}</span>}
          {row.limit_or_condition&&<p>{row.limit_or_condition}</p>}{row.notes&&<p>{row.notes}</p>}</>}
      {admin&&<button type="button" className="text-button" disabled={pending} onClick={()=>setEditing(row)}>ویرایش ردیف</button>}
    </li>)}</ul>:<p>ردیفی ثبت نشده است.</p>}
    {admin&&(editing===undefined?
      <button type="button" className="secondary" onClick={()=>setEditing(null)}>افزودن ردیف</button>:
      <form className="settings-panel" key={editing?.id??'new'} onSubmit={submit}>
        <label>{raci?'فعالیت':'عنوان تصمیم'}<input name="label" required maxLength={300} defaultValue={raciEdit?.activity_label??doaEdit?.decision_subject??''}/></label>
        <label>سمت مرتبط<select name="position" defaultValue={position}>
          <option value="">تعیین نشده</option>
          {position&&!data.positions.some(p=>p.id===position)&&<option value={position}>{position}</option>}
          {data.positions.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}
        </select></label>
        {raci?<label>نقش<select name="kind" defaultValue={raciEdit?.raci_type??'R'}>{Object.entries(raciRoles).map(([code,label])=><option key={code} value={code}>{label}</option>)}</select></label>:
          <><label>نوع اختیار<input name="kind" defaultValue={doaEdit?.authority_type??''}/></label>
          <label>سقف یا شرط اختیار<input name="limit" defaultValue={doaEdit?.limit_or_condition??''}/></label></>}
        <label>یادداشت<textarea name="note" defaultValue={raciEdit?.note??doaEdit?.notes??''}/></label>
        <button className="primary" disabled={pending}>ذخیرهٔ ردیف</button>
        <button type="button" className="secondary" disabled={pending} onClick={()=>setEditing(undefined)}>انصراف</button>
        {editing&&<button type="button" className="text-button" disabled={pending} onClick={()=>{
          if(window.confirm('این ردیف حذف شود؟'))void perform(()=>savePortalGovernance(data.organization.id,id,section,editing.id,null));
        }}>حذف ردیف</button>}
      </form>)}
    {status}
  </>;
}
