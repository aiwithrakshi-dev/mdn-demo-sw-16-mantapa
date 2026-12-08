/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import fs from 'node:fs';
import path from 'node:path';
const roots=['client/src','server/mantapa','shared'];const missing=[];const walk=p=>{for(const entry of fs.readdirSync(p,{withFileTypes:true})){const file=path.join(p,entry.name);if(entry.isDirectory())walk(file);else if(/\.(tsx?|css|js)$/.test(file)&&!fs.readFileSync(file,'utf8').includes('Design & developed by mydesignnexus'))missing.push(file)}};roots.forEach(walk);if(missing.length){console.error('Missing source credits:',missing);process.exit(1)}console.log('Source credit headers present in all audited application sources. Visible-route and film watermark checks are separate.');
