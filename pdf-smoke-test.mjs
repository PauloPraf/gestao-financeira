import { spawn } from 'node:child_process';
import { writeFile, rm } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';

const port = 9224;
const profile = '/tmp/gestao-pdf-profile';
await rm(profile, { recursive: true, force: true });
const chrome = spawn('chromium', ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', `--user-data-dir=${profile}`, `--remote-debugging-port=${port}`, '--window-size=1280,900', 'http://127.0.0.1:3000/sistema-original.html'], { stdio: 'ignore' });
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
async function evaluate(expression) { const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text || 'Falha ao executar teste'); return r.result?.value; }
await cdp('Runtime.enable');
await evaluate(`new Promise(resolve => { const check = () => document.getElementById('exp-data-inicio') ? resolve(true) : setTimeout(check, 100); check(); })`);
const html = await evaluate(`(() => {
  let output = '';
  const fake = { document: { write: value => { output += value; }, close: () => {} } };
  window.open = () => fake;
  document.getElementById('exp-data-inicio').value = '2026-06-01';
  document.getElementById('exp-data-fim').value = '2026-07-31';
  document.getElementById('exp-tipo').value = 'Todos';
  gerarPDFRelatorio();
  return output;
})()`);
if (!html || !html.includes('Registros do período') || !html.includes('Movimentações registradas')) throw new Error('O HTML do extrato não foi gerado corretamente');
await writeFile('/tmp/extrato-amostra.html', html);
console.log(`EXTRATO_HTML=${html.length}`);
ws.close(); cleanup();
