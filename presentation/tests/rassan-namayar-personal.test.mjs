import {test} from 'node:test';
import assert from 'node:assert/strict';
import {answerPersonalTopic,personalTopic} from '../portal/namayar/personal.ts';

const access={fullOkr:true,powerBi:false,orgCurrentObjectives:true,departmentIds:['a','b']};
const employee={
  user:{role:'EMPLOYEE',personId:'person-fixture'},authorization:access,
  persons:[{id:'person-fixture',display_name:'کارمند آزمایشی'}],
  units:[{id:'a',name:'واحد نخست'},{id:'b',name:'واحد دوم'}],
  positions:[{id:'p1',title:'سمت نخست',org_unit_id:'a'},{id:'p2',title:'سمت دوم',org_unit_id:'b'}],
  assignments:[{person_id:'person-fixture',position_id:'p1'},{person_id:'person-fixture',position_id:'p2'}],
  nodes:[
    {id:'own1',kind:'PROCESS',name:'فرآیند وظیفه اول'},{id:'own2',kind:'PROCESS',name:'فرآیند وظیفه دوم'},
    {id:'visible',kind:'PROCESS',name:'فرآیند فقط قابل مشاهده'},
  ],
  responsibilities:[
    {process_id:'own1',role_label_or_position_id:'p1'},
    {process_id:'own2',role_label_or_position_id:'p2'},
    {process_id:'visible',role_label_or_position_id:'unassigned'},
  ],
  kpis:[{id:'k1',name:'شاخص مرتبط',target_value:0},{id:'k2',name:'شاخص بدون مسئولیت',target_value:12}],
  kpiOrgLinks:[{kpi_id:'k1',position_id:'p2'},{kpi_id:'k2',position_id:'unassigned'}],
  okr:{portfolio:{
    cycles:[{id:'c1',status:'ACTIVE',startDate:'2025-01-01',endDate:'2025-12-31'}],
    objectives:[
      {id:'o1',cycleId:'c1',ownerUnitId:'a',level:'DEPARTMENT',title:'هدف دپارتمان نخست'},
      {id:'o2',cycleId:'c1',ownerUnitId:'b',level:'DEPARTMENT',title:'هدف دپارتمان دوم'},
      {id:'o3',cycleId:'c1',ownerUnitId:'elsewhere',level:'DEPARTMENT',title:'هدف بدون مسئولیت'},
    ],
    keyResults:[{objectiveId:'o2',title:'نتیجه کلیدی آزمایشی',current:3,target:5,unit:'مورد'}],
  }},
};

test('personal Namayar answers include all assigned positions while separating duties from broad visibility',()=>{
  const identity=answerPersonalTopic(employee,'identity').paragraphs.join(' ');
  assert.match(identity,/کارمند آزمایشی/);
  assert.match(identity,/سمت نخست.*واحد نخست.*سمت دوم.*واحد دوم/);
  const processes=answerPersonalTopic(employee,'processes');
  assert.deepEqual(processes.links.map(link=>link.href),['/processes/own1','/processes/own2']);
  assert.doesNotMatch(processes.paragraphs.join(' '),/فقط قابل مشاهده/);
  const indices=answerPersonalTopic(employee,'indicators').paragraphs.join(' ');
  assert.match(indices,/اندازه‌گیری ثبت نشده است/);
  assert.match(indices,/هدف مرجع: ۰/);
  assert.doesNotMatch(indices,/بدون مسئولیت/);
});

test('personal progress uses the authorized current departments and supports a contextual follow-up',()=>{
  const topic=personalTopic('اهداف من چیست؟');
  assert.equal(topic,'objectives');
  assert.equal(personalTopic('مقدار فعلی چقدر است؟',topic),'objectives');
  const answer=answerPersonalTopic(employee,topic,new Date('2025-04-01T12:00:00Z')).paragraphs.join(' ');
  assert.match(answer,/هدف دپارتمان نخست.*هدف دپارتمان دوم.*نتیجه کلیدی آزمایشی/);
  assert.doesNotMatch(answer,/هدف بدون مسئولیت/);
});

