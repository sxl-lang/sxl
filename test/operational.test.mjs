import test from "node:test";
import assert from "node:assert/strict";
import {generate,investigate} from "../benchmarks/operational/dataset.mjs";
test("operational fixture reproducibility and references",()=>{
 const d=generate(42,10);
 assert.deepEqual(d,generate(42,10));
 assert.notDeepEqual(d,generate(43,10));
 assert.equal(Object.values(d).reduce((n,a)=>n+a.length,0),15700);
 const ids=new Set(d.servers.map(s=>s.id));
 for(const k of ["applications","incidents","changes","events"])for(const r of d[k])assert.ok(ids.has(r.serverId));
 const apps=new Set(d.applications.map(a=>a.id)),services=new Set(d.services.map(s=>s.id));
 for(const r of d.dependencies){assert.ok(apps.has(r.applicationId));assert.ok(services.has(r.serviceId));}
 assert.throws(()=>generate(-1));assert.throws(()=>generate(42,100));
});
test("investigation agrees with independent nested join",()=>{
 const d=generate();
 for(const s of d.servers){
 const expected=d.services.filter(v=>d.dependencies.some(x=>x.serviceId===v.id&&d.applications.some(a=>a.id===x.applicationId&&a.serverId===s.id))).map(v=>v.id).sort();
 assert.deepEqual(investigate(d,s.id).services,expected);
 }
 assert.deepEqual(investigate(d,"missing"),{services:[],incidents:[]});
});

import {columnEncode,columnDecode} from "../benchmarks/operational/column-json.mjs";
test("column JSON preserves uniform, sparse, empty and nested collections",()=>{
 const data={uniform:[{a:1,b:null},{a:2,b:{nested:[true,"x"]}}],sparse:[{a:1},{b:2,a:3}],empty:[],ordered:[{a:1,b:2},{b:3,a:4}]};
 assert.deepEqual(columnDecode(columnEncode(data)),data);
 assert.deepEqual(columnDecode(columnEncode(generate(42,10))),generate(42,10));
});
test("incident reference matches independent selection",()=>{
 const d=generate();
 for(const s of d.servers){
  const expected=[];
  for(const i of d.incidents)if(i.serverId===s.id&&["open","pending"].includes(i.status))expected.push(i.id);
  assert.deepEqual(investigate(d,s.id).incidents,expected.sort());
 }
});

import {retrieveInvestigation} from "../benchmarks/operational/retrieval.mjs";
test("retrieval preserves investigation evidence for every development server",()=>{
 const d=generate(42,1);
 for(const s of d.servers)assert.deepEqual(investigate(retrieveInvestigation(d,s.id),s.id),investigate(d,s.id));
});
