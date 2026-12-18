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

import {scoreRun} from "../benchmarks/operational/score.mjs";
import {createHash as hashOperational} from "node:crypto";
test("operational scorer distinguishes exact, wrong, missing and transport failures",()=>{
 const rows=[{seed:42,serverId:"srv0",format:"json",expected:{services:["svc0"],incidents:[]}}];
 const suite={rows,suiteHash:hashOperational("sha256").update(JSON.stringify(rows)).digest("hex")};
 const base={suiteHash:suite.suiteHash,model:"test",repeats:1};
 const response={id:"42/srv0/json",repeat:0,status:"completed",output:JSON.stringify(rows[0].expected),totalTokens:100};
 assert.equal(scoreRun(suite,{...base,responses:[response]}).summary[0].tokensPerCorrect,100);
 assert.equal(scoreRun(suite,{...base,responses:[{...response,output:"{}"}]}).summary[0].correct,0);
 assert.equal(scoreRun(suite,{...base,responses:[]}).summary[0].complete,false);
 assert.equal(scoreRun(suite,{...base,responses:[{...response,status:"transport-error"}]}).summary[0].tokensPerCorrect,null);
 assert.throws(()=>scoreRun(suite,{...base,responses:[response,response]}));
});

test("retrieval retains distractor incident states and relationship edges without leaking unrelated rows",()=>{
 const d={
  servers:[{id:"s"},{id:"other"},{id:"empty"}],
  applications:[{id:"a",serverId:"s"},{id:"b",serverId:"other"}],
  services:[{id:"v"},{id:"unrelated"}],
  dependencies:[{applicationId:"a",serviceId:"v"},{applicationId:"a",serviceId:"v"},{applicationId:"b",serviceId:"unrelated"}],
  incidents:[{id:"closed",serverId:"s",status:"closed"},{id:"pending",serverId:"s",status:"pending"},{id:"other",serverId:"other",status:"open"}],
 };
 const subset=retrieveInvestigation(d,"s");
 assert.deepEqual(subset,{
  servers:[d.servers[0]],applications:[d.applications[0]],services:[d.services[0]],
  dependencies:d.dependencies.slice(0,2),incidents:d.incidents.slice(0,2),
 });
 assert.deepEqual(investigate(subset,"s"),{services:["v"],incidents:["pending"]});
 assert.deepEqual(retrieveInvestigation(d,"empty"),{
  servers:[d.servers[2]],applications:[],services:[],dependencies:[],incidents:[],
 });
});

import {fleetTriage,retrieveFleetTriage} from "../benchmarks/operational/fleet-triage.mjs";
test("fleet triage joins changes and current incidents and filters a half-open window",()=>{
 const data={
  servers:[
   {id:"s",region:"east",active:true},
   {id:"inactive",region:"east",active:false},
   {id:"elsewhere",region:"west",active:true},
   {id:"no-change",region:"east",active:true},
   {id:"no-incident",region:"east",active:true},
  ],
  changes:[
   {id:"end",serverId:"s",minute:20},{id:"b",serverId:"s",minute:19},
   {id:"a",serverId:"s",minute:10},{id:"before",serverId:"s",minute:9},
   ...["inactive","elsewhere","no-incident"].map(id=>({id,serverId:id,minute:15})),
  ],
  incidents:[
   {id:"p3",serverId:"s",priority:3,status:"open"},
   {id:"closed",serverId:"s",priority:1,status:"closed"},
   {id:"pending",serverId:"s",priority:2,status:"pending"},
   {id:"open",serverId:"s",priority:1,status:"open"},
   ...["inactive","elsewhere","no-change"].map(id=>({id,serverId:id,priority:1,status:"open"})),
  ],
 };
 const query={region:"east",start:10,end:20};
 const expected=[{serverId:"s",changes:["a","b"],incidents:["open","pending"]}];
 const subset=retrieveFleetTriage(data,query);
 assert.deepEqual(subset.servers.map(s=>s.id),["s","inactive","no-change","no-incident"]);
 assert.deepEqual(subset.changes.map(c=>c.id),["b","a","inactive","no-incident"]);
 assert.deepEqual(subset.incidents.map(i=>i.id),["p3","closed","pending","open","inactive","no-change"]);
 assert.deepEqual(fleetTriage(data,query),expected);
 assert.deepEqual(fleetTriage(subset,query),expected);
 assert.deepEqual(fleetTriage(data,{...query,end:10}),[]);
});

test("fleet triage matches an independent per-server join on development fixtures",()=>{
 for(const scale of [1,10]){
  const d=generate(42,scale);
  for(const region of ["east","west"]){
   for(const [start,end] of [[0,240],[360,1080],[0,1440]]){
    const query={region,start,end};
    const expected=[];
    for(const server of d.servers){
     if(!server.active||server.region!==region)continue;
     const changes=d.changes.filter(c=>c.serverId===server.id&&c.minute>=start&&c.minute<end).map(c=>c.id).sort();
     const incidents=d.incidents.filter(i=>i.serverId===server.id&&
      (i.status==="open"||i.status==="pending")&&(i.priority===1||i.priority===2)).map(i=>i.id).sort();
     if(changes.length&&incidents.length)expected.push({serverId:server.id,changes,incidents});
    }
    expected.sort((a,b)=>a.serverId<b.serverId?-1:a.serverId>b.serverId?1:0);
    assert.deepEqual(fleetTriage(d,query),expected);
    assert.deepEqual(fleetTriage(retrieveFleetTriage(d,query),query),expected);
   }
  }
 }
});
