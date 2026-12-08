/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import fs from 'node:fs/promises';
const root='http://localhost:3000/api/v1', rows=[];
async function call(path,token,body,extra={}) { const response=await fetch(root+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...extra},body:body?JSON.stringify(body):undefined});return {status:response.status,data:await response.json()}; }
function check(name,passed,details={}){rows.push({name,passed,...details});console.log(`${passed?'PASS':'FAIL'} ${name}`);}
async function login(email){const r=await call('/auth/login',null,{email,password:'Demo@12345'});if(r.status!==200)throw Error('Login failed '+email);return r.data.token;}
try {
 const owner=await login('owner@kavericonvention.demo'), vendor=await login('orders@annapurnacaterers.demo'), other=await login('owner@gokulamantapa.demo'), accountant=await login('accounts@kavericonvention.demo');
 const path='/calendar?from=2028-05-01&to=2028-05-31';
 const complete=await call(path,owner);check('complete scoped month',complete.status===200&&complete.data.complete&&complete.data.knownDates?.length===31,{status:complete.status});
 check('calendar response contains no family identities',!/(customerName|customer_name|phone|holderStage|portalToken|enquiryId)/.test(JSON.stringify(complete.data)));
 const v=await call(path,vendor);check('vendor full-venue calendar denied',v.status===403,{status:v.status});
 const g=await call(path,other);const ids=new Set((complete.data.halls||[]).map(h=>h.id));check('other venue hall IDs disjoint',g.status===200&&(g.data.halls||[]).every(h=>!ids.has(h.id)),{status:g.status});
 for(const [name,p] of [['invalid day','/calendar?from=2026-02-30&to=2026-03-02'],['reversed range','/calendar?from=2026-12-04&to=2026-01-01'],['oversized range','/calendar?from=2026-01-01&to=2028-01-01']]) {const r=await call(p,owner);check(name+' refused',r.status===400,{status:r.status});}
 const wrong=await call('/auth/step-up',accountant,{currentPassword:'not-the-password1',action:'payments.verify'});check('incorrect step-up password denied',wrong.status===401,{status:wrong.status});
 const alive=await call('/auth/me',accountant);check('incorrect proof password does not revoke valid session',alive.status===200,{status:alive.status});
 const p=await call('/auth/step-up',accountant,{currentPassword:'Demo@12345',action:'documents.issue'});check('correct action proof issued',p.status===200&&p.data.action==='documents.issue',{status:p.status});
 const fixture=JSON.parse(await fs.readFile('docs/FLOW_AUDIT.json','utf8')).fixtures;
 const wrongAction=await call('/payments/'+fixture.paymentId+'/verify',accountant,{}, {'X-Step-Up-Token':p.data.token});check('wrong-action proof refused before mutation',wrongAction.status===428,{status:wrongAction.status});
 const wrongSession=await call('/documents/issue',owner,{type:'receipt_voucher',paymentId:fixture.paymentId},{'X-Step-Up-Token':p.data.token,'Idempotency-Key':'denied-cross-session-proof'});check('other-session proof refused before mutation',wrongSession.status===428,{status:wrongSession.status});
 for(const token of [owner,vendor,other,accountant])await call('/auth/logout',token,{});
} catch(error){check('audit completes',false,{error:error.message});}
await fs.writeFile('docs/SECURITY_CALENDAR_AUDIT.json',JSON.stringify({measuredAt:new Date().toISOString(),scope:'Focused live range/role/step-up negatives. Only sign-ins, proof creation and logouts write auth records; no financial or booking mutations.',rows},null,2)+'\n');if(rows.some(r=>!r.passed))process.exitCode=1;
