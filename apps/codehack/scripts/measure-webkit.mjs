// Runs the prototype's measurement in WebKit. With "nojit" it behaves like the slow iPhone.

import { webkit } from '../node_modules/@playwright/test/index.mjs';
const env = { ...process.env };
if (process.argv[2] === 'nojit') for (const p of ['', '__XPC_']) env[`${p}JSC_useJIT`] = 'false';
const b = await webkit.launch({ env });
const p = await b.newPage();
await p.goto('http://localhost:4173/prototype.html');
await p.locator('#measure:enabled').waitFor({ timeout: 90000 });
console.log(process.argv[2] ?? 'jit', 'page:', await p.locator('#status').textContent());
await p.locator('#measure').click();
await p.locator('#status', { hasText: 'Messung fertig' }).waitFor({ timeout: 170000 });
console.log((await p.locator('#output').textContent()).replace(/\s+/g, ''));
await b.close();
