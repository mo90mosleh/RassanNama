import type {Data} from './types';
const options=(ids:{id:string;name:string}[])=>ids.map(x=>({value:x.id,label:x.name}));
export function kpiProfileOperations(data:Data) {
 const fields=[
  {name:'name',label:'نام شاخص'}, {name:'code',label:'کد شاخص'},
  {name:'description',label:'توضیحات شاخص',type:'textarea',optional:true},
  {name:'formula_text',label:'فرمول محاسبه',optional:true},
  {name:'unit',label:'واحد سنجش',optional:true}, {name:'frequency',label:'تناوب'},
  {name:'data_source',label:'منبع داده',optional:true},
  {name:'readiness_status',label:'آمادگی داده',type:'select',options:[
    {value:'UNASSESSED',label:'بررسی‌نشده'},{value:'DEFINED',label:'تعریف‌شده'},
    {value:'GAP',label:'نیازمند داده'},{value:'READY',label:'آمادهٔ پایش'}]},
  {name:'org_unit_id',label:'دپارتمان مرتبط',type:'select',optional:true,options:options(data.units)},
  {name:'position_id',label:'سمت مرتبط',type:'select',optional:true,options:options(data.positions.map(x=>({id:x.id,name:x.title})))},
 ];
 return {create:{fields},edit:{fields,defaults:(id:string):Record<string,string>=>Object.fromEntries(Object.entries(data.kpis.find(k=>k.id===id)??{}).map(([field,value])=>[field,String(value??'')]))}};
}
