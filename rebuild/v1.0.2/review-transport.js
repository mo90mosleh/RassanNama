// Public, synthetic transport. Every simulated request stays in this tab.
(() => {
  const localFetch = window.fetch.bind(window);
  const scope = new URL('./', location.href);
  const storage = new Map();
  const local = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: key => storage.delete(key),
    key: index => [...storage.keys()][index] ?? null,
    clear: () => storage.clear(),
    get length() { return storage.size; },
  };
  for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(window, name, {value: local});
  const reply = (value, status = 200) => Response.json(value, {status});
  const load = name => localFetch(new URL(name, scope)).then(response => response.json());
  const users = {
    reviewer: {email: 'viewer@nama-demo.example', admin: false},
    steward: {email: 'admin@nama-demo.example', admin: true},
  };
  let user, token, portfolio;
  const encode = obj => btoa(JSON.stringify(obj)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
  window.fetch = async (input, init) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    if (url.hostname !== 'unconfigured.invalid') {
      if (req.method === 'GET' && url.origin === scope.origin && url.pathname.startsWith(scope.pathname))
        return localFetch(req);
      return reply({message:'Synthetic environment'}, 403);
    }
    const path = url.pathname;
    if (path === '/functions/v1/nama-accounts') {
      const body = await req.json();
      const entry = Object.hasOwn(users,body.identifier) && users[body.identifier];
      if (body.action !== 'login' || !entry || body.password !== 'Review-Only-1405') return reply({message:'عملیات در محیط آزمایشی در دسترس نیست.'},403);
      user = {id:crypto.randomUUID(),aud:'authenticated',email:entry.email,app_metadata:{nama_demo_admin:entry.admin},user_metadata:{}};
      token = encode({alg:'HS256',typ:'JWT'})+'.'+encode({sub:user.id,exp:Math.floor(Date.now()/1000)+3600,role:'authenticated'})+'.c3ludGhldGlj';
      return reply({access_token:token, refresh_token:'synthetic-review-only'});
    }
    if (!user || req.headers.get('authorization') !== 'Bearer '+token) return reply({},401);
    if (path === '/auth/v1/user') return reply(user);
    if (path === '/auth/v1/logout') { user = null; return reply({}); }
    if (path === '/rest/v1/rpc/nama_demo_session_access') return reply({active:true,admin:user.app_metadata.nama_demo_admin});
    if (path === '/rest/v1/rpc/nama_demo_my_positions') return reply([]);
    if (path === '/rest/v1/rpc/nama_demo_claim_account') return reply(null);
    if (path === '/rest/v1/rpc/nama_demo_authenticated_snapshot') return reply(await load('review-data.json'));
    if (path === '/rest/v1/nama_demo_okr') {
      const initial = await load('review-okr.json');
      if (req.method === 'PATCH' && user.app_metadata.nama_demo_admin) portfolio = (await req.json()).portfolio;
      return reply({portfolio:portfolio ?? initial,initial_portfolio:initial});
    }
    if (req.method === 'GET' && path.startsWith('/rest/v1/')) return reply([]);
    return reply({message:'Unsupported synthetic operation'},403);
  };
})();
