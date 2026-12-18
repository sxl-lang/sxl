import {createHash} from "node:crypto";
import {isDeepStrictEqual} from "node:util";
import {gzipSync} from "node:zlib";
import {getEncoding} from "js-tiktoken";
import {parse,stringify} from "../../dist/index.js";
import {generate,investigate} from "./dataset.mjs";
import {retrieveInvestigation} from "./retrieval.mjs";

const codecs={json:[JSON.stringify,JSON.parse],sxl:[stringify,parse]};
const tokenizers=["cl100k_base","o200k_base"].map(name=>[name,getEncoding(name)]);
const digest=value=>createHash("sha256").update(value).digest("hex");

function measure(data,format){
 const [serialize,deserialize]=codecs[format];
 const payload=serialize(data);
 const decoded=deserialize(payload);
 if(!isDeepStrictEqual(decoded,data))throw Error(format+" failed round-trip fidelity");
 return {decoded,metrics:{
  bytes:Buffer.byteLength(payload),
  gzipBytes:gzipSync(payload,{level:9}).length,
  tokens:Object.fromEntries(tokenizers.map(([name,encoder])=>[name,encoder.encode(payload,[],[]).length])),
 }};
}

const fixtures=[];
for(const scale of [1,10]){
 const data=generate(42,scale);
 const full=Object.fromEntries(Object.keys(codecs).map(format=>[format,measure(data,format)]));
 const cases=[];
 for(let i=0;i<10;i++){
  const {id:serverId}=data.servers[Math.floor(i*data.servers.length/10)];
  const expected=investigate(data,serverId);
  const subset=retrieveInvestigation(data,serverId);
  const payloads={};
  for(const format of Object.keys(codecs)){
   const filtered=measure(subset,format);
   for(const measured of [full[format],filtered]){
    if(!isDeepStrictEqual(investigate(measured.decoded,serverId),expected)){
     throw Error(format+" lost investigation evidence for "+serverId+" at scale "+scale);
    }
   }
   payloads[format]=filtered.metrics;
  }
  cases.push({serverId,serviceCount:expected.services.length,incidentCount:expected.incidents.length,payloads});
 }
 fixtures.push({scale,fixtureHash:digest(JSON.stringify(data)),full:Object.fromEntries(Object.entries(full).map(([f,v])=>[f,v.metrics])),cases});
}

console.log(JSON.stringify({seed:42,node:process.version,measurement:"serialized payload only, no model calls",fixtures},null,2));
