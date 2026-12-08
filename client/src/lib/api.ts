/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
export async function api<T=any>(path:string,options:RequestInit={}):Promise<T>{
 const headers = new Headers(options.headers); if(options.body&&!headers.has('Content-Type')) headers.set('Content-Type','application/json');
 const token=sessionStorage.getItem('mt-token'); if(token) headers.set('Authorization','Bearer '+token);
 const response=await fetch('/api/v1'+path,{...options,headers,credentials:'include'});
 const type=response.headers.get('Content-Type')||'';const data=type.includes('json')?await response.json():await response.text();
 if(!response.ok)throw new Error(data?.error?.message||data?.message||`Request failed (${response.status})`);
 return data as T;
}
export const post=<T=any>(path:string,data:unknown)=>api<T>(path,{method:'POST',body:JSON.stringify(data)});
export function money(value:number|undefined){return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format((value||0)/100)}
