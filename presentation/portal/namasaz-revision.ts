import type{WizardField}from'./namasaz-records';
export function revisionField(command:string,fields:WizardField[]){
 const normalized=command.trim().replace(/[‌ـ]/g,' ').replace(/ي/g,'ی').replace(/ك/g,'ک');
 if(!/عوض|تغییر|اصلاح|ویرایش/.test(normalized))return -1;
 const aliases:Record<string,RegExp>={owner_org_unit_id:/مالک|مسئول/,ownerUnit:/مالک|مسئول/,name:/نامش|اسمش|نام آیتم/,title:/عنوانش|اسمش/,code:/کدش|کد آیتم/,summary:/شرحش|توضیحش/};
 const matches=fields.map((field,index)=>({field,index})).filter(({field})=>field.name!=='record'&&(normalized.includes(field.label)||aliases[field.name]?.test(normalized)));
 return matches.length===1?matches[0].index:-1;
}
export function validateWizardDraft(fields:WizardField[],draft:Record<string,string|null>){
 for(const field of fields){const value=draft[field.name]?.trim()??'';if((!field.optional&&!value)||(value&&field.options&&!field.options.some(option=>option.value===value)))throw Error('مقدار معتبر «'+field.label+'» را مشخص کنید.');}
}
