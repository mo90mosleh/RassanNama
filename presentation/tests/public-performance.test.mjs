import{test}from'node:test';
import assert from'node:assert/strict';
import{readFile,stat,readdir}from'node:fs/promises';
import{fileURLToPath}from'node:url';
import{resolve,dirname}from'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../pages');
test('public Pages initial HTML is small and links cached, fingerprinted assets',async()=>{
 const html=await readFile(resolve(root,'index.html'),'utf8');
 assert.ok(Buffer.byteLength(html,'utf8')<16000,'HTML must not inline the application mega-bundle');
 assert.match(html,/<script type="module" src="\.\/assets\/main-[A-Z0-9]+\.js"><\/script>/);
 assert.match(html,/<link rel="stylesheet" href="\.\/assets\/main-[A-Z0-9]+\.css">/);
 const refs=[...html.matchAll(/(?:href|src)="\.\/(assets\/[^"]+\.(?:js|css))"/g)].map(match=>match[1]);
 assert.ok(refs.length>=2);
 for(const relative of refs)assert.ok((await stat(resolve(root,relative))).size>0,relative);
});
test('expensive chart and architecture are emitted as route-specific chunks',async()=>{
 const filenames=await readdir(resolve(root,'assets/chunks'));
 assert.ok(filenames.some(name=>/^Chart-.*\.js$/.test(name)),'chart module should be deferred');
 assert.ok(filenames.some(name=>/^Architecture-.*\.js$/.test(name)),'architecture module should be deferred');
});
test('startup preloads ESM dependencies and leaves help engines deferred',async()=>{
 const html=await readFile(resolve(root,'index.html'),'utf8');
 assert.match(html,/rel="modulepreload"/);
 assert.doesNotMatch(html,/snapshotPath|rassan-presentation\.json/);
 const filenames=await readdir(root);
 for(const privateArtifact of ['rassan-presentation.json','namayar-groq-test.html']){
  assert.ok(!filenames.includes(privateArtifact),privateArtifact+' must not be published');
 }
 const entry=html.match(/<script type="module" src="\.\/([^"]+)"/)[1];
 assert.ok((await stat(resolve(root,entry))).size<300000,'main entry must remain below 300KB');
 const chunks=await readdir(resolve(root,'assets/chunks'));
 for(const name of ['tour-steps','conversation','Feedback'])assert.ok(chunks.some(p=>p.startsWith(name+'-')),name+' should load on demand');
 const js=await readFile(resolve(root,entry),'utf8');
 assert.doesNotMatch(js,/data:image\/png;base64/,'logos must use independently cacheable image files');
});

test('external logo URLs resolve to emitted files relative to the Pages document',async()=>{
 const html=await readFile(resolve(root,'index.html'),'utf8');
 const entry=html.match(/<script type="module" src="\.\/([^"]+)"/)[1];
 const js=await readFile(resolve(root,entry),'utf8');
 const images=[...js.matchAll(/new URL\("(\.\/assets\/media\/[^"]+\.png)",document.baseURI\)/g)];
 assert.ok(images.length>=2,'both brand images must use a document-relative asset URL');
 for(const image of images)assert.ok((await stat(resolve(root,image[1]))).size>0);
 assert.doesNotMatch(js,/"\.\/media\/[^"]+\.png"/);
});

test('dashboard carousel images resolve under the GitHub Pages project path',async()=>{
 const projectUrl=new URL('https://example.com/RassanNama/');
 const html=await readFile(resolve(root,'index.html'),'utf8');
 const entry=html.match(/<script type="module" src="\.\/([^"]+)"/)[1];
 const js=await readFile(resolve(root,entry),'utf8');
 for(const card of ['org','process','kpi','okr']){
  const reference=[...js.matchAll(/new URL\("(\.\/assets\/media\/slide-[^"]+\.jpg)",document.baseURI\)/g)]
   .find(([,path])=>path.startsWith('./assets/media/slide-'+card+'-'));
  assert.ok(reference,'missing document-relative artwork for '+card);
  const url=new URL(reference[1],new URL('?v=test#/dashboard',projectUrl));
  assert.ok(url.pathname.startsWith(projectUrl.pathname+'assets/media/'));
  const bytes=await readFile(resolve(root,url.pathname.slice(projectUrl.pathname.length)));
  assert.equal(bytes.readUInt16BE(0),0xffd8,'expected JPEG artwork for '+card);
 }
});
