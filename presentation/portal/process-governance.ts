import type {Data} from './types';

const governanceSections = ['apqc', 'raci', 'doa'] as const;
export type GovernanceSection = typeof governanceSections[number];

export function governanceSectionForPath(path: string) {
  return governanceSections.find(section => path === '/process-governance/' + section);
}

export const apqcSource = 'https://www.apqc.org/resource-library/resource-listing/apqc-process-classification-framework-pcf-cross-industry-pdf-12';
export const categories = [
  ['1.0', 'چشم‌انداز و راهبرد'], ['2.0', 'توسعه محصول و خدمت'],
  ['3.0', 'بازاریابی و فروش'], ['4.0', 'مدیریت زنجیره تأمین کالاهای فیزیکی'],
  ['5.0', 'ارائه خدمات'], ['6.0', 'خدمات مشتریان'],
  ['7.0', 'سرمایه انسانی'], ['8.0', 'فناوری اطلاعات'],
  ['9.0', 'منابع مالی'], ['10.0', 'دارایی‌ها'],
  ['11.0', 'ریسک، انطباق و تاب‌آوری'], ['12.0', 'روابط بیرونی'],
  ['13.0', 'قابلیت‌های کسب‌وکار'],
] as const;

export const raciRoles = {R: 'مسئول اجرا', A: 'پاسخ‌گو', C: 'طرف مشورت', I: 'مطلع'};
export type RaciRole = keyof typeof raciRoles;
export type RaciRow = {id: string; activity: string; roles: Record<string, RaciRole>};
export type DoaRow = {id: string; decision: string; position: string; condition: string; limit: string; escalation: string; authorityType?:string; notes?:string};
export type Governance = {apqc: string; raci: RaciRow[]; doa: DoaRow[]};
export const emptyGovernance: Governance = {apqc: '', raci: [], doa: []};


export type RelationalRaci = {id:string;process_id:string;activity_label:string;role_label_or_position_id:string|null;raci_type:RaciRole;note:string|null};
export type RelationalDoa = {id:string;process_id:string;decision_subject:string;role_label_or_position_id:string|null;authority_type:string|null;limit_or_condition:string|null;notes:string|null};
type RelationalApqc = {process_id:string;apqc_code:string};

export function mapRelationalGovernance(
  processes:Data['nodes'],raci:RelationalRaci[],doa:RelationalDoa[],apqc:RelationalApqc[],
):Record<string,Governance>{
  const entries:Record<string,Governance>={};
  for(const node of processes)if(node.kind==='PROCESS')entries[node.id]={apqc:'',raci:[],doa:[]};
  for(const row of apqc)if(entries[row.process_id])entries[row.process_id].apqc=row.apqc_code;
  for(const row of raci){
    const position=row.role_label_or_position_id;
    entries[row.process_id]?.raci.push({id:row.id,activity:row.activity_label,roles:position?{[position]:row.raci_type}:{}});
  }
  for(const row of doa)entries[row.process_id]?.doa.push({
    id:row.id,decision:row.decision_subject,position:row.role_label_or_position_id??'',condition:'',
    limit:row.limit_or_condition??'',escalation:'',authorityType:row.authority_type??'',notes:row.notes??'',
  });
  return entries;
}
