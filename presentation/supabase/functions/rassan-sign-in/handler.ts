type Environment = {
  url: string;
  publishableKey: string;
  serviceKey: string;
  allowedOrigins: string[];
};

const invalid = {error:'INVALID_SIGN_IN'};
const unavailable = {error:'SIGN_IN_UNAVAILABLE'};
const usernameFormat = /^[a-z0-9][a-z0-9_.-]{2,63}$/;

async function readCredentials(request: Request): Promise<{username: string; password: string} | null> {
  const reader = request.body?.getReader();
  if (!reader) return null;

  let bytesRead = 0;
  let text = '';
  const decoder = new TextDecoder();
  try {
    for (;;) {
      const {value, done} = await reader.read();
      if (done) break;
      bytesRead += value.byteLength;
      if (bytesRead > 2048) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, {stream:true});
    }
    const input = JSON.parse(text + decoder.decode()) as {username?: unknown; password?: unknown} | null;
    const username = typeof input?.username === 'string' ? input.username.trim().toLowerCase() : '';
    const password = input?.password;
    if (!usernameFormat.test(username) || typeof password !== 'string' || !password || password.length > 128) return null;
    return {username, password};
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export function createSignInHandler(env: Environment, requestUpstream: typeof fetch = fetch) {
  return async (request: Request): Promise<Response> => {
    const origin = request.headers.get('origin');
    const allowed = Boolean(origin && env.allowedOrigins.includes(origin));
    const headers = new Headers({'Cache-Control':'no-store','Content-Type':'application/json','Vary':'Origin'});
    if (allowed) headers.set('Access-Control-Allow-Origin', origin!);
    const respond = (status: number, body: unknown) => new Response(JSON.stringify(body),{status,headers});

    if (!allowed) return respond(403,invalid);
    if (request.method === 'OPTIONS') {
      headers.set('Access-Control-Allow-Methods','POST, OPTIONS');
      headers.set('Access-Control-Allow-Headers','authorization, apikey, content-type, x-client-info');
      return new Response(null,{status:204,headers});
    }
    if (request.method !== 'POST') return respond(405,invalid);
    if (!env.url || !env.publishableKey || !env.serviceKey) return respond(503,unavailable);

    const credentials = await readCredentials(request);
    if (!credentials) return respond(401,invalid);

    function post(path: string, key: string, body: unknown) {
      return requestUpstream(new URL(path,env.url),{
        method:'POST',
        headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
        body:JSON.stringify(body),
        signal:AbortSignal.timeout(8000),
      });
    }

    try {
      const reservation = await post('/rest/v1/rpc/rassan_reserve_sign_in',env.serviceKey,{p_username:credentials.username});
      if (!reservation.ok) return respond(503,unavailable);
      const [identity] = await reservation.json();
      if (!identity?.auth_user_id || typeof identity.auth_email !== 'string') return respond(401,invalid);

      const auth = await post('/auth/v1/token?grant_type=password',env.publishableKey,{
        email:identity.auth_email,
        password:credentials.password,
      });
      if (!auth.ok) return respond(401,invalid);
      const session = await auth.json();
      if (session.user?.id !== identity.auth_user_id || typeof session.access_token !== 'string'
          || typeof session.refresh_token !== 'string') return respond(401,invalid);

      const cleared = await post('/rest/v1/rpc/rassan_clear_sign_in',env.serviceKey,{p_user:identity.auth_user_id});
      if (!cleared.ok) return respond(503,unavailable);
      return respond(200,{access_token:session.access_token,refresh_token:session.refresh_token});
    } catch {
      return respond(503,unavailable);
    }
  };
}
