import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
const [suitePath,outPath]=process.argv.slice(2);
const suite=JSON.parse(readFileSync(suitePath,"utf8"));
const model=process.env.OPENROUTER_MODEL;
const key=process.env.OPENROUTER_API_KEY;
const maxTokens=Number(process.env.OPERATIONAL_MAX_TOKENS??2048);
if(![2048,8192].includes(maxTokens))throw Error("Unsupported completion budget");
if(!key||!model||!/^[-a-z0-9.]+\/[-a-z0-9.]+:free$/.test(model))throw Error("Free model ID and API key required");
if(createHash("sha256").update(JSON.stringify(suite.rows)).digest("hex")!==suite.suiteHash)throw Error("Suite hash mismatch");
const base="https://openrouter.ai/api/v1";
async function get(path){
 const r=await fetch(base+path,{headers:{Authorization:"Bearer "+key},signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error("Preflight HTTP "+r.status);
 return r.json();
}
function zero(p){return p&&["prompt","completion"].every(k=>p[k]!=null&&Number(p[k])===0)&&Object.values(p).every(v=>v!=null&&Number.isFinite(Number(v))&&Number(v)===0);}
const catalog=await get("/models");
const entry=catalog.data.find(x=>x.id===model);
if(!entry||!zero(entry.pricing))throw Error("Model unavailable or nonzero pricing");
const endpoints=await get("/models/"+model.split("/").map(encodeURIComponent).join("/")+"/endpoints");
if(!endpoints.data?.endpoints?.length||!endpoints.data.endpoints.every(e=>zero(e.pricing)))throw Error("Endpoint pricing not verified as zero");
const run={suiteHash:suite.suiteHash,model,repeats:1,settings:{temperature:0,max_tokens:maxTokens,orderSeed:46,provider:{allow_fallbacks:false,max_price:{prompt:0,completion:0,request:0}}},responses:[]};
const save=()=>writeFileSync(outPath,JSON.stringify(run,null,2)+"\n");
save();
let state=46;
const trials=[...suite.rows];
for(let i=trials.length-1;i>0;i--){state=(Math.imul(state,1664525)+1013904223)>>>0;const j=state%(i+1);[trials[i],trials[j]]=[trials[j],trials[i]];}
for(const t of trials){
 const id=t.seed+"/"+t.serverId+"/"+t.format;
 const start=Date.now();
 try{
  const r=await fetch(base+"/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({model,messages:[{role:"user",content:t.prompt}],temperature:0,max_tokens:maxTokens,provider:run.settings.provider}),signal:AbortSignal.timeout(180000)});
  if(!r.ok)throw Error("Inference HTTP "+r.status);
  const d=await r.json();
  if(d.error||!d.choices?.[0])throw Error("Provider returned no completion");
  const cost=d.usage?.cost;
  if(cost==null||!Number.isFinite(Number(cost))||Number(cost)!==0)throw Error("Zero cost not confirmed; stopping");
  run.responses.push({id,repeat:0,status:"completed",output:d.choices[0].message?.content??"",totalTokens:d.usage?.total_tokens??null,usage:d.usage,returnedModel:d.model,provider:d.provider,finishReason:d.choices[0].finish_reason,latencyMs:Date.now()-start});
  save();
 }catch(e){run.responses.push({id,repeat:0,status:"transport-error",error:String(e.message),latencyMs:Date.now()-start});save();throw Error("Stopped after "+run.responses.length+" attempts: "+e.message);}
 await new Promise(r=>setTimeout(r,3500));
}
