import type {Data} from '../types';
import {latestKpiValue} from '../kpi-monitoring-storage';
import {currentDepartmentObjectives} from '../okr/portfolio-storage';
import type {Reply} from './types';

export type PersonalTopic='identity'|'processes'|'indicators'|'objectives'|'wizard';

const dateFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'});
const number=new Intl.NumberFormat('fa-IR',{maximumFractionDigits:2});
const empty=(message:string):Reply=>({paragraphs:[message],links:[],sources:[]});

export function personalTopic(question:string,previous?:PersonalTopic):PersonalTopic|undefined{
  const normalized=question.normalize('NFKC').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/\u200c/g,' ');
  if(/نما ?ساز|ویزارد/.test(normalized))return 'wizard';
  if(/کی هستم|اسم من|نام من|سمت من|سمت های من|سمتم|دپارتمان من|نقش من/.test(normalized))return 'identity';
  if(/فرایندهای من|فرآیندهای من|فرایند من|فرآیند من|وظایفم|وظایف من|مسئولیت های من/.test(normalized))return 'processes';
  if(/شاخص های من|شاخص من|kpi من/.test(normalized.toLowerCase()))return 'indicators';
  if(/اهداف من|اهدافم|هدف من|okr من/.test(normalized.toLowerCase()))return 'objectives';
  if(previous&&/^(?:و )?(?:مقدار فعلی|پیشرفتشان|پیشرفت آن ها|نتایج کلیدی شان)(?: چقدر است| چیست| چطور است)?[؟?\s]*$/.test(normalized.trim()))return previous;
}

export function answerPersonalTopic(data:Data,topic:PersonalTopic,now=new Date()):Reply {
  if(topic==='wizard'){
    if(data.user.role!=='ADMIN')return empty('نماساز از پنل مدیریت برای مدیران مجاز در دسترس است.');
    return {paragraphs:['در نماساز موضوع و عملیات را انتخاب کنید. پاسخ‌ها را مرحله‌به‌مرحله وارد کنید و پیش‌نمایش را پیش از تأیید بررسی کنید.'],
      links:[{href:'/namasaz',label:'نماساز'}],sources:[]};
  }
  const person=data.persons.find(item=>item.id===data.user.personId);
  if(!person){
    const role=data.user.role==='ADMIN'?'مدیر سازمان':data.user.role==='VIEWER'?'مشاهده‌گر سازمان':'کاربر سازمان';
    return empty('این حساب با نقش «'+role+'» وارد شده است. شخص یا سمت مشخصی برای این حساب ثبت نشده است.');
  }
  const positionIds=new Set(data.assignments.filter(row=>row.person_id===person.id).map(row=>row.position_id));
  const positions=data.positions.filter(position=>positionIds.has(position.id));
  const departmentIds=[...new Set(positions.map(item=>item.org_unit_id))];

  if(topic==='identity'){
    const assignments=positions.map(position=>{
      const unit=data.units.find(item=>item.id===position.org_unit_id);
      return position.title+(unit?' در '+unit.name:'');
    });
    return {paragraphs:['شما '+person.display_name+' هستید.',assignments.length?
      'سمت‌های ثبت‌شده: '+assignments.join('، ')+'.':'سمتی برای شما ثبت نشده است.'],links:[],sources:[]};
  }

  if(topic==='processes'){
    const ids=new Set((data.responsibilities??[])
      .filter(row=>row.role_label_or_position_id&&positionIds.has(row.role_label_or_position_id)).map(row=>row.process_id));
    const rows=data.nodes.filter(process=>process.kind==='PROCESS'&&ids.has(process.id));
    if(!rows.length)return empty('مسئولیت فرآیندی برای سمت‌های شما در RACI یا DOA ثبت نشده است.');
    return {paragraphs:['مسئولیت‌های ثبت‌شده برای سمت‌های شما: '+rows.map(row=>row.name).join('، ')+'.'],
      links:rows.slice(0,10).map(row=>({href:'/processes/'+row.id,label:row.name})),sources:[]};
  }

  if(topic==='indicators'){
    const ids=new Set((data.kpiOrgLinks??[])
      .filter(row=>row.position_id&&positionIds.has(row.position_id)).map(row=>row.kpi_id));
    const rows=data.kpis.filter(kpi=>ids.has(kpi.id));
    if(!rows.length)return empty('شاخص مستقیمی برای سمت‌های شما ثبت نشده است.');
    const paragraphs=rows.slice(0,10).map(kpi=>{
      const latest=latestKpiValue(data,kpi.id);
      const units=kpi.unit?' '+kpi.unit:'';
      const actual=latest?'آخرین مقدار: '+number.format(latest.value)+units:'اندازه‌گیری ثبت نشده است';
      const target=kpi.target_value==null?'هدف تعیین نشده است':'هدف: '+number.format(kpi.target_value)+units;
      return kpi.name+' · '+actual+' · '+target;
    });
    return {paragraphs,links:rows.slice(0,10).map(kpi=>({href:'/kpis/'+kpi.id,label:kpi.name})),sources:[]};
  }

  const portfolio=data.okr?.portfolio;
  if(!portfolio)return empty('اطلاعات اهداف من در دسترس نیست.');
  const {objectives}=currentDepartmentObjectives(portfolio,departmentIds,false,dateFormat.format(now));
  if(!objectives.length)return empty('هدف جاری برای دپارتمان‌های شما ثبت نشده است.');
  return {paragraphs:objectives.slice(0,10).flatMap(goal=>[
    goal.title,
    ...portfolio.keyResults.filter(result=>result.objectiveId===goal.id).slice(0,8).map(result=>
      result.title+' · فعلی: '+number.format(result.current)+' · هدف: '+number.format(result.target)+' '+result.unit),
  ]),links:[{href:'/dashboard',label:'اهداف من'}],sources:[]};
}
