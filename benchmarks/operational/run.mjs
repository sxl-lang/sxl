import {generate} from "./dataset.mjs";
import {parse,stringify} from "../../dist/index.js";
import {encode,decode} from "@toon-format/toon";
import {getEncoding} from "js-tiktoken";
import {gzipSync} from "node:zlib";
import {isDeepStrictEqual} from "node:util";
import {createHash} from "node:crypto";
import {columnEncode,columnDecode} from "./column-json.mjs";
const formats={json:[JSON.stringify,JSON.parse],sxl:[stringify,parse],toon:[encode,decode],columnJson:[columnEncode,columnDecode]};
const encoders=["cl100k_base","o200k_base"].map(n=>[n,getEncoding(n)]);
const results=[];
for(const scale of [1,10]){
 const data=generate(42,scale);
 for(const [format,[serialize,deserialize]] of Object.entries(formats)){
  const row={seed:42,scale,format,fixtureHash:createHash("sha256").update(JSON.stringify(data)).digest("hex")};
  try{
   const payload=serialize(data);
   Object.assign(row,{fidelity:isDeepStrictEqual(deserialize(payload),data),bytes:Buffer.byteLength(payload),gzip:gzipSync(payload,{level:9}).length,tokens:Object.fromEntries(encoders.map(([n,e])=>[n,e.encode(payload,[],[]).length]))});
  }catch(e){row.fidelity=false;row.error=String(e);}
  results.push(row);
 }
}
console.log(JSON.stringify({node:process.version,results},null,2));
if(results.some(r=>!r.fidelity))process.exitCode=1;
