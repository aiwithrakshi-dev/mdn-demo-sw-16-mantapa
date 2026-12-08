/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import {chromium} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs/promises';
const root='http://localhost:3000';
const preview='https://8328-iz00pby1ltjpdzsrb7urf-cc969db4.sg2.manus.computer';
await fs.mkdir('docs/screenshots',{recursive:true});
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
const findings=[];const errors=[];
for(const dark of [false,true]){for(const [width,height] of [[360,740],[390,844],[768,1024],[1024,768],[1280,800],[1440,900],[1920,1080]]){const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/manus-storage/**',async route=>{const r=await page.request.get(preview+new URL(route.request().url()).pathname);await route.fulfill({response:r})});
 await page.goto(root,{waitUntil:'networkidle'});await page.evaluate(d=>document.documentElement.classList.toggle('dark',d),dark);await page.screenshot({path:`docs/screenshots/landing-${width}-${dark?'dark':'light'}.png`,fullPage:true});
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();findings.push({route:'/',width,dark,overflow,violations:axe.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)}))});await context.close();}}
const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});await page.route('**/manus-storage/**',async route=>{const r=await page.request.get(preview+new URL(route.request().url()).pathname);await route.fulfill({response:r})});await page.goto(root,{waitUntil:'networkidle'});for(const section of ['.hero','#film','#contact'])await page.locator(section).screenshot({path:`docs/screenshots/${section.replace(/[.#]/g,'')}.png`});
await page.goto(root+'/login',{waitUntil:'networkidle'});await page.getByRole('button',{name:'Owner',exact:true}).click();await page.screenshot({path:'docs/screenshots/login.png',fullPage:true});
await fs.writeFile('docs/PUBLIC_AUDIT.json',JSON.stringify({findings,errors},null,2));console.log(JSON.stringify({screens:findings.length,overflow:findings.filter(f=>f.overflow),axe:findings.map(f=>({width:f.width,dark:f.dark,ids:f.violations.map(v=>v.id)})),errors},null,2));await browser.close();
