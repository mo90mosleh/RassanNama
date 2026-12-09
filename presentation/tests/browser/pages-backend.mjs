import {expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {createOkrPatch} from '../../portal/okr/portfolio-storage.ts';
import {authorizationScope} from '../../portal/authorization-scope.ts';

const snapshot=JSON.parse(await readFile(new URL('../../data/rassan-presentation.json',import.meta.url),'utf8'));
const config=JSON.parse(await readFile(new URL('../../pages-config.json',import.meta.url),'utf8'));
const tables={
  organizations:'organization',org_units:'units',positions:'positions',persons:'persons',
  assignments:'assignments',process_nodes:'nodes',process_profiles:'profiles',kpis:'kpis',
  process_kpis:'links',kpi_org_links:'kpiOrgLinks',documents:'documents',bpms_references:'references',
  process_relations:'relations',kpi_data_requirements:'requirements',process_training_videos:'trainingVideos',
  power_bi_reports:'reports',raci_rows:'raci',authority_rows:'authority',
  process_apqc_classifications:'apqc',kpi_dashboard_cards:'cards',
};
const accounts={
  ADMIN:{username:'Admin',email:'administrator@example.invalid',id:'11000000-0000-4000-8000-000000000001'},
  VIEWER:{username:'Viewer',email:'viewer@example.invalid',id:'11000000-0000-4000-8000-000000000002'},
  EMPLOYEE:{username:'Employee',email:'employee@example.invalid',id:'11000000-0000-4000-8000-000000000003'},
};
const password='synthetic-browser-password';
const emptyPortfolio={cycles:[],objectives:[],keyResults:[],checkins:[],pillars:[]};

export async function loginAs(page,role='VIEWER',{email=false,invalidPassword=false}={}){
  await page.goto('./#/login');
  const account=accounts[role];
  await page.getByLabel('نام کاربری یا ایمیل',{exact:true}).fill(email?account.email:account.username);
  await page.getByLabel('رمز عبور',{exact:true}).fill(invalidPassword?'invalid-fixture-password':password);
  await page.getByRole('button',{name:'ورود',exact:true}).click();
  if(!invalidPassword)await expect(page).toHaveURL(role==='ADMIN'?/#\/admin$/:/#\/organization\/chart$/);
}
export const loginAdmin=page=>loginAs(page,'ADMIN',{email:true});

export async function backend(page,{role='VIEWER',signedIn=true,portfolio=emptyPortfolio,employee,fixture=snapshot}={}){
  const data=structuredClone(fixture);
  data.organization.id=config.organizationId;
  data.trainingVideos=[];
  data.persons=(data.persons??[]).map((person,index)=>({...person,email:'person-'+(index+1)+'@example.invalid',phone:'',avatar_data_url:null}));
  const relations=data.relations??[];
  const scopedPerson=employee??{personId:data.persons[0]?.id,processIds:[relations[0]?.source_process_id],kpiIds:[data.kpis[0]?.id]};
  let okr=createOkrPatch(emptyPortfolio,structuredClone(portfolio));
  let revision=0;
  Object.defineProperty(data,'replaceFixturePortfolio',{value(next){
    okr=createOkrPatch(emptyPortfolio,structuredClone(next));
    revision++;
  }});
  const sessions=new Map();
  const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
  function issue(role){
    const {email,id}=accounts[role];
    const user={id,email,aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}};
    const expires=Math.floor(Date.now()/1000)+3600;
    const jwt=encode({alg:'HS256',typ:'JWT'})+'.'+encode({sub:id,session_id:randomUUID(),exp:expires})+'.fixture';
    const session={access_token:jwt,refresh_token:randomUUID(),expires_at:expires,expires_in:3600,token_type:'bearer',user};
    sessions.set('Bearer '+jwt,{role,user,session});
    return session;
  }

  await page.route(config.url+'/**',async route=>{
    const request=route.request();
    const url=new URL(request.url());
    const path=url.pathname;
    const method=request.method();
    const body=request.postData()?request.postDataJSON():{};
    const bearer=request.headers().authorization;
    const current=sessions.get(bearer);
    const reject=(status,code)=>route.fulfill({status,json:{code,error_code:code}});

    if(path==='/functions/v1/rassan-sign-in'||path==='/auth/v1/token'){
      const key=Object.keys(accounts).find(role=>path.includes('/functions/')?
        accounts[role].username.toLowerCase()===body.username?.toLowerCase():accounts[role].email===body.email);
      if(!key||body.password!==password)return reject(400,'invalid_credentials');
      return route.fulfill({json:issue(key)});
    }
    if(!current)return reject(401,'not_authenticated');
    if(path==='/auth/v1/user')return route.fulfill({json:current.user});
    if(path==='/auth/v1/logout'){
      sessions.delete(bearer);
      return route.fulfill({status:204});
    }

    const admin=current.role==='ADMIN';
    const personal=current.role==='EMPLOYEE';
    const table=path.split('/').at(-1);
    if(table==='portal_memberships'){
      expect(url.searchParams.get('user_id')).toBe('eq.'+current.user.id);
      return route.fulfill({json:{role:current.role,person_id:personal?scopedPerson.personId:null}});
    }
    const access={
      fullOkr:!personal,powerBi:!personal,orgCurrentObjectives:!personal,departmentIds:[],
    };
    if(table==='rassan_access_context')return route.fulfill({json:access});
    if(table==='rassan_session_scope'){
      const {processIds,kpiIds,personId}=scopedPerson;
      const scoped={
        user:{role:current.role,personId:personal?personId:undefined},authorization:access,
        assignments:data.assignments??[],
        nodes:personal?data.nodes.filter(row=>row.kind==='GROUP'||processIds.includes(row.id)):data.nodes,
        kpis:personal?data.kpis.filter(row=>kpiIds.includes(row.id)):data.kpis,
        kpiOrgLinks:personal?(data.kpiOrgLinks??[]).filter(row=>kpiIds.includes(row.kpi_id)):data.kpiOrgLinks,
        responsibilities:[...(data.raci??[]),...(data.authority??[])],
      };
      return route.fulfill({json:authorizationScope(scoped)});
    }
    if(table==='rassan_okr_portfolio')return route.fulfill({json:{
      revision:String(revision),portfolio:personal?createOkrPatch(emptyPortfolio,emptyPortfolio):okr,
    }});
    if(table==='rassan_save_okr'){
      if(!admin)return reject(403,'42501');
      if(body.p_revision!==String(revision))return reject(409,'40001');
      for(const [key,rows] of Object.entries(body.p_patch)){
        if(!(key in okr)||!Array.isArray(rows))return reject(400,'22023');
        const field=key==='pillars'?'name':'id';
        const merged=new Map(okr[key].map(row=>[row[field],row]));
        for(const row of rows)merged.set(row[field],row);
        okr[key]=[...merged.values()];
      }
      return route.fulfill({json:{revision:String(++revision),portfolio:okr}});
    }
    if(table==='rassan_kpi_series')return route.fulfill({json:[]});
    if(table==='rassan_account_directory'){
      if(!admin)return reject(403,'42501');
      return route.fulfill({json:Object.entries(accounts).map(([role,account])=>({
        user_id:account.id,username:account.username,role,active:true,person_id:role==='EMPLOYEE'?scopedPerson.personId:null,
      }))});
    }
    if(table==='rassan-mail-settings'){
      if(!admin)return reject(403,'42501');
      return route.fulfill({json:{settings:null,passwordConfigured:false,revision:null,verifiedAt:null,enabled:false}});
    }
    const key=tables[table];
    if(!key)return reject(400,'unknown_fixture_endpoint');
    if(personal&&table==='power_bi_reports')return reject(403,'42501');
    if(method==='GET'){
      let rows=key==='organization'?[data.organization]:data[key]??[];
      if(personal){
        if(key==='nodes')rows=rows.filter(row=>row.kind==='GROUP'||scopedPerson.processIds.includes(row.id));
        if(['profiles','links','documents','references','trainingVideos','raci','authority','apqc'].includes(key)){
          rows=rows.filter(row=>scopedPerson.processIds.includes(row.process_id));
        }
        if(key==='relations')rows=rows.filter(row=>scopedPerson.processIds.includes(row.source_process_id)&&scopedPerson.processIds.includes(row.target_process_id));
        if(key==='kpis')rows=rows.filter(row=>scopedPerson.kpiIds.includes(row.id));
        if(['links','kpiOrgLinks','requirements','cards'].includes(key))rows=rows.filter(row=>scopedPerson.kpiIds.includes(row.kpi_id));
      }
      const id=url.searchParams.get('id');
      if(id?.startsWith('eq.'))rows=rows.filter(row=>row.id===id.slice(3));
      if(id?.startsWith('in.('))rows=rows.filter(row=>id.slice(4,-1).split(',').includes(row.id));
      const kind=url.searchParams.get('kind');
      if(kind)rows=rows.filter(row=>'eq.'+row.kind===kind);
      return route.fulfill({json:request.headers().accept?.includes('vnd.pgrst.object')?rows[0]??null:rows});
    }
    if(!admin)return reject(403,'42501');
    const scope=url.searchParams.get('organization_id')??body.organization_id??(key==='organization'?url.searchParams.get('id'):null);
    expect([data.organization.id,'eq.'+data.organization.id]).toContain(scope);
    if(key==='profiles'&&method==='POST'){
      const existing=data.profiles.find(row=>row.process_id===body.process_id);
      const row=existing?Object.assign(existing,body):{id:randomUUID(),...body};
      if(!existing)data.profiles.push(row);
      return route.fulfill({json:row});
    }
    if(method==='POST'){
      const row={id:randomUUID(),...body};
      (data[key]??=[]).push(row);
      return route.fulfill({status:201,json:request.headers().accept?.includes('vnd.pgrst.object')?row:[row]});
    }
    if(method==='PATCH'&&key==='organization'){
      Object.assign(data.organization,body);
      return route.fulfill({json:data.organization});
    }
    if(method==='PATCH'||method==='DELETE'){
      const filters=[...url.searchParams].filter(([column])=>column!=='select'&&column!=='organization_id');
      if(!filters.length)return reject(400,'missing_fixture_filters');
      const matching=(data[key]??[]).filter(row=>filters.every(([column,filter])=>
        filter==='is.null'?row[column]===null:filter==='eq.'+String(row[column])));
      if(method==='DELETE')data[key]=(data[key]??[]).filter(row=>!matching.includes(row));
      else matching.forEach(row=>Object.assign(row,body));
      return route.fulfill({json:request.headers().accept?.includes('vnd.pgrst.object')?matching[0]??null:matching});
    }
    return reject(400,'unexpected_fixture_mutation');
  });
  if(signedIn)await loginAs(page,role);
  return data;
}
