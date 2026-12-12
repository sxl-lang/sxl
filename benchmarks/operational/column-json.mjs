import {isDeepStrictEqual} from "node:util";
export function columnEncode(data){
 return JSON.stringify(Object.fromEntries(Object.entries(data).map(([k,v])=>{
 const columns=Object.keys(v[0]??{});
 return [k,v.every(r=>isDeepStrictEqual(Object.keys(r),columns))?{columns,rows:v.map(r=>columns.map(c=>r[c]))}:{records:v}];
 })));
}
export function columnDecode(text){
 return Object.fromEntries(Object.entries(JSON.parse(text)).map(([k,v])=>[k,v.records??v.rows.map(r=>Object.fromEntries(v.columns.map((c,i)=>[c,r[i]])))]));
}
