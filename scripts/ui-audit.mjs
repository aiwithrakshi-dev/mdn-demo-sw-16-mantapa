/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs/promises';
const root = 'http://localhost:3000';
const preview = process.env.PREVIEW_ORIGIN;
const sizes = [[360,740],[390,844],[768,1024],[1024,768],[1280,800],[1440,900],[1920,1080]];
const allRoutes = [['today','/app'],['calendar','/app/calendar'],['enquiries','/app/enquiries'],['holds','/app/holds'],['quotes','/app/quotes'],['bookings','/app/bookings'],['payments','/app/payments'],['documents','/app/documents'],['vendors','/app/vendors'],['inbox','/app/inbox'],['reports','/app/reports'],['settings','/app/settings'],['activity','/app/activity'],['about','/app/about'],['design-system','/app/design-system'],['family','/p/demo-family'],['venue','/v/kaveri-convention-centre-demo']];
const routes = process.env.UI_ROUTES ? allRoutes.filter(([id])=>process.env.UI_ROUTES.split(',').includes(id)) : allRoutes;
const reportPath = process.env.UI_REPORT || 'docs/UI_MATRIX.json';
const captureDirectory = process.env.UI_CAPTURE_DIR || 'docs/screenshots/final-routes';
const login = await fetch(root+'/api/v1/auth/login', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({email:'owner@kavericonvention.demo',password:'Demo@12345'}) });
const owner = await login.json(); if(!login.ok) throw Error('Owner login failed');
const browser = await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
const findings = []; const fatal = [];
await fs.mkdir(captureDirectory, {recursive:true});
async function capture(width,height,dark) {
 const context = await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
 await context.addInitScript(({token,dark})=>{sessionStorage.setItem('mt-token',token);localStorage.setItem('mt-theme',dark?'dark':'light');},{token:owner.token,dark});
 const page = await context.newPage(); const errors=[]; page.on('pageerror',e=>errors.push(e.message));
 if(preview) await page.route('**/manus-storage/**',async route=>{const response=await page.request.get(preview+new URL(route.request().url()).pathname);await route.fulfill({response});});
 try {
  await page.goto(root+'/app',{waitUntil:'domcontentloaded',timeout:60000});
  await page.locator('.ws-page-header h1').waitFor({timeout:60000});
  for(const [id,path] of routes) {
   if(path.startsWith('/app')) await page.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'));},path);
   else await page.goto(root+path,{waitUntil:'domcontentloaded',timeout:60000});
   const heading=page.locator('.ws-page-header h1,.portal-heading h1,.public-hero h1').first();
   let settled=true; await heading.waitFor({timeout:60000}).catch(()=>settled=false);
   await page.waitForTimeout(650);
   await page.evaluate(dark=>document.documentElement.classList.toggle('dark',dark),dark);
   const screenshot=`${captureDirectory}/${id}-${width}-${dark?'dark':'light'}.png`;
   await page.screenshot({path:screenshot,fullPage:true});
   const layout=await page.evaluate(()=>{
    const visible=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
    const controls=[...document.querySelectorAll('button,a,input,select,textarea')].filter(visible);
    const shortTargets=controls.filter(e=>{const b=e.getBoundingClientRect();return innerWidth<=390&&(b.width<44||b.height<44)&&!e.closest('.ws-sidebar:not(.is-open)');}).map(e=>({text:(e.getAttribute('aria-label')||e.textContent||'').trim().slice(0,90),tag:e.tagName}));
    return {overflow:document.documentElement.scrollWidth>innerWidth,heading:[...document.querySelectorAll('h1')].map(e=>e.textContent),credit:document.body.innerText.includes('mydesignnexus'),bodyPresent:Boolean(document.querySelector('.ws-page-header h1,.portal-heading h1,.public-hero h1')),shortTargets,placeholder:document.body.innerText.includes('ready for server data')};
   });
   const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
   findings.push({id,path,width,height,dark,settled,screenshot,...layout,errors:[...errors],violations:axe.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))});
  }
  console.log(`Captured ${routes.length} populated routes at ${width} × ${height} ${dark?'dark':'light'}`);
 } catch(error) {fatal.push({width,height,dark,error:error.message});console.log('Capture blocked:',width,dark,error.message);}
 finally {await context.close();}
}
// A single deterministic batch; three independent browser contexts, no mock data or destructive writes.
const combinations=sizes.flatMap(([width,height])=>[false,true].map(dark=>({width,height,dark})));let next=0;
await Promise.all(Array.from({length:3},async()=>{while(next<combinations.length){const item=combinations[next++];await capture(item.width,item.height,item.dark);}}));
await browser.close(); await fetch(root+'/api/v1/auth/logout',{method:'POST',headers:{Authorization:'Bearer '+owner.token}});
const report={measuredAt:new Date().toISOString(),scope:`${routes.length} populated routes × seven viewports × light/dark; owner staff role and demo family/public. Not all states/roles/manual/performance acceptance.`,findings,fatal};
await fs.writeFile(reportPath,JSON.stringify(report,null,2)+'\n');
const issues=findings.filter(f=>!f.settled||!f.bodyPresent||f.overflow||!f.credit||f.placeholder||f.violations.length||f.errors.length);
console.log(JSON.stringify({captures:findings.length,fatal,issueCount:issues.length,issues:issues.map(f=>({id:f.id,width:f.width,dark:f.dark,overflow:f.overflow,bodyPresent:f.bodyPresent,violations:f.violations.map(v=>v.id),errors:f.errors}))},null,2));
if(fatal.length||issues.length)process.exitCode=1;
