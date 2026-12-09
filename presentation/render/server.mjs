import {createServer} from 'node:http';
import {readFile,realpath} from 'node:fs/promises';
import {extname,relative,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const builtPages=fileURLToPath(new URL('../pages/',import.meta.url));
const media=new Map([
  ['.js','text/javascript; charset=utf-8'],['.css','text/css; charset=utf-8'],
  ['.png','image/png'],['.jpg','image/jpeg'],['.svg','image/svg+xml'],
  ['.woff2','font/woff2'],['.ico','image/x-icon'],
]);
const icons=new Set(['favicon.svg','favicon.ico','apple-touch-icon.png']);
const routes=/^\/(?:dashboard|login|account\/password|organization\/chart|architecture|process-map|processes|process-governance|kpis|okr|documents|settings|admin|namasaz)(?:\/[a-z0-9_.-]+)*\/?$/i;
const baseHeaders={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store'};

export function createHandler(env,{pagesRoot=builtPages}={}){
  const origin=new URL(env.APP_ORIGIN||env.RENDER_EXTERNAL_URL).origin;

  return async function handle(request){
    const url=new URL(request.url);
    if(url.origin!==origin)return new Response('Invalid host',{status:400,headers:baseHeaders});
    if(url.pathname.startsWith('/api/'))return Response.json({error:'از پرتال دارای نشست سازمانی وارد شوید.'},
      {status:401,headers:baseHeaders});
    if(request.method!=='GET'&&request.method!=='HEAD'){
      return new Response(null,{status:405,headers:{...baseHeaders,Allow:'GET, HEAD'}});
    }
    if(url.pathname==='/health'){
      return new Response(request.method==='HEAD'?null:'{"status":"ok"}',
        {headers:{...baseHeaders,'Content-Type':'application/json'}});
    }

    if(routes.test(url.pathname)&&url.pathname!=='/'){
      const redirect=new URL('/',origin);
      redirect.hash=url.pathname+url.search;
      return new Response(null,{status:302,headers:{...baseHeaders,Location:redirect.pathname+redirect.hash}});
    }

    if(url.pathname==='/'){
      try{
        const html=await readFile(resolve(pagesRoot,'index.html'),'utf8');
        if(!html.includes('"authEnabled":true')||/snapshotPath|rassan-presentation\.json/.test(html)){
          return new Response(null,{status:503,headers:baseHeaders});
        }
        return new Response(request.method==='HEAD'?null:html,{headers:{...baseHeaders,'Content-Type':'text/html; charset=utf-8'}});
      }catch{return new Response(null,{status:503,headers:baseHeaders});}
    }

    let path;
    try{path=decodeURIComponent(url.pathname.slice(1));}
    catch{return new Response(null,{status:404,headers:baseHeaders});}
    const contentType=media.get(extname(path));
    const asset=/^assets\/[a-z0-9_.-]+(?:\/[a-z0-9_.-]+)*$/i.test(path)
      &&!path.split('/').some(segment=>segment==='.'||segment==='..');
    if(!contentType||(!asset&&!icons.has(path)))return new Response(null,{status:404,headers:baseHeaders});
    try{
      const root=await realpath(pagesRoot);
      const file=await realpath(resolve(root,path));
      const location=relative(root,file);
      if(location==='..'||location.startsWith('..'+sep)){
        return new Response(null,{status:404,headers:baseHeaders});
      }
      const contents=await readFile(file);
      const headers={...baseHeaders,'Content-Type':contentType,
        'Cache-Control':asset?'public, max-age=31536000, immutable':'public, max-age=3600'};
      return new Response(request.method==='HEAD'?null:contents,{headers});
    }catch{return new Response(null,{status:404,headers:baseHeaders});}
  };
}

if(process.env.NODE_ENV!=='test'){
  const handle=createHandler(process.env);
  const origin=new URL(process.env.APP_ORIGIN||process.env.RENDER_EXTERNAL_URL).origin;
  const server=createServer(async (request,response)=>{
    try{
      const result=await handle(new Request(new URL(request.url,origin),{method:request.method,headers:request.headers}));
      response.writeHead(result.status,Object.fromEntries(result.headers));
      response.end(request.method==='HEAD'?undefined:Buffer.from(await result.arrayBuffer()));
    }catch{response.writeHead(500);response.end();}
  });
  server.listen(Number(process.env.PORT)||10000,'0.0.0.0');
  process.on('SIGTERM',()=>{server.close(()=>process.exit(0));setTimeout(()=>process.exit(1),25000).unref();});
}
