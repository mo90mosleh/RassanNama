import type {Data} from '../types';
import {latestKpiObservation} from '../kpi-monitoring-storage';
import {currentDepartmentObjectives} from '../okr/portfolio-storage';
import {activeKpiTargets} from '../okr/kpi-targets';
import {keyResultProgress,objectiveProgress} from '../okr/model';
import type {Reply} from './types';
export type PersonalTopic='identity'|'processes'|'indicators'|'departmentIndicators'|'responsibilities'|'authorities'|'objectives'|'wizard';
const dateFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'});
const number=new Intl.NumberFormat('fa-IR',{maximumFractionDigits:2});
const empty=(message:string):Reply=>({paragraphs:[message],links:[],sources:[]});
export function personalTopic(question:string,previous?:PersonalTopic):PersonalTopic|undefined{
 const q=question.normalize('NFKC').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/\u200c/g,' ').trim().toLowerCase();
 if(/نما ?ساز|ویزارد/.test(q))return'wizard';
 if(/اختیاراتم|اختیارات من|اختیار من|حدود اختیارم|چه اختیاری دارم|doa من/.test(q))return'authorities';
 if(/raci من|نقش من در ماتریس|مسئولیت های من|مسئولیت هام|مسئولیتم/.test(q))return'responsibilities';
 if(/فر[آا]یندهای من|فر[آا]یند من|وظایفم|وظایف من|کدوم فرآیند.*من|کدام فرآیند.*من/.test(q))return'processes';
 if(/شاخص.*(?:دپارتمان|واحد).*(?:من|ما)|شاخص های واحدم|kpi.*واحدم/.test(q))return'departmentIndicators';
 if(/شاخص های من|شاخص من|شاخص هام|شاخص.*سمتم|kpi من/.test(q))return'indicators';
 if(/اهداف من|اهدافم|هدف من|okr من|نتایج کلیدی من/.test(q))return'objectives';
 if(/من کیم|کی هستم|اسم من|اسمم|نام من|سمت من|سمت های من|سمتم|دپارتمان من|نقش من|چه سمت هایی دارم|کدام واحد هستم/.test(q))return'identity';
 if(previous&&/^(?:و )?(?:مقدار فعلی|مقدارشون|هدفشون چیه|هدفشون|هدفشان|هدف آن ها|پیشرفتشان|پیشرفتشون|پیشرفت آن ها|نتایج کلیدی شان|نتایج کلیدیشون)(?: چقدر است| چقدره| چنده| چیست| چی| چطور است)?[؟?\s]*$/.test(q))return previous;
}
export function answerPersonalTopic(data:Data,topic:PersonalTopic,now=new Date()):Reply{
 if(topic==='wizard')return data.user.role!=='ADMIN'?empty('نماساز از پنل مدیریت برای مدیران مجاز در دسترس است.'):{paragraphs:['در نماساز موضوع و عملیات را انتخاب کنید. پاسخ‌ها را مرحله‌به‌مرحله وارد کنید؛ پاسخ قبلی را انتخاب کنید یا درخواست اصلاح بنویسید، سپس پیش‌نمایش را پیش از تأیید بررسی کنید.'],links:[{href:'/namasaz',label:'نماساز'}],sources:[]};
 const person=data.persons.find(p=>p.id===data.user.personId);
 if(!person)return empty('این حساب با نقش «'+(data.user.role==='ADMIN'?'مدیر سازمان':data.user.role==='VIEWER'?'مشاهده‌گر سازمان':'کاربر سازمان')+'» وارد شده است. شخص یا سمت مشخصی برای این حساب ثبت نشده است.');
 const positionIds=new Set(data.assignments.filter(a=>a.person_id===person.id).map(a=>a.position_id)),positions=data.positions.filter(p=>positionIds.has(p.id)),departmentIds=[...new Set(positions.map(p=>p.org_unit_id))];
 if(topic==='identity')return{paragraphs:['شما '+person.display_name+' هستید.',positions.length?'سمت‌های ثبت‌شده: '+positions.map(p=>p.title+' در '+(data.units.find(u=>u.id===p.org_unit_id)?.name??'دپارتمان ثبت‌نشده')).join('، ')+'.':'سمتی برای شما ثبت نشده است.'],links:[],sources:[]};
 if(['processes','responsibilities','authorities'].includes(topic)){
  const raci=(data.governanceRows?.raci??[]).filter(r=>r.role_label_or_position_id&&positionIds.has(r.role_label_or_position_id)),doa=(data.governanceRows?.doa??[]).filter(r=>r.role_label_or_position_id&&positionIds.has(r.role_label_or_position_id));
  const ids=new Set((data.responsibilities??[]).filter(r=>r.role_label_or_position_id&&positionIds.has(r.role_label_or_position_id)).map(r=>r.process_id));
  const rows=data.nodes.filter(p=>p.kind==='PROCESS'&&ids.has(p.id)),names=new Map(data.nodes.filter(p=>p.kind==='PROCESS').map(p=>[p.id,p.name]));
  if(topic==='processes')return rows.length?{paragraphs:['مسئولیت‌های ثبت‌شده برای سمت‌های شما: '+rows.map(p=>p.name).join('، ')+'.'],links:rows.slice(0,20).map(p=>({href:'/processes/'+p.id,label:p.name})),sources:[]}:empty('مسئولیت فرآیندی برای سمت‌های شما در RACI یا DOA ثبت نشده است.');
  const labels:Record<string,string>={R:'مسئول اجرا',A:'پاسخ‌گو',C:'مشاور',I:'مطلع'};
  const details=topic==='authorities'?doa.filter(r=>names.has(r.process_id)).map(r=>({id:r.process_id,text:names.get(r.process_id)+' · '+r.decision_subject+' · '+(r.authority_type??'نوع اختیار ثبت نشده')+' · '+(r.limit_or_condition??'سقف یا شرط ثبت نشده')})):raci.filter(r=>names.has(r.process_id)).map(r=>({id:r.process_id,text:names.get(r.process_id)+' · '+r.activity_label+' · '+labels[r.raci_type]}));
  return details.length?{paragraphs:details.slice(0,20).map(r=>r.text),links:[...new Set(details.map(r=>r.id))].slice(0,20).map(id=>({href:'/processes/'+id,label:names.get(id)!})),sources:[]}:empty(topic==='authorities'?'اختیار ثبت‌شده‌ای برای سمت‌های شما در داده‌های مجاز نداریم.':'نقش RACI ثبت‌شده‌ای برای سمت‌های شما در داده‌های مجاز نداریم.');
 }
 if(topic==='indicators'||topic==='departmentIndicators'){
  // Relevance follows actual assignments, never the broader visibility grants.
  const ids=new Set((data.kpiOrgLinks??[]).filter(r=>topic==='indicators'?r.position_id&&positionIds.has(r.position_id):r.org_unit_id&&departmentIds.includes(r.org_unit_id)).map(r=>r.kpi_id));
  const rows=data.kpis.filter(k=>ids.has(k.id));if(!rows.length)return empty(topic==='indicators'?'شاخص مستقیمی برای سمت‌های شما ثبت نشده است.':'شاخص دپارتمانی مرتبط با واحدهای شما در داده‌های مجاز ثبت نشده است.');
  const targets=data.okr?activeKpiTargets(data.okr.portfolio,dateFormat.format(now)):new Map<string,number[]>();
  return{paragraphs:rows.slice(0,20).map(k=>{const latest=latestKpiObservation(data,k.id),unit=k.unit?' '+k.unit:'',values=targets.get(k.id),target=values?.length?'هدف دورهٔ جاری: '+values.map(v=>number.format(v)+unit).join('، '):k.target_value==null?'هدف تعیین نشده است':'هدف مرجع: '+number.format(k.target_value)+unit;return k.name+' · '+(latest?'آخرین مقدار: '+number.format(latest.value)+unit+' · دوره: '+latest.date:'اندازه‌گیری ثبت نشده است')+' · '+target;}),links:rows.slice(0,20).map(k=>({href:'/kpis/'+k.id,label:k.name})),sources:[]};
 }
 const portfolio=data.okr?.portfolio;if(!portfolio)return empty('اطلاعات اهداف من در دسترس نیست.');
 const{objectives}=currentDepartmentObjectives(portfolio,departmentIds,false,dateFormat.format(now));
 if(!objectives.length)return empty('هدف جاری برای دپارتمان‌های شما ثبت نشده است.');
 return{paragraphs:objectives.slice(0,20).flatMap(goal=>[goal.title+' · پیشرفت: '+number.format(objectiveProgress(portfolio,goal.id))+'٪',...portfolio.keyResults.filter(r=>r.objectiveId===goal.id).slice(0,10).map(r=>r.title+' · فعلی: '+number.format(r.current)+' · هدف: '+number.format(r.target)+' '+r.unit+' · پیشرفت: '+number.format(keyResultProgress(r))+'٪')]),links:[{href:'/dashboard',label:'اهداف من'}],sources:[]};
}
