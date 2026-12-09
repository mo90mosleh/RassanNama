import {useState,type FormEvent} from 'react';
import {ChartNoAxesCombined,ClipboardList,Network,Target,Undo2} from 'lucide-react';
import {revisionField,validateWizardDraft} from './namasaz-revision';
import {namasazOperations,type WizardReceipt} from './namasaz-records';
import {TargetArrowIcon} from './TargetArrowIcon';
import {performanceOperations} from './namasaz-performance';
import type {Data} from './types';
import {errorMessage,Heading,Link} from './ui';
import './namasaz.css';

export function Namasaz({data,refresh,initial,onNavigate}:{data:Data;refresh:()=>Promise<void>;initial?:{category:number;operation:number;record?:string};onNavigate?:()=>void}){
  const records=namasazOperations(data),performance=performanceOperations(data),modules=[records[0],performance[0],records[1],performance[1]];
  const [category,setCategory]=useState<number|undefined>(initial?.category);
  const [operation,setOperation]=useState<number|undefined>(initial?.operation);
  const [index,setIndex]=useState(initial?.record?1:0);
  const [answer,setAnswer]=useState<string>();
  const [draft,setDraft]=useState<Record<string,string|null>>(()=>initial?.record?{...modules[initial.category].operations[initial.operation].defaults?.(initial.record),record:initial.record}:{});
  const [preview,setPreview]=useState<{commit:()=>Promise<string|WizardReceipt>}|null>(null);
  const [destination,setDestination]=useState('');
  const [receipt,setReceipt]=useState<WizardReceipt|null>(null);
  const [turns,setTurns]=useState<{question:string;answer:string}[]>([]);
  const [revising,setRevising]=useState(false);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const selected=category===undefined?undefined:modules[category];
  const action=operation===undefined?undefined:selected?.operations[operation];
  const field=action?.fields[index];
  const value=field?answer??draft[field.name]??'':'';
  const ready=Boolean(action&&index>=action.fields.length);

  function choose(next?:number){
    setOperation(next);setTurns([]);setRevising(false);setIndex(0);setAnswer(undefined);setDraft({});setPreview(null);setDestination('');setError('');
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
    setTurns(previous=>[...previous,{question:field.label,answer:field.options?.find(option=>option.value===trimmed)?.label??(trimmed||'—')}]);
    setAnswer(undefined);setError('');setIndex(revising?action.fields.length:index+1);setRevising(false);
  }

  function review(){
    if(!ready||!action||busy)return;
    try{validateWizardDraft(action.fields,draft);setPreview({commit:action.prepare(draft)});setError('');}
    catch(error){setError(errorMessage(error));}
  }

  async function commit(){
    if(!preview||busy||data.user.role!=='ADMIN')return;
    setBusy(true);setError('');
    try{
      const result=await preview.commit();
      const saved=typeof result==='string'?{href:result}:result;
      setReceipt(saved);setPreview(null);setOperation(undefined);setDestination(saved.href);setMessage('');
      try{await refresh();}catch{setError('تغییر ثبت شد. برای بازخوانی اطلاعات صفحه را تازه کنید.');}
    }catch(error){setError(errorMessage(error));}
    finally{setBusy(false);}
  }

  function revise(next:number){if(busy)return;setPreview(null);setIndex(next);setAnswer(undefined);setRevising(ready);setError('');}
  function interpret(event:FormEvent<HTMLFormElement>){event.preventDefault();if(!action||busy)return;const form=event.currentTarget,command=String(new FormData(form).get('command')??''),next=revisionField(command,action.fields);if(next<0){setError('نام یک فیلد را همراه «تغییر» بنویسید یا از پاسخ‌های فعلی انتخاب کنید.');return;}form.reset();revise(next);}
  async function undo(){if(!receipt?.undo||busy||data.user.role!=='ADMIN')return;setBusy(true);setError('');try{await receipt.undo();setReceipt(null);setDestination('');setMessage('آخرین عملیات واگردانی شد.');await refresh();}catch(error){setError(errorMessage(error));}finally{setBusy(false);}}
  return <div className="namasaz layout-page layout-fill" dir="rtl">
    {!initial&&<><Heading title="نماساز" description="ساخت و ویرایش فرآیند، چارت سازمانی، شاخص و هدف"/>
    <div className="namasaz-grid layout-card-grid">{modules.map((module,id)=>{
      const Icon=[ClipboardList,TargetArrowIcon,Network,Target][id];
      return <button className="panel namasaz-card" key={module.title} type="button" disabled={busy}
        aria-pressed={category===id} onClick={()=>{setCategory(id);choose();}}><Icon size={24}/><strong>{module.title}</strong></button>;
    })}</div></>}
    {selected&&<section className="panel padded namasaz-section">
      <h2>{initial?action?.title:selected.title}</h2>
      {!initial&&<div className="namasaz-actions">{selected.operations.map((item,id)=><button className="secondary" key={item.title}
        type="button" disabled={busy} aria-pressed={operation===id} onClick={()=>choose(id)}>{item.title}</button>)}</div>}
      {action&&<>
        <ol className="namasaz-dialogue" aria-label="گفت‌وگو با نماساز">{turns.map((turn,i)=><li key={i}><span>{turn.question}</span><strong>{turn.answer}</strong></li>)}</ol>
        {Object.keys(draft).length>0&&!preview&&<><form className="namasaz-revision" onSubmit={interpret}><label>درخواست اصلاح<input name="command" placeholder="مثلاً مالکش رو تغییر بده" required maxLength={150}/></label><button type="submit" className="secondary" disabled={busy}>اعمال درخواست</button></form><div className="namasaz-actions" aria-label="پاسخ‌های فعلی">{action.fields.map((item,i)=>item.name in draft&&!(initial?.record&&item.name==='record')&&<button className="text-button" type="button" key={item.name} disabled={busy} onClick={()=>revise(i)}>{item.label} · {item.options?.find(option=>option.value===draft[item.name])?.label??draft[item.name]??'—'}</button>)}</div></>}

        {field&&!preview&&<form key={field.name} className="namasaz-fields" onSubmit={accept}>
          <label>{field.label}{field.options?<select aria-label={field.label} value={value} onChange={event=>setAnswer(event.target.value)} required={!field.optional}>
            <option value="">{field.optional?'بدون مقدار':'انتخاب کنید'}</option>
            {field.options.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}
          </select>:field.multiline?<textarea aria-label={field.label} value={value} onChange={event=>setAnswer(event.target.value)} maxLength={4000} required={!field.optional}/>:
            <input aria-label={field.label} value={value} onChange={event=>setAnswer(event.target.value)} maxLength={150} required={!field.optional}/>}</label>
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
      {message&&<p role="status">{message}</p>}
      {receipt?.undo&&<button type="button" className="secondary" disabled={busy} onClick={()=>void undo()}><Undo2 size={16}/>واگردانی آخرین عملیات</button>}
      {destination&&<p role="status">تغییر ثبت شد. <span onClick={onNavigate}><Link to={destination}>مشاهدهٔ نتیجه</Link></span></p>}
    </section>}
  </div>;
}
