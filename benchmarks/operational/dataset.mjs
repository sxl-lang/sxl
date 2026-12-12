export function generate(seed=42,scale=1){
 if(!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff||![1,10].includes(scale))throw Error("Invalid fixture parameters");
 let state=seed>>>0;
 const next=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return Math.floor(state/4294967296*n)};
 const rows=(n,f)=>Array.from({length:n*scale},(_,i)=>f(i));
 const servers=rows(50,i=>({id:"srv"+i,os:["Linux","Windows"][next(2)],region:["east","west"][next(2)],active:next(10)>0}));
 const applications=rows(15,i=>({id:"app"+i,serverId:servers[next(servers.length)].id}));
 const services=rows(5,i=>({id:"svc"+i,name:"Business service "+i}));
 const dependencies=rows(200,i=>({serviceId:services[next(services.length)].id,applicationId:applications[next(applications.length)].id}));
 const incidents=rows(250,i=>({id:"inc"+i,serverId:servers[next(servers.length)].id,status:["open","closed","pending"][next(3)],priority:1+next(4),description:"Investigation "+i+" — "+["timeout","disk pressure","authentication failure"][next(3)],detail:i%7===0?{retry:true,notes:null}:null}));
 const changes=rows(50,i=>({id:"chg"+i,serverId:servers[next(servers.length)].id,minute:next(1440)}));
 const events=rows(1000,i=>({id:"evt"+i,serverId:servers[next(servers.length)].id,minute:next(1440),severity:next(5),message:"Monitoring event "+i}));
 return {servers,applications,services,dependencies,incidents,changes,events};
}
export function investigate(data,serverId){
 const apps=new Set(data.applications.filter(a=>a.serverId===serverId).map(a=>a.id));
 return {services:[...new Set(data.dependencies.filter(d=>apps.has(d.applicationId)).map(d=>d.serviceId))].sort(),incidents:data.incidents.filter(i=>i.serverId===serverId&&i.status!=="closed").map(i=>i.id).sort()};
}
