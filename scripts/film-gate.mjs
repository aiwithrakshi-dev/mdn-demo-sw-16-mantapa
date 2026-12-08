/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import fs from 'node:fs/promises';
import { spawn } from 'node:child_process';
const state = JSON.parse(await fs.readFile(new URL('../docs/acceptance-state.json', import.meta.url), 'utf8'));
if (state.uiAccepted !== true || state.featureAccepted !== true) {
  console.error('Film production is blocked: the required UI and feature audits have not passed. See docs/CURRENT_GATES.md.');
  process.exit(1);
}
const child = spawn(process.execPath, ['film/render.mjs', ...process.argv.slice(2)], { stdio: 'inherit' });
child.on('exit', code => process.exit(code ?? 1));
