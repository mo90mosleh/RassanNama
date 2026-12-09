import{useState}from'react';
import{Pencil}from'lucide-react';
import{Modal}from'./Modal';import{Namasaz}from'./Namasaz';import type{Data}from'./types';
export function WizardEditAction({data,category,operation,record,refresh}:{data:Data;category:number;operation:number;record?:string;refresh:()=>Promise<void>}){
 const[open,setOpen]=useState(false);if(data.user.role!=='ADMIN'||!data.authorization)return null;
 return <><button type="button" className="primary section-edit-action" onClick={()=>setOpen(true)}><Pencil size={15}/>ویرایش با نماساز</button>{open&&<Modal label="ویرایش با نماساز" className="panel padded namasaz-inline-dialog" onClose={()=>setOpen(false)}><Namasaz data={data} refresh={refresh} initial={{category,operation,record}} onNavigate={()=>setOpen(false)}/><button type="button" className="secondary" onClick={()=>setOpen(false)}>بستن ویرایشگر نماساز</button></Modal>}</>;
}
