// Restrict on request parameters only. Do not precompute the answer or remove distractors.
export function retrieveFleetTriage(data,{region,start,end}){
 const servers=data.servers.filter(server=>server.region===region);
 const ids=new Set(servers.map(server=>server.id));
 return {
  servers,
  changes:data.changes.filter(change=>ids.has(change.serverId)&&change.minute>=start&&change.minute<end),
  incidents:data.incidents.filter(incident=>ids.has(incident.serverId)),
 };
}

function indexIds(rows,include){
 const ids=new Map();
 for(const row of rows){
  if(!include(row))continue;
  if(!ids.has(row.serverId))ids.set(row.serverId,[]);
  ids.get(row.serverId).push(row.id);
 }
 return ids;
}

export function fleetTriage(data,{region,start,end}){
 const changes=indexIds(data.changes,change=>change.minute>=start&&change.minute<end);
 const incidents=indexIds(data.incidents,incident=>
  (incident.status==="open"||incident.status==="pending")&&incident.priority<=2);
 return data.servers
  .filter(server=>server.region===region&&server.active&&changes.has(server.id)&&incidents.has(server.id))
  .map(server=>({serverId:server.id,changes:[...changes.get(server.id)].sort(),incidents:[...incidents.get(server.id)].sort()}))
  .sort((a,b)=>a.serverId<b.serverId?-1:a.serverId>b.serverId?1:0);
}
