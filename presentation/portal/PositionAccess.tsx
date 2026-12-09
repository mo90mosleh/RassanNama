import {useEffect,useState,type FormEvent} from 'react';
import type {Data} from './types';
import {authClient} from './auth';

const permissions={
  view_all_processes:'مشاهدهٔ همهٔ فرآیندها',
  view_all_kpis:'مشاهدهٔ همهٔ شاخص‌ها',
  view_full_okr:'مشاهدهٔ فضای کامل OKR',
  view_power_bi:'مشاهدهٔ داشبوردهای Power BI',
  view_org_current_objectives:'مشاهدهٔ اهداف جاری کل سازمان',
};
type Scope={permissions:string[];processes:string[]};

export function PositionAccess({data}:{data:Data}){
  const [position,setPosition]=useState('');
  const [original,setOriginal]=useState<Scope|null>(null);
  const [draft,setDraft]=useState<Scope|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const organization=data.organization.id;

  useEffect(()=>{
    const client=authClient;
    if(!position||!client)return;
    let active=true;
    void client.rpc('rassan_position_scope',{p_org:organization,p_position:position})
      .abortSignal(AbortSignal.timeout(10000)).retry(false).then(({data,error})=>{
        if(!active)return;
        if(!error&&data){setOriginal(data);setDraft(data);}
        else setError('دسترسی‌های این سمت در دسترس نیست.');
      });
    return()=>{active=false;};
  },[organization,position]);

  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!authClient||busy||!original||!draft)return;
    setBusy(true);setError('');setMessage('');
    try{
      const {data,error}=await authClient.rpc('rassan_save_position_scope',{
        p_org:organization,p_position:position,p_expected:original,
        p_permissions:draft.permissions,p_processes:draft.processes,
      }).abortSignal(AbortSignal.timeout(10000)).retry(false);
      if(error?.code==='40001')throw Error('دسترسی‌های سمت تغییر کرده است. سمت را دوباره انتخاب کنید.');
      if(error||!data)throw Error('ذخیرهٔ دسترسی انجام نشد.');
      setOriginal(data);setDraft(data);setMessage('دسترسی‌ها ذخیره شدند.');
    }catch(error){setError(error instanceof Error?error.message:'ذخیرهٔ دسترسی انجام نشد.');}
    finally{setBusy(false);}
  }

  return <details className="panel padded">
    <summary id="position-access-guide">دسترسی سمت‌ها</summary>
    <label>سمت سازمانی<select aria-label="سمت برای تنظیم دسترسی" value={position} disabled={busy}
      onChange={event=>{setOriginal(null);setDraft(null);setError('');setMessage('');setPosition(event.target.value);}}>
      <option value="">انتخاب سمت</option>
      {data.positions.map(item=><option key={item.id} value={item.id}>{item.title} · {data.units.find(unit=>unit.id===item.org_unit_id)?.name}</option>)}
    </select></label>
    {error&&<p role="alert">{error}</p>}
    {message&&<p role="status">{message}</p>}
    {position&&draft&&<form className="settings-panel" onSubmit={save}>
      <fieldset disabled={busy}>
        <legend>مجوزهای تکمیلی</legend>
        {Object.entries(permissions).map(([permission,label])=><label key={permission}>
          <input type="checkbox" checked={draft.permissions.includes(permission)} onChange={event=>{
            const checked=event.target.checked;
            setDraft(previous=>previous?{...previous,permissions:checked?[...previous.permissions,permission]:
              previous.permissions.filter(item=>item!==permission)}:null);
          }}/>{label}
        </label>)}
      </fieldset>
      <label>فرآیندهای دارای مجوز مشاهده<select multiple value={draft.processes} disabled={busy}
        onChange={event=>setDraft({...draft,processes:Array.from(event.target.selectedOptions,item=>item.value)})}>
        {data.nodes.filter(node=>node.kind==='PROCESS').map(node=><option key={node.id} value={node.id}>{node.code} · {node.name}</option>)}
      </select></label>
      <button className="primary" disabled={busy}>ذخیرهٔ دسترسی سمت</button>
    </form>}
  </details>;
}