test('dedicated Viewer gets their read-only role without an invented person identity',()=>{
  const answer=answerPersonalTopic({...employee,user:{role:'VIEWER'}},'identity').paragraphs.join(' ');
  assert.match(answer,/مشاهده‌گر/);
  assert.doesNotMatch(answer,/کارمند آزمایشی|سمت نخست/);
});

test('Namayar offers a direct Namasaz link only to the verified administrator',()=>{
  const topic=personalTopic('نماساز چطور کار می‌کند؟');
  assert.equal(topic,'wizard');
  assert.deepEqual(answerPersonalTopic(employee,topic).links,[]);
  assert.deepEqual(answerPersonalTopic({...employee,user:{role:'VIEWER'}},topic).links,[]);
  const admin=answerPersonalTopic({...employee,user:{role:'ADMIN'}},topic);
  assert.deepEqual(admin.links,[{href:'/namasaz',label:'نماساز'}]);
  assert.match(admin.paragraphs.join(' '),/پیش‌نمایش/);
});

test('department KPIs follow assigned units, zero is real, and current targets use the workspace calculation',()=>{
 const data=structuredClone(employee);data.kpis.push({id:'kd',name:'شاخص واحد نخست',target_value:null,unit:'عدد'},{id:'other',name:'شاخص فقط قابل مشاهده',target_value:99});
 data.kpiOrgLinks.push({kpi_id:'kd',org_unit_id:'a'},{kpi_id:'other',org_unit_id:'unassigned'});
 data.kpiMeasurements=[{measurement_id:'m',kpi_id:'kd',period_start:'2025-03-01',period_end:'2025-03-31',actual_value:0,note:null,created_at:'2025-04-01T12:00:00Z'}];
 data.okr.portfolio.keyResults.push({id:'kr-dept',objectiveId:'o1',title:'نتیجه',baseline:0,current:0,target:5,weight:1,unit:'عدد',kpiId:'kd'});
 const answer=answerPersonalTopic(data,'departmentIndicators',new Date('2025-04-01T12:00:00Z')).paragraphs.join(' ');
 assert.match(answer,/آخرین مقدار: ۰/);assert.match(answer,/هدف دورهٔ جاری: ۵/);assert.doesNotMatch(answer,/فقط قابل مشاهده/);
 assert.equal(personalTopic('شاخص های واحدم چیه؟'),'departmentIndicators');assert.equal(personalTopic('هدفشون چنده؟','departmentIndicators'),'departmentIndicators');
});
test('RACI duties and DOA authorities include only assigned positions and permitted process records',()=>{
 const data=structuredClone(employee);data.governanceRows={raci:[{id:'r',process_id:'own1',role_label_or_position_id:'p1',activity_label:'بررسی درخواست',raci_type:'A'}],doa:[{id:'d',process_id:'own2',role_label_or_position_id:'p2',decision_subject:'تأیید هزینه',authority_type:'تأیید نهایی',limit_or_condition:'تا سقف مصوب'},{id:'hidden',process_id:'not-visible',role_label_or_position_id:'p2',decision_subject:'نباید فاش شود'}]};
 assert.match(answerPersonalTopic(data,'responsibilities').paragraphs.join(' '),/بررسی درخواست.*پاسخ‌گو/);
 const authority=answerPersonalTopic(data,'authorities').paragraphs.join(' ');assert.match(authority,/تأیید هزینه.*سقف مصوب/);assert.doesNotMatch(authority,/نباید فاش شود/);
 assert.equal(personalTopic('چه اختیاری دارم؟'),'authorities');
});

test('specific Persian personal questions take precedence over generic identity fragments',()=>{
 assert.equal(personalTopic('شاخص های دپارتمان من چیست؟'),'departmentIndicators');
 assert.equal(personalTopic('نقش من در ماتریس چیست؟'),'responsibilities');
 assert.equal(personalTopic('اختیاراتم چیست؟'),'authorities');
 assert.equal(personalTopic('من کیم؟'),'identity');
 assert.equal(personalTopic('هدفشون چیه؟','indicators'),'indicators');
});
