// Allowlisted aggregate inventory only. Never emit process names, paths, arguments, users or hostnames.
import {readdirSync,readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {parse,stringify} from "../../dist/index.js";
import {isDeepStrictEqual} from "node:util";
import {getEncoding} from "js-tiktoken";
import {gzipSync} from "node:zlib";
let records=[];
if(process.platform==="linux"){
 for(const pid of readdirSync("/proc").filter(x=>/^\d+$/.test(x))){
  try{const status=readFileSync("/proc/"+pid+"/status","utf8");
   const state=/^State:\s+(\w)/m.exec(status)?.[1];
   const threads=Number(/^Threads:\s+(\d+)/m.exec(status)?.[1]);
   if(state&&Number.isSafeInteger(threads))records.push({state,threads});
  }catch(e){if(!["ENOENT","ESRCH","EACCES","EPERM"].includes(e.code))throw e;}
 }
}else if(process.platform==="win32"){
 const raw=execFileSync("pwsh",["-NoProfile","-NonInteractive","-Command","@(Get-Process | ForEach-Object { [pscustomobject]@{threads=$_.Threads.Count} }) | ConvertTo-Json -Compress"],{encoding:"utf8",timeout:30000});
 records=JSON.parse(raw).map(r=>({threads:Number(r.threads)})).filter(r=>Number.isSafeInteger(r.threads)&&r.threads>=0);
}else throw Error("Unsupported platform");
if(!records.length)throw Error("Empty inventory");
records.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
const data={platform:process.platform,processes:records};
const enc=getEncoding("cl100k_base");
const results=[];
for(const [format,write,read] of [["json",JSON.stringify,JSON.parse],["sxl",stringify,parse]]){
 const payload=write(data);
 const fidelity=isDeepStrictEqual(read(payload),data);
 results.push({format,fidelity,bytes:Buffer.byteLength(payload),gzip:gzipSync(payload,{level:9}).length,tokens:enc.encode(payload,[],[]).length});
 if(!fidelity)process.exitCode=1;
}
console.log(JSON.stringify({platform:process.platform,count:records.length,results},null,2));
