import {publicTopicPrompt} from "./public-topics.ts";
import {hasNamayarAccess} from "./authorization.ts";

const DAILY_BUDGET=200000;
const usageDay=()=>new Date().toISOString().slice(0,10);
async function usageStore(path:string,method:string,body?:unknown){const url=Deno.env.get('SUPABASE_URL');const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');if(!url||!key)throw Error('USAGE_STORE_NOT_CONFIGURED');const res=await fetch(url+'/rest/v1/'+path,{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});if(!res.ok)throw Error('USAGE_STORE_FAILED');return method==='GET'?await res.json():null;}
async function quota(){const rows=await usageStore('namayar_daily_usage?usage_day=eq.'+usageDay()+'&select=tokens,requests','GET');const used=Number(rows?.[0]?.tokens)||0;return {remaining_percent:Math.max(0,Math.round(100*(1-Math.min(used,DAILY_BUDGET)/DAILY_BUDGET))),used_tokens:used,estimated:true};}

Deno.serve(async (req: Request) => {
  const origin=req.headers.get("origin")??"";
  const allowedOrigins=(Deno.env.get("RASSAN_PORTAL_ORIGINS")??"").split(",").map(x=>x.trim()).filter(Boolean);
  const headers:Record<string,string>={
    "Content-Type":"application/json", "Cache-Control":"no-store", "Vary":"Origin",
    "Access-Control-Allow-Methods":"GET, POST, OPTIONS", "Access-Control-Allow-Headers":"authorization, apikey, content-type",
  };
  const response=(status:number,value:unknown)=>new Response(JSON.stringify(value),{status,headers});
  if(!allowedOrigins.includes(origin))return response(403,{error:"ORIGIN_NOT_ALLOWED"});
  headers["Access-Control-Allow-Origin"]=origin;
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
  if(req.method!=="POST"&&req.method!=="GET")return response(405,{error:"METHOD_NOT_ALLOWED"});

  const membership=await hasNamayarAccess(req,{
    url:Deno.env.get("SUPABASE_URL")??"",
    publishableKey:Deno.env.get("SUPABASE_ANON_KEY")??"",
    organizationId:Deno.env.get("RASSAN_PORTAL_ORGANIZATION_ID")??"",
  });
  if(!membership)return response(401,{error:"ACTIVE_MEMBERSHIP_REQUIRED"});

  const apiKey=Deno.env.get("GROQ_API_KEY");
  if(!apiKey)return response(503,{error:"CHAT_UNAVAILABLE"});
  if(req.method==="GET"){
    try{return response(200,await quota());}
    catch{return response(503,{error:"USAGE_UNAVAILABLE"});}
  }

  let body:{topic?:unknown;stream?:unknown}|null;
  try{
    const input=await req.text();
    if(input.length>500)return response(413,{error:"TOO_LARGE"});
    body=JSON.parse(input);
  }catch{return response(400,{error:"INVALID_JSON"});}
  const question=publicTopicPrompt(body?.topic);
  if(!question)return response(400,{error:"PUBLIC_TOPIC_REQUIRED"});

  try{
    if((await quota()).remaining_percent<=0)return response(429,{error:"USAGE_LIMIT"});
    const configuredModel=Deno.env.get("GROQ_MODEL");
    const supportedModels=["qwen/qwen3.8-27b","openai/gpt-oss-20b","openai/gpt-oss-120b"];
    const selectedModel=configuredModel&&supportedModels.includes(configuredModel)?configuredModel:supportedModels[0];
    const prompt="فارسی روان و کوتاه پاسخ بده. پاسخ را به مفهوم عمومی محدود کن. درباره سازمان، اشخاص یا داده‌های مشخص ادعایی نکن.";
    const streaming=body?.stream===true;
    const provider=await fetch("https://api.groq.com/openai/v1/chat/completions",{
      method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},
      body:JSON.stringify({model:selectedModel,messages:[{role:"system",content:prompt},{role:"user",content:question}],stream:streaming,max_completion_tokens:480}),
      signal:AbortSignal.timeout(20000),
    });
    if(!provider.ok)return response(provider.status===429?429:502,{error:"GROQ_REQUEST_FAILED"});
    if(streaming&&provider.body){
      const streamHeaders={...headers,"Content-Type":"application/x-ndjson; charset=utf-8","Cache-Control":"no-cache, no-transform","X-Content-Type-Options":"nosniff"};
      const encode=new TextEncoder();
      const sseBody=provider.body;
      const output=new ReadableStream<Uint8Array>({
        async start(controller){
          const reader=sseBody.getReader();
          const decoder=new TextDecoder();
          let buffered="",answer="",upstreamDone=false;
          const emit=(message:unknown)=>controller.enqueue(encode.encode(JSON.stringify(message)+"\n"));
          const receive=(line:string)=>{
            const trimmed=line.trim();
            if(!trimmed.startsWith("data:"))return;
            const payload=trimmed.slice(5).trim();
            if(payload==="[DONE]"){upstreamDone=true;return;}
            try{
              const event=JSON.parse(payload);
              const chunk=event?.choices?.[0]?.delta?.content;
              if(typeof chunk==="string"&&chunk&&answer.length<4000){
                const text=chunk.slice(0,4000-answer.length);
                answer+=text;emit({type:"delta",text});
              }
            }catch{/* Ignore non-JSON upstream keepalive events. */}
          };
          try{
            while(!upstreamDone){
              const part=await reader.read();
              if(part.done)break;
              buffered+=decoder.decode(part.value,{stream:true});
              let lineBreak=buffered.indexOf("\n");
              while(lineBreak>=0){
                receive(buffered.slice(0,lineBreak));buffered=buffered.slice(lineBreak+1);
                lineBreak=buffered.indexOf("\n");
              }
              if(answer.length>=4000)break;
            }
            if(buffered.trim())receive(buffered);
            if(!answer.trim())emit({type:"error",message:"پاسخ مدل دریافت نشد. دوباره امتحان کن."});
            else{
              emit({type:"done",links:[]});
              const usedTokens=Math.max(1,Math.round((prompt.length+question.length+answer.length)/3.5));
              try{await usageStore('rpc/namayar_record_usage','POST',{p_day:usageDay(),p_tokens:usedTokens});}catch(e){console.error('Shared streaming usage tracking unavailable');}
            }
          }catch(e){
            console.error("Streaming Groq response interrupted",e instanceof Error?e.name:"unknown");
            try{emit({type:"error",message:"اتصال هنگام تولید پاسخ قطع شد؛ دوباره تلاش کن."});}catch{/* Client may have left. */}
          }finally{
            try{await reader.cancel();}catch{/* Provider already closed. */}
            try{controller.close();}catch{/* Client disconnected. */}
          }
        }
      });
      return new Response(output,{status:200,headers:streamHeaders});
    }
    const completion=await provider.json();
    const usedTokens=Math.max(1,Math.round(Number(completion?.usage?.total_tokens)||((prompt.length+question.length+String(completion?.choices?.[0]?.message?.content||"").length)/3.5)));
    try{await usageStore('rpc/namayar_record_usage','POST',{p_day:usageDay(),p_tokens:usedTokens});}catch(e){console.error('Shared usage tracking unavailable');}
    const answer=String(completion?.choices?.[0]?.message?.content??"").slice(0,4000).trim();
    if (!answer) return response(502,{error:"EMPTY_GROQ_RESPONSE"});
    return response(200,{paragraphs:[answer],links:[],sources:[],model:"Groq",mode:"pilot"});
  } catch {
    return response(502,{error:"GATEWAY_ERROR"});
  }
});
