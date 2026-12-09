import {useState,type FormEvent} from 'react';
import {ChartNoAxesCombined,ClipboardList,Network,Target} from 'lucide-react';
import {namasazOperations} from './namasaz-records';
import {performanceOperations} from './namasaz-performance';
import type {Data} from './types';
import {errorMessage,Heading,Link} from './ui';
import './namasaz.css';

export function Namasaz({data,refresh}:{data:Data;refresh:()=>Promise<void>}){
  const [category,setCategory]=useState<number>();
  const [operation,setOperation]=useState<number>();
  const [index,setIndex]=useState(0);
  const [answer,setAnswer]=useState<string>();
  const [draft,setDraft]=useState<Record<string,string|null>>({});
  const [preview,setPreview]=useState<{commit:()=>Promise<string>}|null>(null);
  const [destination,setDestination]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const modules=[...namasazOperations(data),...performanceOperations(data)];
  const selected=category===undefined?undefined:modules[category];
  const action=operation===undefined?undefined:selected?.operations[operation];
  const field=action?.fields[index];
  const value=field?answer??draft[field.name]??'':'';
  const ready=Boolean(action&&index>=action.fields.length);

  function choose(next?:number){
    setOperation(next);setIndex(0);setAnswer(undefined);setDraft({});setPreview(null);setDestination('');setError('');
  }

  function accept(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!field||!action||busy)return;
    const trimmed=value.trim();
    if((!trimmed&&!field.optional)||(trimmed&&field.options&&!field.options.some(item=>item.value===trimmed))){
      setError('مقدار معتبر «'+field.label+'» را مشخص کنید.');
      return;
    }
    setDraft(field.name==='record'&&trimmed!==draft.record?{...action.defaults?.(trimmed),record:trimmed}:{...draft,[field.name]:trimmed||null});
    setAnswer(undefined);setError('');setIndex(index+1);
  }

  function review(){
    if(!ready||!action||busy)return;
    try{setPreview({commit:action.prepare(draft)});setError('');}
    catch(error){setError(errorMessage(error));}
  }

  async function commit(){
    if(!preview||busy||data.user.role!=='ADMIN')return;
    setBusy(true);setError('');
    try{
      const location=await preview.commit();
      setPreview(null);setOperation(undefined);setDestination(location);
      try{await refresh();}catch{setError('تغییر ثبت شد. برای بازخوانی اطلاعات صفحه را تازه کنید.');}
    }catch(error){setError(errorMessage(error));}
    finally{setBusy(false);}
  }

  return <div className="namasaz layout-page layout-fill" dir="rtl">
    <Heading title="نماساز" description="ساخت و ویرایش فرآیند، چارت سازمانی، شاخص و هدف"/>
    <div className="namasaz-grid layout-card-grid">{modules.map((module,id)=>{
      const Icon=[ClipboardList,Network,ChartNoAxesCombined,Target][id];
      return <button className="panel namasaz-card" key={module.title} type="button" disabled={busy}
        aria-pressed={category===id} onClick={()=>{setCategory(id);choose();}}><Icon size={24}/><strong>{module.title}</strong></button>;
    })}</div>
    {selected&&<section className="panel padded namasaz-section">
      <h2>{selected.title}</h2>
      <div className="namasaz-actions">{selected.operations.map((item,id)=><button className="secondary" key={item.title}
        type="button" disabled={busy} aria-pressed={operation===id} onClick={()=>choose(id)}>{item.title}</button>)}</div>
      {action&&<>
        {field&&!preview&&<form key={field.name} className="namasaz-fields" onSubmit={accept}>
          <label>{field.label}{field.options?<select value={value} onChange={event=>setAnswer(event.target.value)} required={!field.optional}>
            <option value="">{field.optional?'بدون مقدار':'انتخاب کنید'}</option>
            {field.options.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}
          </select>:field.multiline?<textarea value={value} onChange={event=>setAnswer(event.target.value)} maxLength={4000} required={!field.optional}/>:
            <input value={value} onChange={event=>setAnswer(event.target.value)} maxLength={150} required={!field.optional}/>}</label>
          {index>0&&<button className="secondary" type="button" onClick={()=>{setAnswer(undefined);setIndex(index-1);}}>پاسخ قبلی</button>}
          <button className="secondary" type="submit">ارسال پاسخ</button>
        </form>}
        {ready&&!preview&&<div className="namasaz-actions">
          <button type="button" className="secondary" onClick={()=>setIndex(0)}>بازبینی پاسخ‌ها</button>
          <button type="button" className="primary" onClick={review}>پیش‌نمایش تغییرات</button>
        </div>}
        {preview&&<section className="namasaz-preview" aria-label="پیش‌نمایش تغییرات">
          <h3>{action.title}</h3>
          <dl className="namasaz-details">{action.fields.map(field=><div key={field.name}><dt>{field.label}</dt><dd>{field.options?.find(item=>item.value===draft[field.name])?.label??draft[field.name]??'—'}</dd></div>)}</dl>
          <div className="namasaz-actions">
            <button type="button" className="secondary" disabled={busy} onClick={()=>{setPreview(null);setIndex(0);}}>بازبینی پاسخ‌ها</button>
            <button type="button" className="primary" disabled={busy} onClick={()=>void commit()}>{busy?'در حال ثبت…':'تأیید و ثبت'}</button>
          </div>
        </section>}
      </>}
      {error&&<p role="alert" className="alert error">{error}</p>}
      {destination&&<p role="status">تغییر ثبت شد. <Link to={destination}>مشاهدهٔ نتیجه</Link></p>}
    </section>}
  </div>;
}
