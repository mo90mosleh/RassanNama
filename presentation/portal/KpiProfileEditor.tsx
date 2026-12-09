import {useState,type FormEvent} from 'react';
import {Modal} from './Modal';
import {savePortalKpiProfile} from './pages-store';
import type {KPI} from './types';

const readiness={
  UNASSESSED:'بررسی‌نشده', DEFINED:'تعریف‌شده', GAP:'نیازمند داده', READY:'آمادهٔ پایش',
};

export function KpiProfileEditor({organizationId,kpi,refresh}:{
  organizationId:string; kpi:KPI; refresh:()=>Promise<void>;
}){
  const [open,setOpen]=useState(false);
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');

  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(pending)return;
    const form=new FormData(event.currentTarget);
    const value=(key:string)=>String(form.get(key)??'').trim();
    const target=value('target_value');
    const targetValue=target===''?null:Number(target);
    if(!value('name')||!value('code')||(targetValue!==null&&!Number.isFinite(targetValue))){
      setError('نام، کد یا مقدار هدف را بررسی کنید.');
      return;
    }
    setPending(true);
    setError('');
    try{
      await savePortalKpiProfile(organizationId,kpi,{
        name:value('name'),code:value('code'),description:value('description')||null,
        formula_text:value('formula_text')||null, unit:value('unit')||null,
        frequency:value('frequency')||null,data_source:value('data_source')||null,
        target_value:targetValue,readiness_status:value('readiness_status'),
      });
      setOpen(false);
      await refresh();
    }catch(error){setError(error instanceof Error?error.message:'ذخیرهٔ شاخص انجام نشد.');}
    finally{setPending(false);}
  }

  return <>
    <button type="button" className="secondary" onClick={()=>{setOpen(true);setError('');}}>ویرایش شناسنامهٔ شاخص</button>
    {open&&<Modal label="ویرایش شناسنامهٔ شاخص" className="panel padded" onClose={()=>{if(!pending)setOpen(false);}}>
      <h2>ویرایش {kpi.name}</h2>
      <form className="kpi-form" onSubmit={save}>
        <label>نام شاخص<input name="name" required maxLength={240} defaultValue={kpi.name}/></label>
        <label>کد شاخص<input name="code" dir="ltr" required maxLength={80} defaultValue={kpi.code}/></label>
        <label>تعریف شاخص<textarea name="description" maxLength={3000} defaultValue={kpi.description??''}/></label>
        <label>فرمول محاسبه<textarea name="formula_text" maxLength={2000} defaultValue={kpi.formula_text??''}/></label>
        <label>واحد سنجش<input name="unit" maxLength={120} defaultValue={kpi.unit??''}/></label>
        <label>تناوب<input name="frequency" maxLength={120} defaultValue={kpi.frequency??''}/></label>
        <label>منبع داده<input name="data_source" maxLength={600} defaultValue={kpi.data_source??''}/></label>
        <label>مقدار هدف<input type="number" name="target_value" step="any" defaultValue={kpi.target_value??''}/></label>
        <label>آمادگی داده<select name="readiness_status" defaultValue={kpi.readiness_status}>
          {Object.entries(readiness).map(([value,label])=><option key={value} value={value}>{label}</option>)}
        </select></label>
        {error&&<p role="alert">{error}</p>}
        <button type="submit" className="primary" disabled={pending}>ذخیره</button>
        <button type="button" className="secondary" disabled={pending} onClick={()=>setOpen(false)}>انصراف</button>
      </form>
    </Modal>}
  </>;
}
