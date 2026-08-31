import { spawn } from 'node:child_process';
import { writeFile, rm } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';

const port = 9225;
const profile = '/tmp/gestao-pdf-render-profile';
await rm(profile, { recursive: true, force: true });
const chrome = spawn('chromium', ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', `--user-data-dir=${profile}`, `--remote-debugging-port=${port}`, '--window-size=1280,900', 'file:///tmp/extrato-amostra.html'], { stdio: 'ignore' });
const cleanup = () => chrome.kill('SIGTERM');
process.on('exit', cleanup);
async function json(url) { return (await fetch(url)).json(); }
let target;
for (let i = 0; i < 40 && !target; i++) { try { target = (await json(`http://127.0.0.1:${port}/json`)).find(t => t.type === 'page' && t.webSocketDebuggerUrl); } catch {} await wait(250); }
if (!target) throw new Error('Navegador não iniciou');
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
let seq = 0; const pending = new Map();
ws.onmessage = event => { const m = JSON.parse(event.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); } };
function cdp(method, params = {}) { const id = ++seq; ws.send(JSON.stringify({ id, method, params })); return new Promise((resolve, reject) => pending.set(id, { resolve, reject })); }
await cdp('Page.enable');
await cdp('Emulation.setEmulatedMedia', { media: 'print' });
await wait(500);
const pdf = await cdp('Page.printToPDF', { printBackground: true, preferCSSPageSize: true, displayHeaderFooter: false });
await writeFile('/home/ubuntu/gestao-financeira-extrato-amostra.pdf', Buffer.from(pdf.data, 'base64'));
console.log(`PDF_BYTES=${Buffer.byteLength(pdf.data, 'base64')}`);
ws.close(); cleanup();
