import {test, expect} from '@playwright/test';

test.skip(!process.env.PAGES_BASE_PATH, 'Protected Rassan Pages build only');

async function mockSession(page, role='ADMIN', portfolio={cycles:[],objectives:[],keyResults:[],checkins:[],pillars:[]}, modern=false){
  if(modern)await page.route(url=>url.origin==='http://127.0.0.1:4175'&&url.pathname.endsWith('/'),async route=>{
    const response=await route.fetch();
    const html=await response.text();
    await route.fulfill({response,body:html.replace('"rassanKpiV110":false','"rassanKpiV110":true')});
  });
  const authId='20000000-0000-4000-8000-000000000001';
  const sessionId='30000000-0000-4000-8000-000000000001';
  const user={id:authId,email:'fixture@example.invalid',app_metadata:{},user_metadata:{}};
  const encode=(value)=>Buffer.from(JSON.stringify(value)).toString('base64url');
  const expires=Math.floor(Date.now()/1000)+3600;
  const token=encode({alg:'HS256',typ:'JWT'})+'.'+encode({sub:authId,session_id:sessionId,exp:expires})+'.test-signature';
  let authorized=Boolean(role);
  const dataRequests=[];
  let revision='fixture-revision';
  let viewerActive=true;
  const enrolled=[];
  const measurements=[];
  const processId='70000000-0000-4000-8000-000000000001';
  const raci=[{id:'fixture-raci',process_id:processId,activity_label:'فعالیت آزمایشی',role_label_or_position_id:'سمت قدیمی آزمایشی',raci_type:'C',note:'یادداشت آزمایشی'}];
  let positionScope={permissions:[],processes:[]};
  const fixtureKpi={id:'80000000-0000-4000-8000-000000000001',name:'شاخص آزمایشی',code:'SYN-K1',readiness_status:'DEFINED',updated_at:'2026-01-01T00:00:00Z'};
  const unitId='50000000-0000-4000-8000-000000000001';
  const scopedSubject=unitId+'::'+fixtureKpi.id;
  const scopedSeries=[]; let scopedWidgets=[],scopedRevision=0;
  if(modern) Object.assign(fixtureKpi,{frequency:'ماهانه',unit:'درصد',preferred_direction:'HIGHER'});
  await page.route('**/auth/v1/**',async route=>{
    const path=new URL(route.request().url()).pathname;
    if(path.endsWith('/token')){
      if(route.request().postDataJSON().password!=='synthetic-password'){
        await route.fulfill({status:400,json:{error_code:'invalid_credentials'}});
        return;
      }
      await route.fulfill({json:{access_token:token,refresh_token:'test-refresh-token',expires_at:expires,expires_in:3600,token_type:'bearer',user}});
    }else if(path.endsWith('/user')){
      if(route.request().method()==='PUT'){
        expect(route.request().postDataJSON()).toMatchObject({
          current_password:'synthetic-password',password:'synthetic-new-pass-42',
        });
      }
      await route.fulfill({json:user});
    }else if(path.endsWith('/logout')){
      await route.fulfill({status:204});
    }else{
      await route.abort();
    }
  });
  await page.route('**/functions/v1/rassan-sign-in',async route=>{
    expect(route.request().postDataJSON()).toEqual({username:'Viewer',password:'synthetic-password'});
    await route.fulfill({json:{access_token:token,refresh_token:'test-refresh-token'}});
  });
  await page.route('**/functions/v1/rassan-mail-settings',async route=>{
    expect(role).toBe('ADMIN');
    expect(route.request().postDataJSON().action).toBe('read');
    await route.fulfill({json:{settings:null,passwordConfigured:false,revision:null,verifiedAt:null,enabled:false}});
  });
  await page.route('**/rest/v1/**',async route=>{
    const path=new URL(route.request().url()).pathname;
    expect(route.request().headers().authorization).toBe('Bearer '+token);
    if(path.endsWith('/portal_memberships')){
      await route.fulfill({json:authorized?{role,person_id:role==='EMPLOYEE'?'40000000-0000-4000-8000-000000000001':null}:null});
      return;
    }

    dataRequests.push(path);
    if(modern && path.endsWith('/rassan_kpi_workspace_v110')){
      await route.fulfill({json:{subjects:[{kpi_id:fixtureKpi.id,subject_id:scopedSubject,level:'DEPARTMENT',
        subject_org_id:unitId,person_id:null,active:true,may_record_actual:role==='ADMIN'}],
        periods:scopedSeries,widgets:scopedWidgets,layout_revision:scopedRevision}});
      return;
    }
    if(modern && path.endsWith('/rassan_kpi_record_v110')){
      expect(role).toBe('ADMIN');
      const p=route.request().postDataJSON();
      expect(p).toMatchObject({p_kpi:fixtureKpi.id,p_subject:scopedSubject,p_expected:0});
      scopedSeries.push({kpi_id:fixtureKpi.id,subject_id:scopedSubject,kind:p.p_kind,start:'2026-03-21',
        end:'2026-04-20',revision:1,revisions:[{revision:1,value:p.p_value,saved_at:'2026-04-11T00:00:00Z',
          note:p.p_note??null,direction:p.p_kind==='TARGET'?'HIGHER':null}]});
      await route.fulfill({json:1});
      return;
    }
    if(modern && path.endsWith('/rassan_kpi_layout_v110')){
      const p=route.request().postDataJSON();
      expect(p.p_expected).toBe(scopedRevision);
      scopedWidgets=p.p_widgets;
      await route.fulfill({json:++scopedRevision});
      return;
    }
    if(modern && path.endsWith('/org_units')){
      await route.fulfill({json:[{id:unitId,name:'دپارتمان آزمایشی',code:'SYN-U',sort_order:1}]});
      return;
    }
    if(modern && path.endsWith('/kpi_org_links')){
      await route.fulfill({json:[{kpi_id:fixtureKpi.id,org_unit_id:unitId,position_id:null}]});
      return;
    }

    if(path.endsWith('/rassan_account_directory')){
      expect(role).toBe('ADMIN');
      await route.fulfill({json:[
        {user_id:authId,username:'Admin',role:'ADMIN',person_id:null,active:true},
        {user_id:'20000000-0000-4000-8000-000000000002',username:'Viewer',role:'VIEWER',person_id:null,active:viewerActive},
        ...enrolled,
      ]});
      return;
    }
    if(path.endsWith('/rassan_enroll_verified_identity')){
      expect(role).toBe('ADMIN');
      const params=route.request().postDataJSON();
      expect(params).toMatchObject({p_user:'20000000-0000-4000-8000-000000000003',
        p_role:'EMPLOYEE',p_username:'fixture.employee',p_person:'40000000-0000-4000-8000-000000000001'});
      enrolled.push({user_id:params.p_user,role:params.p_role,username:params.p_username,person_id:params.p_person,active:false});
      await route.fulfill({json:null});
      return;
    }
    if(path.endsWith('/rassan_change_account_access')){
      expect(role).toBe('ADMIN');
      const payload=route.request().postDataJSON();
      expect(payload.p_user).toBe('20000000-0000-4000-8000-000000000002');
      expect(payload.p_action).toBe('deactivate');
      viewerActive=false;
      await route.fulfill({json:null});
      return;
    }
    if(path.endsWith('/rassan_access_context')){
      await route.fulfill({json:{fullOkr:role!=='EMPLOYEE',powerBi:role!=='EMPLOYEE',orgCurrentObjectives:role!=='EMPLOYEE',departmentIds:['50000000-0000-4000-8000-000000000001']}});
      return;
    }
    if(path.endsWith('/process_nodes')){
      await route.fulfill({json:[{id:processId,name:'فرآیند آزمایشی',code:'SYN-P',kind:'PROCESS',parent_id:null}]});
      return;
    }
    if(path.endsWith('/process_apqc_classifications')){
      await route.fulfill({json:[{process_id:processId,apqc_code:'3.1.1'}]});
      return;
    }
    if(path.endsWith('/raci_rows')){
      if(route.request().method()==='POST'){
        expect(role).toBe('ADMIN');
        const input=route.request().postDataJSON();
        expect(input.process_id).toBe(processId);
        raci.push({id:'fixture-added-raci',...input});
      }
      await route.fulfill({json:route.request().method()==='POST'?[{id:'fixture-added-raci'}]:raci});
      return;
    }
    if(path.endsWith('/positions')&&role==='ADMIN'){
      await route.fulfill({json:[{id:'60000000-0000-4000-8000-000000000001',title:'سمت آزمایشی',org_unit_id:'50000000-0000-4000-8000-000000000001'}]});
      return;
    }
    if(path.endsWith('/rassan_position_scope')||path.endsWith('/rassan_save_position_scope')){
      expect(role).toBe('ADMIN');
      const input=route.request().postDataJSON();
      expect(input.p_position).toBe('60000000-0000-4000-8000-000000000001');
      if(path.endsWith('/rassan_save_position_scope')){
        expect(input.p_expected).toEqual(positionScope);
        positionScope={permissions:input.p_permissions,processes:input.p_processes};
      }
      await route.fulfill({json:positionScope});
      return;
    }
    if(path.endsWith('/persons')){
      await route.fulfill({json:[{id:'40000000-0000-4000-8000-000000000001',display_name:'کارمند آزمایشی',email:null,phone:null}]});
      return;
    }
    if(path.endsWith('/kpis')){
      if(route.request().method()==='PATCH'){
        expect(role).toBe('ADMIN');
        expect(new URL(route.request().url()).searchParams.get('updated_at')).toBe('eq.'+fixtureKpi.updated_at);
        Object.assign(fixtureKpi,route.request().postDataJSON());
      }
      await route.fulfill({json:[fixtureKpi]});
      return;
    }
    if(path.endsWith('/rassan_kpi_series')){
      await route.fulfill({json:measurements});
      return;
    }
    if(path.endsWith('/rassan_register_kpi_value')){
      expect(role).toBe('ADMIN');
      const payload=route.request().postDataJSON();
      expect(payload.p_request).toMatch(/^[a-f0-9-]{36}$/);
      expect(payload.p_value).toBe(12.5);
      measurements.push({measurement_id:'measurement-fixture',kpi_id:payload.p_kpi,period_start:payload.p_date,
        period_end:payload.p_date,actual_value:payload.p_value,note:payload.p_note,created_at:new Date().toISOString()});
      await route.fulfill({json:null});
      return;
    }
    if(path.endsWith('/power_bi_reports')){
      expect(role).not.toBe('EMPLOYEE');
      await route.fulfill({json:[{id:'report-fixture',name:'گزارش آزمایشی',embed:'https://app.powerbi.com/reportEmbed?reportId=fixture',guide:''}]});
      return;
    }
    if(path.endsWith('/rassan_okr_portfolio')){
      await route.fulfill({json:{revision,portfolio}});
      return;
    }
    if(path.endsWith('/rassan_save_okr')){
      expect(role).toBe('ADMIN');
      const payload=route.request().postDataJSON();
      expect(payload.p_revision).toBe(revision);
      expect(payload.p_patch).toMatchObject({pillars:[{name:'محور آزمایشی',active:true}],checkins:[]});
      portfolio.pillars.push(...payload.p_patch.pillars);
      revision='fixture-next';
      await route.fulfill({json:{revision,portfolio}});
      return;
    }
    if(path.endsWith('/organizations')){
      await route.fulfill({json:[{id:'10000000-0000-4000-8000-000000000000',display_name:'پرتال آزمایشی',name:'سازمان آزمایشی',primary_color:'#176b58',logo_data_url:null}]});
      return;
    }
    await route.fulfill({json:[]});
  });
  return {dataRequests,revoke(){authorized=false;}};
}

