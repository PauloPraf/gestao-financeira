import { spawn } from 'node:child_process';
import { rm } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';

const port = 9225;
const profile = '/tmp/gestao-metas-profile';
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
async function evaluate(expression) { const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text || 'Falha no teste'); return r.result?.value; }
await cdp('Runtime.enable');
await evaluate(`new Promise(resolve => { const check = () => document.getElementById('login-password') ? resolve(true) : setTimeout(check, 100); check(); })`);
await evaluate(`(() => { const field = document.getElementById('login-password'); field.value = 'Almeida@131208'; field.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('button[onclick="tentarLogin()"]')?.click(); })()`);
await evaluate(`new Promise(resolve => { const check = () => document.getElementById('app-wrapper') && !document.getElementById('app-wrapper').classList.contains('hidden') ? resolve(true) : setTimeout(check, 100); check(); })`);
const result = await evaluate(`(() => { switchTab('metas'); document.getElementById('meta-nome').value = 'Férias'; document.getElementById('meta-alvo').value = '5000'; document.getElementById('meta-guardado').value = '1000'; document.getElementById('meta-prazo').value = '2027-01-15'; adicionarMeta(); const id = metas[0].id; document.getElementById('aporte-' + id).value = '500'; adicionarAporteMeta(id); const card = document.querySelector('.meta-card'); return { quantidade: metas.length, nome: metas[0].nome, guardado: obterValorGuardadoMeta(metas[0]), restante: (metas[0].alvo - obterValorGuardadoMeta(metas[0])) === 3500, progresso: card?.innerText.includes('30%'), status: card?.innerText.includes('Em andamento'), persistido: JSON.parse(localStorage.getItem('fin_metas_v1')).length === 1 }; })()`);
await cdp('Page.enable');
await cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
const extrato = await evaluate(`(() => { switchTab('metas'); abrirExtratoAportesMeta(metas[0].id); const modal = document.getElementById('modal-extrato-aportes'); return { aberto: Boolean(modal), titulo: modal?.querySelector('#titulo-extrato-aportes')?.innerText || '', linhas: modal?.querySelectorAll('tbody tr').length || 0, temData: modal?.innerText.includes(formatarDataAporteMeta(metas[0].aportes[0].data)), temValor: modal?.innerText.includes(formatarMoedaMeta(metas[0].aportes[0].valor)) }; })()`);
if (!extrato || !extrato.aberto || extrato.linhas !== 2 || !extrato.temData || !extrato.temValor) throw new Error(`Extrato inesperado: ${JSON.stringify(extrato)}`);
const extratoShot = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
await (await import('node:fs/promises')).writeFile('/tmp/gestao-extrato-aportes.png', Buffer.from(extratoShot.data, 'base64'));
await evaluate(`fecharExtratoAportesMeta()`);
for (const [tab, output] of [['config', '/tmp/gestao-config-clean.png'], ['lancamentos', '/tmp/gestao-lancamentos-clean.png'], ['metas', '/tmp/gestao-metas-clean.png'], ['dashboard', '/tmp/gestao-dashboard-clean.png']]) {
  await evaluate(`switchTab('${tab}'); new Promise(resolve => setTimeout(resolve, 350))`);
  const shot = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  await (await import('node:fs/promises')).writeFile(output, Buffer.from(shot.data, 'base64'));
}
if (!result || result.quantidade !== 1 || result.nome !== 'Férias' || result.guardado !== 1500 || !result.progresso || !result.restante || !result.status || !result.persistido) throw new Error(`Resultado inesperado: ${JSON.stringify(result)}`);
console.log(JSON.stringify(result));
ws.close(); cleanup();
