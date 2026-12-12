// Task-specific retrieval: same information for both encodings, no answer computation.
export function retrieveInvestigation(data,serverId){
 const applications=data.applications.filter(a=>a.serverId===serverId);
 const ids=new Set(applications.map(a=>a.id));
 const dependencies=data.dependencies.filter(d=>ids.has(d.applicationId));
 const serviceIds=new Set(dependencies.map(d=>d.serviceId));
 return {servers:data.servers.filter(s=>s.id===serverId),applications,services:data.services.filter(s=>serviceIds.has(s.id)),dependencies,incidents:data.incidents.filter(i=>i.serverId===serverId)};
}