async function submit(page, password='synthetic-password', identifier='fixture@example.invalid'){
  await page.getByLabel('نام کاربری یا ایمیل',{exact:true}).fill(identifier);
  await page.getByLabel('رمز عبور',{exact:true}).fill(password);
  await page.getByRole('button',{name:'ورود',exact:true}).click();
}

test('existing email login supports Admin access and clears protected content at sign-out',async ({page})=>{
  await mockSession(page);
  await page.goto('./#/login');
  await submit(page,'incorrect');
  await expect(page.getByRole('alert')).toContainText('ورود انجام نشد');
  await submit(page);
  await expect(page.getByRole('heading',{name:'پنل مدیریت',exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading',{name:'پنل مدیریت',exact:true})).toBeVisible();
  await page.locator('.profile-menu summary').click();
  await page.getByRole('button',{name:'خروج از حساب',exact:true}).click();
  await expect(page.getByRole('heading',{name:'ورود به نما',exact:true})).toBeVisible();
  await expect(page.locator('.app')).toHaveCount(0);
});

test('Admin session with a revoked membership is gated before any organizational fetch',async ({page})=>{
  const mock=await mockSession(page);
  await page.goto('./#/login');
  await submit(page);
  await expect(page.getByRole('heading',{name:'پنل مدیریت',exact:true})).toBeVisible();
  const loaded=mock.dataRequests.length;
  mock.revoke();
  await page.reload();
  await expect(page.getByRole('heading',{name:'ورود به نما',exact:true})).toBeVisible();
  await expect(page.getByRole('status')).toContainText('دسترسی فعال');
  expect(mock.dataRequests).toHaveLength(loaded);
});

test('Viewer can sign in with a username and see the chart but cannot open settings',async ({page})=>{
  await mockSession(page,'VIEWER');
  await page.goto('./#/login');
  await submit(page,'synthetic-password','Viewer');
  await expect(page.locator('.app')).toBeVisible();
  await page.goto('./#/settings');
  await expect(page.getByRole('heading',{name:'دسترسی محدود',exact:true})).toBeVisible();
});

test('recovery links are gated until the account recovery service is configured',async ({page})=>{
  await mockSession(page);
  await page.goto('./#/login?mode=password');
  await expect(page.getByRole('heading',{name:'ورود به نما',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'ثبت رمز جدید',exact:true})).toHaveCount(0);
});

test('personal employee gets My Objectives without access to the full OKR workspace',async ({page})=>{
  await mockSession(page,'EMPLOYEE',{
    cycles:[{id:'cycle-fixture',title:'دوره آزمایشی',status:'ACTIVE',start_date:'2025-01-01',end_date:'2035-01-01'}],
    objectives:[
      {id:'objective-fixture',code:'SYN1',title:'هدف آزمایشی دپارتمان',description:'',cycle_id:'cycle-fixture',
        parent_id:null,level:'DEPARTMENT',owner_unit_id:'50000000-0000-4000-8000-000000000001',pillar:'',confidence:'ON_TRACK'},
      {id:'not-personal',code:'SYN2',title:'هدف آزمایشی دپارتمان دیگر',description:'',cycle_id:'cycle-fixture',
        parent_id:null,level:'DEPARTMENT',owner_unit_id:'50000000-0000-4000-8000-000000000002',pillar:'',confidence:'ON_TRACK'},
    ],
    keyResults:[],checkins:[],pillars:[],
  });
  await page.goto('./#/login');
  await submit(page);
  await expect(page.locator('.app')).toBeVisible();
  await page.goto('./#/dashboard');
  await expect(page.getByRole('heading',{name:'اهداف من',exact:true})).toBeVisible();
  await expect(page.getByText('هدف آزمایشی دپارتمان',{exact:true})).toBeVisible();
  await expect(page.getByText('هدف آزمایشی دپارتمان دیگر',{exact:true})).toHaveCount(0);
  const search=page.getByRole('searchbox',{name:'جست‌وجو در نما'});
  const results=page.getByLabel('نتایج جست‌وجو');
  await search.fill('Power BI');
  await expect(results.getByText('نتیجه‌ای پیدا نشد.')).toBeVisible();
  await search.fill('هدف آزمایشی دپارتمان');
  await expect(results.getByText('نتیجه‌ای پیدا نشد.')).toBeVisible();
  await expect(page.getByRole('region',{name:'آشنایی با بخش‌های نما'}).getByRole('button',{name:'OKR',exact:true})).toHaveCount(0);
  await page.goto('./#/okr');
  await expect(page.getByRole('heading',{name:'دسترسی محدود',exact:true})).toBeVisible();
});

test('Viewer quick links use trusted account storage and only currently authorized destinations',async ({page})=>{
  const organization='10000000-0000-4000-8000-000000000000';
  const owner='20000000-0000-4000-8000-000000000001';
  const other='20000000-0000-4000-8000-000000000002';
  const portfolio={cycles:[],objectives:[{id:'objective-fixture',title:'هدف قابل مشاهده'}],keyResults:[],checkins:[],pillars:[]};
  await mockSession(page,'VIEWER',portfolio);
  await page.goto('./#/login');
  await page.evaluate(({organization,owner,other})=>{
    const key=id=>'rassan-quick-links-v2:'+JSON.stringify([organization,id]);
    localStorage.setItem(key(owner),JSON.stringify([
      {kind:'process',id:'previous-access',title:'عنوان محرمانه قبلی'},
      {kind:'url',id:'javascript:void(0)',title:'نشانی نامعتبر'},
    ]));
    localStorage.setItem(key(other),JSON.stringify([{kind:'url',id:'https://second.example.invalid/',title:'لینک حساب دیگر'}]));
    localStorage.setItem('nama-quick-links-v1:'+JSON.stringify([organization,'fixture@example.invalid']),
      JSON.stringify([{kind:'url',id:'https://legacy.example.invalid/',title:'لینک قدیمی'}]));
  },{organization,owner,other});
  await submit(page,'synthetic-password','Viewer');
  await expect(page.locator('.app')).toBeVisible();
  await page.goto('./#/dashboard');
  const links=page.getByRole('region',{name:'لینک‌های سریع'});
  await page.getByRole('searchbox',{name:'جست‌وجو در نما'}).fill('هدف قابل مشاهده');
  await expect(page.getByLabel('نتایج جست‌وجو').getByRole('link',{name:/هدف قابل مشاهده/})).toHaveAttribute('href',/#\/okr\/objective-fixture$/);
  await page.getByRole('searchbox',{name:'جست‌وجو در نما'}).press('Escape');
  await expect(links.getByText('هنوز لینک سریعی اضافه نکرده‌اید.')).toBeVisible();
  await expect(links.getByText(/عنوان محرمانه قبلی|نشانی نامعتبر|لینک حساب دیگر|لینک قدیمی/)).toHaveCount(0);
  await links.getByRole('button',{name:'افزودن لینک'}).click();
  await links.getByLabel('نوع لینک').selectOption('objective');
  await links.getByLabel('مقصد',{exact:true}).fill('هدف');
  await links.getByRole('button',{name:'هدف قابل مشاهده'}).click();
  await links.getByRole('button',{name:'ذخیره لینک'}).click();
  const objective=links.getByRole('link',{name:/هدف قابل مشاهده/});
  await expect(objective).toHaveAttribute('href',/#\/okr\/objective-fixture$/);
  await page.reload();
  await expect(objective).toBeVisible();
  await expect(links.getByText('عنوان محرمانه قبلی')).toHaveCount(0);
});


test('Admin persists an OKR change through the revision-checked API and sees it after reload',async ({page})=>{
  await mockSession(page);
  await page.goto('./#/login');
  await submit(page);
  await expect(page.getByRole('heading',{name:'پنل مدیریت',exact:true})).toBeVisible();
  await page.goto('./#/okr');
  await page.getByText('مدیریت محورهای استراتژیک',{exact:true}).click();
  await page.getByLabel('نام محور جدید',{exact:true}).fill('محور آزمایشی');
  await page.getByRole('button',{name:'افزودن محور',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('محور استراتژیک اضافه شد');
  expect(await page.evaluate(()=>Object.keys(localStorage).some(key=>key.startsWith('nama-okr-workspace-v1:')))).toBe(false);
  await page.reload();
  await page.getByText('مدیریت محورهای استراتژیک',{exact:true}).click();
  await expect(page.getByRole('checkbox',{name:'فعال بودن محور محور آزمایشی'})).toBeChecked();
});


test('Admin can deactivate Viewer from Settings with explicit confirmation',async ({page})=>{
  await mockSession(page);
  await page.goto('./#/login');
  await submit(page);
  await expect(page.getByRole('heading',{name:'پنل مدیریت',exact:true})).toBeVisible();
  await page.goto('./#/settings');
  await page.getByRole('button',{name:'حساب‌های سازمانی',exact:true}).click();
  await expect(page.getByRole('heading',{name:'دسترسی حساب‌ها',exact:true})).toBeVisible();
  const admin=page.getByRole('row',{name:/Admin/});
  await expect(admin.getByRole('button',{name:'غیرفعال‌سازی',exact:true})).toHaveCount(0);
  const viewer=page.getByRole('row',{name:/Viewer/});
  await viewer.getByRole('button',{name:'غیرفعال‌سازی',exact:true}).click();
  await page.getByRole('dialog',{name:'تأیید تغییر دسترسی'}).getByRole('button',{name:'تأیید',exact:true}).click();
  await expect(viewer.getByRole('button',{name:'فعال‌سازی',exact:true})).toBeVisible();
});


test('Power BI comes from protected records and an employee without a grant never requests them',async ({browser,page})=>{
  await page.addInitScript(()=>localStorage.setItem(
    'nama-kpi-monitoring-v1:8847c22d-0282-5b07-80b1-d34bc41a4efa',
    JSON.stringify({cards:[],measurements:[],reports:[{id:'old',name:'گزارش محلی قدیمی',embed:'https://app.powerbi.com/view?r=old',guide:''}]}),
  ));
  await mockSession(page,'VIEWER');
  await page.goto('./#/login');
  await submit(page);
  await expect(page.locator('.app')).toBeVisible();
  await page.goto('./#/kpis?tab=power-bi');
  await expect(page.getByRole('button',{name:/گزارش آزمایشی/})).toBeVisible();
  await expect(page.getByText('گزارش محلی قدیمی',{exact:true})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'افزودن داشبورد',exact:true})).toHaveCount(0);

  const employee=await browser.newPage({baseURL:'http://127.0.0.1:4175'+process.env.PAGES_BASE_PATH});
  const mock=await mockSession(employee,'EMPLOYEE');
  await employee.goto('./#/login');
  await submit(employee);
  await expect(employee.locator('.app')).toBeVisible();
  await employee.goto('./#/kpis/power-bi/report-fixture');
  await expect(employee.getByRole('heading',{name:'دسترسی محدود',exact:true})).toBeVisible();
  expect(mock.dataRequests.some(path=>path.endsWith('/power_bi_reports'))).toBe(false);
  await employee.close();
});


test('KPI registration uses the protected API and the saved history reloads without a browser-local copy',async ({page})=>{
  await mockSession(page);
  await page.goto('./#/login');
  await submit(page);
  await expect(page.getByRole('heading',{name:'پنل مدیریت',exact:true})).toBeVisible();
  await page.goto('./#/kpis?tab=profiles');
  await page.getByRole('button',{name:'ثبت مقادیر',exact:true}).click();
  await page.locator('.kpi-form select').first().selectOption({label:'شاخص آزمایشی (SYN-K1)'});
  await page.locator('summary').filter({hasText:'تاریخ اندازه‌گیری'}).click();
  await page.locator('.jalali-calendar button[aria-pressed]:not([disabled])').first().click();
  await page.getByRole('spinbutton',{name:/مقدار واقعی/}).fill('12.5');
  await page.getByLabel('توضیح اختیاری',{exact:true}).fill('اندازه‌گیری آزمایشی');
  await page.getByRole('button',{name:'ثبت مقدار',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('مقدار شاخص ذخیره شد.');
  expect(await page.evaluate(()=>Object.keys(localStorage).some(key=>key.startsWith('nama-kpi-monitoring-v1:')))).toBe(false);
  await page.reload();
  await page.getByRole('button',{name:'ثبت مقادیر',exact:true}).click();
  await page.locator('.kpi-form select').first().selectOption({label:'شاخص آزمایشی (SYN-K1)'});
  await page.locator('.kpi-chart-values summary').click();
  await expect(page.getByText(/اندازه‌گیری آزمایشی/)).toBeVisible();
});


test('Admin manually edits a KPI profile while preserving its identity',async ({page})=>{
  await mockSession(page);
  await page.goto('./#/login');
  await submit(page);
  await expect(page.getByRole('heading',{name:'پنل مدیریت',exact:true})).toBeVisible();
  await page.goto('./#/kpis/80000000-0000-4000-8000-000000000001');
  await page.getByRole('button',{name:'ویرایش شناسنامهٔ شاخص',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'ویرایش شناسنامهٔ شاخص'});
  await dialog.getByLabel('نام شاخص',{exact:true}).fill('شاخص آزمایشی به‌روزشده');
  await dialog.getByRole('button',{name:'ذخیره',exact:true}).click();
  await expect(page.getByRole('heading',{name:'شاخص آزمایشی به‌روزشده',exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading',{name:'شاخص آزمایشی به‌روزشده',exact:true})).toBeVisible();
});


test('Namayar answers employee identity locally without sending the question to Groq',async ({page})=>{
  await mockSession(page,'EMPLOYEE');
  const providerPosts=[];
  page.on('request',request=>{
    if(request.method()==='POST'&&request.url().includes('/functions/v1/namayar-groq-test'))providerPosts.push(request.url());
  });
  await page.goto('./#/login');
  await submit(page);
  await expect(page.locator('.app')).toBeVisible();
  await page.getByRole('button',{name:'باز کردن نمایار',exact:true}).click();
  await page.getByRole('textbox',{name:'سؤال از نمایار',exact:true}).fill('من کی هستم؟');
  await page.getByRole('button',{name:'ارسال سؤال',exact:true}).click();
  await expect(page.getByRole('log',{name:'پیام‌های نمایار'})).toContainText('شما کارمند آزمایشی هستید.');
  expect(providerPosts).toEqual([]);
});


test('Viewer uses the shared account menu and signs out after changing their own password',async ({page})=>{
  await mockSession(page,'VIEWER');
  await page.goto('./#/login');
  await submit(page);
  await expect(page.locator('.app')).toBeVisible();
  await expect(page.locator('#main-sidebar').getByRole('link',{name:'مستندات',exact:true})).toHaveCount(0);
  await page.locator('.profile-menu summary').click();
  await expect(page.locator('.profile-menu').getByRole('link',{name:'مستندات',exact:true})).toBeVisible();
  await page.locator('.profile-menu').getByRole('link',{name:'تغییر رمز عبور',exact:true}).click();
  await page.getByLabel('رمز فعلی',{exact:true}).fill('synthetic-password');
  await page.getByLabel('رمز جدید',{exact:true}).fill('synthetic-new-pass-42');
  await page.getByLabel('تکرار رمز جدید',{exact:true}).fill('synthetic-new-pass-42');
  await page.getByRole('button',{name:'ذخیرهٔ رمز جدید',exact:true}).click();
  await expect(page.getByRole('heading',{name:'ورود به نما',exact:true})).toBeVisible();
});

test('mobile account drawer has the same Documents, password and sign-out actions',async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await mockSession(page,'VIEWER');
  await page.goto('./#/login');
  await submit(page);
  await expect(page.locator('.app')).toBeVisible();
  await page.getByRole('button',{name:'حساب و بخش‌های بیشتر',exact:true}).click();
  const drawer=page.getByRole('dialog',{name:'حساب و بخش‌های بیشتر',exact:true});
  await expect(drawer.getByRole('link',{name:'مستندات',exact:true})).toBeVisible();
  await expect(drawer.getByRole('link',{name:'تغییر رمز عبور',exact:true})).toBeVisible();
  await expect(drawer.getByRole('button',{name:'خروج از حساب',exact:true})).toBeVisible();
});


test('SMTP settings are an Admin subsection and start disabled',async ({page})=>{
  await mockSession(page);
  await page.goto('./#/login');
  await submit(page);
  await expect(page.getByRole('heading',{name:'پنل مدیریت',exact:true})).toBeVisible();
  await page.goto('./#/settings');
  await page.getByRole('button',{name:'تنظیمات ایمیل و SMTP',exact:true}).click();
  await page.locator('#mail-settings-guide').click();
  await expect(page.getByText('SMTP غیرفعال است.',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'فعال‌سازی SMTP',exact:true})).toHaveCount(0);
  await expect(page.getByLabel('رمز SMTP',{exact:true})).toHaveValue('');
});

test('approved adaptive frame fills desktop and mobile without covering the bottom navigation',async ({page})=>{
  await mockSession(page,'VIEWER');
  await page.setViewportSize({width:1440,height:900});
  await page.goto('./#/login');
  await submit(page);
  await expect(page.locator('.app')).toBeVisible();
  await page.goto('./#/dashboard');
  await expect(page.locator('.dashboard-page')).toBeVisible();
  await expect.poll(()=>page.locator('.dashboard-slide-art').evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);

  for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
    await page.setViewportSize(viewport);
    const dimensions=await page.evaluate(()=>{
      const workspace=document.querySelector('.workspace-content').getBoundingClientRect();
      const launcher=document.querySelector('.namayar-launcher').getBoundingClientRect();
      const bottomBar=document.querySelector('.mobile-bottom-nav').getBoundingClientRect();
      return {bodyWidth:document.body.scrollWidth,visibleWidth:innerWidth,workspaceHeight:workspace.height,
        launcherBottom:launcher.bottom,navigationTop:bottomBar.top};
    });
    expect(dimensions.bodyWidth).toBeLessThanOrEqual(dimensions.visibleWidth+1);
    expect(dimensions.workspaceHeight).toBeGreaterThan(viewport.height/2);
    if(viewport.width<761)expect(dimensions.launcherBottom).toBeLessThanOrEqual(dimensions.navigationTop+1);
    if(process.env.RASSAN_VISUAL_DIR){
      await page.screenshot({path:process.env.RASSAN_VISUAL_DIR+'/rassan-dashboard-'+viewport.width+'.png',animations:'disabled'});
    }
  }
});


test('Admin saves and reloads an additional permission for a specific position',async ({page})=>{
  await mockSession(page);
  await page.goto('./#/login');
  await submit(page);
  await expect(page.locator('.app')).toBeVisible();
  await page.goto('./#/settings');
  await page.getByRole('button',{name:'دسترسی سمت‌ها',exact:true}).click();
  await page.locator('#position-access-guide').click();
  const position=page.getByRole('combobox',{name:'سمت برای تنظیم دسترسی'});
  await position.selectOption('60000000-0000-4000-8000-000000000001');
  const grant=page.getByRole('checkbox',{name:'مشاهدهٔ داشبوردهای Power BI'});
  await grant.check();
  await page.getByRole('button',{name:'ذخیرهٔ دسترسی سمت'}).click();
  await expect(page.getByText('دسترسی‌ها ذخیره شدند.',{exact:true})).toBeVisible();
  await page.reload();
  await page.getByRole('button',{name:'دسترسی سمت‌ها',exact:true}).click();
  await page.locator('#position-access-guide').click();
  await position.selectOption('60000000-0000-4000-8000-000000000001');
  await expect(grant).toBeChecked();
});


test('Viewer reads verified APQC and RACI records without seeing editing actions',async ({page})=>{
  await mockSession(page,'VIEWER');
  await page.goto('./#/login');
  await submit(page);
  await expect(page.locator('.app')).toBeVisible();
  await page.goto('./#/processes/70000000-0000-4000-8000-000000000001');
  await page.locator('summary').filter({hasText:'طبقه‌بندی APQC'}).click();
  await expect(page.locator('details[data-section=apqc]').getByText('3.1.1',{exact:true})).toBeVisible();
  await page.locator('summary').filter({hasText:'ماتریس مسئولیت‌ها (RACI)'}).click();
  await expect(page.getByText('فعالیت آزمایشی',{exact:true})).toBeVisible();
  await expect(page.getByText(/سمت قدیمی آزمایشی/)).toBeVisible();
  await expect(page.getByRole('button',{name:'افزودن ردیف',exact:true})).toHaveCount(0);
});

test('Admin adds a relational RACI row without replacing legacy records',async ({page})=>{
  await mockSession(page);
  await page.goto('./#/login');
  await submit(page);
  await expect(page.locator('.app')).toBeVisible();
  await page.goto('./#/processes/70000000-0000-4000-8000-000000000001');
  const raciSection=page.locator('details[data-section=raci]');
  await raciSection.locator('summary').click();
  await raciSection.getByRole('button',{name:'افزودن ردیف',exact:true}).click();
  await raciSection.getByLabel('فعالیت',{exact:true}).fill('فعالیت دوم آزمایشی');
  await raciSection.getByRole('button',{name:'ذخیرهٔ ردیف',exact:true}).click();
  await expect(raciSection.getByText('فعالیت دوم آزمایشی',{exact:true})).toBeVisible();
  await expect(raciSection.getByText('فعالیت آزمایشی',{exact:true})).toBeVisible();
});

test('Admin uses the protected process map to add, edit and remove one relation',async ({page})=>{
  await mockSession(page);
  const source='70000000-0000-4000-8000-000000000001';
  const target='70000000-0000-4000-8000-000000000002';
  const legacy='70000000-0000-4000-8000-000000000003';
  const relationId='79000000-0000-4000-8000-000000000001';
  let scope;
  const processes=[
    {id:source,code:'SYN-1',name:'فرآیند اول آزمایشی',kind:'PROCESS'},
    {id:target,code:'SYN-2',name:'فرآیند دوم آزمایشی',kind:'PROCESS'},
    {id:legacy,code:'SYN-3',name:'فرآیند سوم آزمایشی',kind:'PROCESS'},
  ];
  const preserved={id:'legacy-fixture',source_process_id:source,target_process_id:legacy,relation_type:'RELATED',note:'رابطهٔ پیشین'};
  let relation;
  const writes=[];
  await page.route('**/rest/v1/process_nodes?**',async route=>{
    const params=new URL(route.request().url()).searchParams;
    if(params.get('select')==='id'){
      expect(params.get('kind')).toBe('eq.PROCESS');
      expect(params.get('id')).toBe(`in.(${source},${target})`);
      await route.fulfill({json:[{id:source},{id:target}]});
    }else await route.fulfill({json:processes});
  });
  await page.route('**/rest/v1/process_relations?**',async route=>{
    const request=route.request();
    const params=new URL(request.url()).searchParams;
    const method=request.method();
    if(method==='GET')return route.fulfill({json:relation?[preserved,relation]:[preserved]});
    expect(request.headers().authorization).toMatch(/^Bearer /);
    writes.push(method);
    if(method==='POST'){
      const payload=request.postDataJSON();
      expect(payload).toEqual({organization_id:scope,source_process_id:source,target_process_id:target,relation_type:'RELATED',note:'توضیح جدید'});
      relation={id:relationId,...payload};
      return route.fulfill({json:relation});
    }
    expect(params.get('organization_id')).toBe('eq.'+scope);
    expect(params.get('id')).toBe('eq.'+relationId);
    if(method==='PATCH'){
      relation={...relation,...request.postDataJSON()};
      return route.fulfill({json:relation});
    }
    expect(method).toBe('DELETE');
    relation=undefined;
    return route.fulfill({json:[{id:relationId}]});
  });
  await page.goto('./#/login');
  scope=await page.evaluate(()=>window.__PORTAL_CONFIG__.organizationId);
  await submit(page);
  await expect(page.locator('.app')).toBeVisible();
  await page.goto('./#/process-map');
  await page.getByRole('button',{name:'تعریف ارتباط',exact:true}).click();
  const editor=page.getByRole('dialog',{name:'تعریف ارتباط فرآیندها'});
  await editor.getByLabel('فرآیند مبدأ').selectOption(source);
  await editor.getByLabel('فرآیند مقصد').selectOption(target);
  await editor.getByLabel('توضیح ارتباط').fill('توضیح جدید');
  await editor.getByRole('button',{name:'ذخیره ارتباط'}).click();
  await expect(editor).toHaveCount(0);
  await page.reload();
  await page.locator(`[data-process-id="${source}"]`).click();
  const details=page.getByRole('dialog',{name:'جزئیات ارتباط‌های فرآیند'});
  await expect(details.getByText('توضیح جدید',{exact:true})).toBeVisible();
  await expect(details.getByText('رابطهٔ پیشین',{exact:true})).toBeVisible();
  await details.getByRole('button',{name:'ویرایش ارتباط با فرآیند دوم آزمایشی'}).click();
  await editor.getByLabel('توضیح ارتباط').fill('توضیح ویرایش‌شده');
  await editor.getByRole('button',{name:'ذخیره ارتباط'}).click();
  await expect(details.getByText('توضیح ویرایش‌شده',{exact:true})).toBeVisible();
  page.once('dialog',dialog=>dialog.accept());
  await details.getByRole('button',{name:'حذف ارتباط با فرآیند دوم آزمایشی'}).click();
  await expect(details.getByText('توضیح ویرایش‌شده',{exact:true})).toHaveCount(0);
  await expect(details.getByText('رابطهٔ پیشین',{exact:true})).toBeVisible();
  expect(writes).toEqual(['POST','PATCH','DELETE']);
});


test('Admin enrolls a confirmed employee ID without granting immediate access',async ({page})=>{
  await mockSession(page);
  await page.goto('./#/login');
  await submit(page);
  await expect(page.locator('.app')).toBeVisible();
  await page.goto('./#/settings');
  await page.getByRole('button',{name:'حساب‌های سازمانی',exact:true}).click();
  await page.locator('summary').filter({hasText:'ثبت حساب تأییدشده'}).click();
  await page.getByLabel('شناسهٔ کاربر تأییدشده',{exact:true}).fill('20000000-0000-4000-8000-000000000003');
  await page.getByLabel('نام کاربری',{exact:true}).fill('fixture.employee');
  await page.locator('select[name=person]').selectOption('40000000-0000-4000-8000-000000000001');
  await page.getByRole('button',{name:'ثبت حساب غیرفعال',exact:true}).click();
  await expect(page.getByRole('row',{name:/fixture.employee/})).toContainText('غیرفعال');
});

test('Admin Settings tour follows live account, position and SMTP controls',async ({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await mockSession(page);
  await page.goto('./#/login');
  await submit(page);
  await expect(page.locator('.app')).toBeVisible();
  await page.goto('./#/settings');
  const launch=page.getByRole('button',{name:'راهنمای این صفحه',exact:true});
  const tour=page.locator('.guided-tour');
  for(const [tab,title,selector] of [
    ['سازمان و هویت بصری','هویت سازمان','#organization-identity-panel'],
    ['حساب‌های سازمانی','دسترسی حساب‌ها','#account-access-title'],
    ['دسترسی سمت‌ها','دسترسی سمت‌ها','#position-access-guide'],
    ['تنظیمات ایمیل و SMTP','تنظیمات ایمیل و SMTP','#mail-settings-guide'],
  ]){
    await page.getByRole('button',{name:tab,exact:true}).click();
    await launch.click();
    await expect(tour.getByRole('heading',{name:'بخش‌های تنظیمات',exact:true})).toBeVisible();
    await tour.getByRole('button',{name:'بعدی',exact:true}).click();
    await expect(tour.getByRole('heading',{name:title,exact:true})).toBeVisible();
    await expect.poll(async()=>{
      const spotlight=await tour.locator('.tour-spotlight').boundingBox();
      const target=await page.locator(selector).boundingBox();
      return spotlight&&target?Math.abs(spotlight.y-target.y):Infinity;
    }).toBeLessThan(12);
    await page.keyboard.press('Escape');
    await expect(tour).toHaveCount(0);
    await expect(launch).toBeFocused();
    await expect(page.getByRole('button',{name:tab,exact:true})).toHaveAttribute('aria-pressed','true');
  }
});

test('mobile Viewer tour highlights the available account menu and excludes Admin instructions',async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await mockSession(page,'VIEWER');
  await page.goto('./#/login');
  await submit(page,'synthetic-password','Viewer');
  await expect(page.locator('.app')).toBeVisible();
  await page.goto('./#/settings');
  await expect(page.getByRole('heading',{name:'دسترسی محدود',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'حساب و بخش‌های بیشتر',exact:true}).click();
  await page.getByRole('button',{name:'راهنمای همین صفحه',exact:true}).click();
  const tour=page.locator('.guided-tour');
  await expect(tour.getByRole('heading',{name:'حساب کاربری',exact:true})).toBeVisible();
  await expect(tour.getByText(/مستندات/)).toBeVisible();
  await expect.poll(async()=> (await tour.locator('.tour-spotlight').boundingBox())?.height??0).toBeGreaterThan(20);
  if(process.env.RASSAN_VISUAL_DIR){
    await page.screenshot({path:process.env.RASSAN_VISUAL_DIR+'/rassan-tour-viewer-mobile.png',animations:'disabled'});
  }
  await tour.getByRole('button',{name:'بعدی',exact:true}).click();
  await expect(tour.getByRole('heading',{name:'بازگشت',exact:true})).toBeVisible();
  await tour.getByRole('button',{name:'بعدی',exact:true}).click();
  await expect(tour.getByRole('heading',{name:'ناوبری پایین',exact:true})).toBeVisible();
  await tour.getByRole('button',{name:'پایان راهنما',exact:true}).click();
  await expect(tour).toHaveCount(0);
});

test('Namasaz previews an Admin process before committing it through the database',async ({page})=>{
  await mockSession(page);
  const group='70000000-0000-4000-8000-000000000007',unit='50000000-0000-4000-8000-000000000001';
  const nodes=[{id:group,code:'SYN-G',name:'گروه آزمایشی',kind:'GROUP'}];
  const writes=[];
  await page.route('**/rest/v1/org_units?**',route=>route.fulfill({json:[{id:unit,name:'واحد آزمایشی',parent_id:null,sort_order:0}]}));
  await page.route('**/rest/v1/process_nodes?**',async route=>{
    if(route.request().method()==='GET')return route.fulfill({json:nodes});
    expect(route.request().method()).toBe('POST');
    expect(route.request().headers().authorization).toMatch(/^Bearer /);
    const node=route.request().postDataJSON();
    writes.push(node);nodes.push(node);
    return route.fulfill({json:[{id:node.id}]});
  });
  await page.goto('./#/login');
  await submit(page);
  await page.getByRole('link',{name:/نماساز/}).click();
  await page.locator('.namasaz').getByRole('button',{name:'فرآیندها',exact:true}).click();
  await page.getByRole('button',{name:'تعریف فرآیند جدید',exact:true}).click();
  const next=page.getByRole('button',{name:'ارسال پاسخ',exact:true});
  await page.getByLabel('نام فرآیند',{exact:true}).fill('فرآیند جدید آزمایشی');await next.click();
  await page.getByLabel('کد فرآیند',{exact:true}).fill('SYN-NEW');await next.click();
  await page.getByRole('combobox',{name:'گروه در معماری فرآیندها',exact:true}).selectOption(group);await next.click();
  await page.getByRole('combobox',{name:'دپارتمان مالک',exact:true}).selectOption(unit);await next.click();
  await page.getByLabel('شرح فرآیند',{exact:true}).fill('شرح آزمایشی');await next.click();
  await page.getByRole('button',{name:'پیش‌نمایش تغییرات',exact:true}).click();
  await expect(page.getByRole('region',{name:'پیش‌نمایش تغییرات'})).toContainText('فرآیند جدید آزمایشی');
  expect(writes).toEqual([]);
  await page.getByRole('button',{name:'تأیید و ثبت',exact:true}).click();
  await expect(page.getByRole('link',{name:'مشاهدهٔ نتیجه',exact:true})).toBeVisible();
  expect(writes).toHaveLength(1);
  expect(writes[0]).toMatchObject({name:'فرآیند جدید آزمایشی',code:'SYN-NEW',kind:'PROCESS',parent_id:group,owner_org_unit_id:unit,
    organization_id:'10000000-0000-4000-8000-000000000000'});
  await page.getByRole('link',{name:'مشاهدهٔ نتیجه',exact:true}).click();
  await expect(page.getByRole('heading',{name:'فرآیند جدید آزمایشی',exact:true})).toBeVisible();
});

test('Viewer cannot open the Namasaz wizard or its editing controls',async ({page})=>{
  await mockSession(page,'VIEWER');
  await page.goto('./#/login');
  await submit(page,'synthetic-password','Viewer');
  await expect(page.locator('.app')).toBeVisible();
  await page.goto('./#/namasaz');
  await expect(page.getByRole('heading',{name:'دسترسی محدود',exact:true})).toBeVisible();
  await expect(page.locator('.namasaz')).toHaveCount(0);
});

test('Namasaz submits a single KPI and position-scope transaction after its mobile preview',async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await mockSession(page);
  const unit='50000000-0000-4000-8000-000000000001';
  const position='60000000-0000-4000-8000-000000000001';
  const requests=[];
  await page.route('**/rest/v1/org_units?**',route=>route.fulfill({json:[{id:unit,name:'واحد آزمایشی',parent_id:null,sort_order:0}]}));
  await page.route('**/rest/v1/positions?**',route=>route.fulfill({json:[{id:position,title:'سمت آزمایشی',org_unit_id:unit}]}));
  await page.route('**/rest/v1/rpc/rassan_namasaz_performance',async route=>{
    const body=route.request().postDataJSON();
    requests.push(body);
    await route.fulfill({json:{actor:'20000000-0000-4000-8000-000000000001',before:null,after:{id:body.p_payload.id}}});
  });
  await page.goto('./#/login');
  await submit(page);
  await page.getByRole('link',{name:/نماساز/}).click();
  await page.locator('.namasaz').getByRole('button',{name:'شاخص‌ها',exact:true}).click();
  await page.getByRole('button',{name:'تعریف شاخص و شناسنامه',exact:true}).click();
  const next=page.getByRole('button',{name:'ارسال پاسخ',exact:true});
  for(const [field,value] of [['نام شاخص','شاخص جدید آزمایشی'],['کد شاخص','SYN-WIZARD'],['تعریف شاخص','تعریف آزمایشی'],
    ['فرمول محاسبه','جمع'],['واحد سنجش','عدد'],['تناوب','ماهانه'],['منبع داده','آزمایش']]){
    await page.getByLabel(field,{exact:true}).fill(value);await next.click();
  }
  await page.getByRole('combobox',{name:'آمادگی داده',exact:true}).selectOption('DEFINED');await next.click();
  await page.getByRole('combobox',{name:'دپارتمان مرتبط',exact:true}).selectOption('');await next.click();
  await page.getByRole('combobox',{name:'سمت مرتبط',exact:true}).selectOption(position);await next.click();
  await page.getByRole('button',{name:'پیش‌نمایش تغییرات',exact:true}).click();
  const preview=page.getByRole('region',{name:'پیش‌نمایش تغییرات'});
  await expect(preview).toContainText('سمت آزمایشی');
  if(process.env.RASSAN_VISUAL_DIR){
    await preview.screenshot({path:process.env.RASSAN_VISUAL_DIR+'/rassan-namasaz-preview-mobile.png',animations:'disabled'});
  }
  expect(requests).toHaveLength(0);
  await preview.getByRole('button',{name:'تأیید و ثبت',exact:true}).click();
  await expect(page.getByRole('status').filter({hasText:'تغییر ثبت شد.'})).toBeVisible();
  expect(requests).toHaveLength(1);
  expect(requests[0]).toMatchObject({p_kind:'kpi_create',p_payload:{unit:null,position,profile:{code:'SYN-WIZARD',readiness_status:'DEFINED'}}});
});

test('Namasaz sends a new objective through the current OKR revision without modifying other records',async ({page})=>{
  const portfolio={cycles:[{id:'cycle-fixture',title:'دوره آزمایشی',status:'ACTIVE',start_date:'2025-01-01',end_date:'2035-01-01'}],
    objectives:[],keyResults:[],checkins:[],pillars:[{name:'محور آزمایشی',active:true}]};
  await mockSession(page,'ADMIN',portfolio);
  await page.route('**/rest/v1/rpc/rassan_namasaz_performance',async route=>{
    const body=route.request().postDataJSON();
    expect(body.p_kind).toBe('objective');
    expect(body.p_payload.revision).toBe('fixture-revision');
    expect(body.p_payload.patch).toEqual({cycles:[],checkins:[],keyResults:[],pillars:[],objectives:[{
      id:expect.any(String),code:expect.stringMatching(/^O-/),title:'هدف جدید آزمایشی',description:'',cycle_id:'cycle-fixture',
      parent_id:null,level:'COMPANY',owner_unit_id:null,pillar:'محور آزمایشی',confidence:'ON_TRACK',
    }]});
    portfolio.objectives.push(body.p_payload.patch.objectives[0]);
    await route.fulfill({json:{actor:'20000000-0000-4000-8000-000000000001',before:null,after:{id:body.p_payload.id}}});
  });
  await page.goto('./#/login');
  await submit(page);
  await page.getByRole('link',{name:/نماساز/}).click();
  await page.getByRole('button',{name:'اهداف و نتایج کلیدی',exact:true}).click();
  await page.getByRole('button',{name:'تعریف هدف',exact:true}).click();
  const next=page.getByRole('button',{name:'ارسال پاسخ',exact:true});
  await page.getByLabel('عنوان هدف',{exact:true}).fill('هدف جدید آزمایشی');await next.click();
  await next.click();
  await page.getByRole('combobox',{name:'دوره',exact:true}).selectOption('cycle-fixture');await next.click();
  await page.getByRole('combobox',{name:'محور استراتژیک',exact:true}).selectOption('محور آزمایشی');await next.click();
  await next.click();
  await next.click();
  await page.getByRole('button',{name:'پیش‌نمایش تغییرات',exact:true}).click();
  await page.getByRole('button',{name:'تأیید و ثبت',exact:true}).click();
  await expect(page.getByRole('link',{name:'مشاهدهٔ نتیجه',exact:true})).toHaveAttribute('href',/#\/okr\/[a-f\d-]+$/);
  expect(portfolio.objectives).toHaveLength(1);
});

test('Viewer chart keeps the person name and orthogonal connections in both position directions',async ({page})=>{
  await mockSession(page,'VIEWER');
  const unitId='50000000-0000-4000-8000-000000000001';
  const root='60000000-0000-4000-8000-000000000001';
  const reports=['60000000-0000-4000-8000-000000000002','60000000-0000-4000-8000-000000000003'];
  await page.route('**/rest/v1/org_units?**',route=>route.fulfill({json:[{id:unitId,name:'واحد آزمایشی',parent_id:null,sort_order:0}]}));
  await page.route('**/rest/v1/positions?**',route=>route.fulfill({json:[
    {id:root,org_unit_id:unitId,title:'سمت اصلی آزمایشی',reports_to_position_id:null},
    {id:reports[0],org_unit_id:unitId,title:'سمت دوم آزمایشی',reports_to_position_id:root},
    {id:reports[1],org_unit_id:unitId,title:'سمت سوم آزمایشی',reports_to_position_id:root},
  ]}));
  await page.route('**/rest/v1/assignments?**',route=>route.fulfill({json:[
    {id:'fixture-assignment',person_id:'40000000-0000-4000-8000-000000000001',position_id:root},
  ]}));
  await page.goto('./#/login');
  await submit(page);
  await expect(page.locator('.interactive-chart .chart-person-names')).toHaveText('کارمند آزمایشی');
  await expect(page.locator('.react-flow__edge-path')).toHaveCount(2);
  for(const direction of ['عمودی','افقی']){
    await page.getByRole('radio',{name:direction,exact:true}).click();
    await expect(page.locator('.interactive-chart .chart-person-names')).toBeVisible();
    const paths=await page.locator('.react-flow__edge-path').evaluateAll(edges=>edges.map(edge=>edge.getAttribute('d')));
    expect(paths.every(d=>d&&/^M/.test(d)&&/L/.test(d))).toBe(true);
  }
  if(process.env.RASSAN_VISUAL_DIR){
    await page.screenshot({path:process.env.RASSAN_VISUAL_DIR+'/rassan-chart-1440.png',animations:'disabled'});
  }
});

test('Rassan KPI 1.1 uses scoped actual and target RPCs while retaining old history',async ({page})=>{
  const fixture=await mockSession(page,'ADMIN',undefined,true);
  await page.goto('./#/login');
  await submit(page);
  await expect(page.getByRole('heading',{name:'پنل مدیریت',exact:true})).toBeVisible();
  await page.clock.setFixedTime(new Date('2026-12-15T01:45:00+03:30'));
  await page.goto('./#/kpis?tab=profiles');
  await page.getByRole('button',{name:'ثبت مقادیر',exact:true}).click();
  const entry=page.locator('.review-entry');
  const form=entry.locator('form').first();
  const kpi='80000000-0000-4000-8000-000000000001';
  await form.getByLabel('شاخص',{exact:true}).selectOption(kpi);
  await form.locator('summary').click();
  const picker=form.locator('.jalali-calendar');
  await picker.getByLabel('سال',{exact:true}).selectOption('1405');
  await picker.getByLabel('ماه',{exact:true}).selectOption('1');
  await picker.getByRole('button',{name:'۲۰ فروردین',exact:true}).click();
  await form.getByLabel(/مقدار واقعی/).fill('۱۹');
  await form.getByRole('button',{name:'ثبت مقدار',exact:true}).click();
  await expect(entry.getByRole('status')).toContainText('مقدار ثبت شد');
  await entry.getByRole('button',{name:'ورود گروهی از اکسل'}).click();
  const datesPanel=entry.getByRole('group',{name:'بازهٔ قالب اکسل'});
  await datesPanel.locator('summary').first().click();
  await datesPanel.locator('details[open] .jalali-calendar').getByLabel('ماه',{exact:true}).selectOption('7');
  await datesPanel.locator('details[open] .jalali-calendar').getByRole('button',{name:'۲۰ مهر',exact:true}).click();
  await datesPanel.locator('summary').last().click();
  await datesPanel.locator('details[open] .jalali-calendar').getByLabel('ماه',{exact:true}).selectOption('9');
  await datesPanel.locator('details[open] .jalali-calendar').getByRole('button',{name:'۲۴ آذر',exact:true}).click();
  const exportPanel=entry.locator('.review-excel section').first();
  await expect(exportPanel.getByText('۳ ردیف در قالب',{exact:true})).toBeVisible();
  const saved=page.waitForEvent('download');
  await exportPanel.getByRole('button',{name:'دریافت قالب اکسل',exact:true}).click();
  const {readSheet}=await import('read-excel-file/node');
  expect((await readSheet(await (await saved).path())).slice(1).map(row=>row[4])).toEqual(['۱۴۰۵/۰۷/۰۱','۱۴۰۵/۰۸/۰۱','۱۴۰۵/۰۹/۰۱']);
  await page.goto('./#/kpis/'+kpi);
  await page.getByRole('button',{name:'هدف شاخص',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'هدف شاخص'});
  await dialog.locator('summary').first().click();
  const dates=dialog.locator('.jalali-calendar');
  await dates.getByLabel('سال',{exact:true}).selectOption('1405');
  await dates.getByLabel('ماه',{exact:true}).selectOption('1');
  await dates.getByRole('button',{name:'۲۰ فروردین',exact:true}).click();
  await dialog.getByLabel('مقدار هدف').fill('۲۰');
  await dialog.getByRole('button',{name:'ذخیرهٔ هدف'}).click();
  await expect(dialog.getByRole('status')).toContainText('هدف دوره ذخیره شد');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('link',{name:'دیدن شناسنامه و اندازه‌گیری‌های قبلی'})).toBeVisible();
  expect(fixture.dataRequests.filter(p=>p.endsWith('/rassan_kpi_record_v110'))).toHaveLength(2);
  expect(fixture.dataRequests.some(p=>p.endsWith('/rassan_register_kpi_value'))).toBe(false);
});
test('Rassan KPI 1.1 viewer can see history but cannot register new targets',async ({page})=>{
  await mockSession(page,'VIEWER',undefined,true);
  await page.goto('./#/login');
  await submit(page,'synthetic-password','Viewer');
  await expect(page.locator('.app')).toBeVisible();
  await page.goto('./#/kpis/80000000-0000-4000-8000-000000000001');
  await expect(page.getByRole('heading',{name:'شاخص آزمایشی',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'هدف شاخص',exact:true})).toHaveCount(0);
  await expect(page.getByRole('link',{name:'دیدن شناسنامه و اندازه‌گیری‌های قبلی'})).toBeVisible();
});
