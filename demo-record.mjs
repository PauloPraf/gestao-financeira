import { spawn } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';

const outDir = '/tmp/gestao-demo-frames';
const videoOut = '/home/ubuntu/gestao-financeira-demo.mp4';
const profile = '/tmp/gestao-demo-cdp-profile';
const displayPort = 9223;
const pageUrl = 'http://127.0.0.1:3000/sistema-original.html';

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });
await rm(profile, { recursive: true, force: true });

const chrome = spawn('chromium', [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
  '--disable-extensions', `--user-data-dir=${profile}`, `--remote-debugging-port=${displayPort}`,
  '--window-size=1280,900', pageUrl,
], { stdio: ['ignore', 'ignore', 'ignore'] });

let closed = false;
const cleanup = () => { if (!closed) { closed = true; chrome.kill('SIGTERM'); } };
process.on('exit', cleanup);
process.on('SIGINT', () => { cleanup(); process.exit(1); });

async function json(url) {
  const response = await fetch(url);
  return response.json();
}
async function waitForTarget() {
  for (let i = 0; i < 40; i++) {
    try {
      const targets = await json(`http://127.0.0.1:${displayPort}/json`);
      const page = targets.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await wait(250);
  }
  throw new Error('Não foi possível conectar ao navegador de demonstração.');
}

const ws = new WebSocket(await waitForTarget());
await new Promise((resolve, reject) => { ws.addEventListener('open', resolve); ws.addEventListener('error', reject); });
let seq = 0;
const pending = new Map();
ws.addEventListener('message', event => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
  }
});
function cdp(method, params = {}) {
  const id = ++seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}
async function evaluate(expression) {
  const result = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || 'Erro no roteiro');
  return result.result?.value;
}
async function waitForExpression(expression, timeout = 10000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (await evaluate(expression)) return;
    await wait(250);
  }
  throw new Error(`Tempo esgotado aguardando: ${expression}`);
}
async function snap(name, seconds = 3) {
  await wait(seconds * 1000);
  const shot = await cdp('Page.captureScreenshot', { format: 'png', fromSurface: true });
  await writeFile(`${outDir}/${String(frames++).padStart(3, '0')}-${name}.png`, Buffer.from(shot.data, 'base64'));
}
async function click(selector) {
  await evaluate(`document.querySelector(${JSON.stringify(selector)})?.click()`);
  await wait(700);
}
async function setValue(id, value, event = 'input') {
  await evaluate(`(() => { const el = document.getElementById(${JSON.stringify(id)}); if (!el) throw new Error('Campo ausente: ${id}'); el.value = ${JSON.stringify(value)}; el.dispatchEvent(new Event(${JSON.stringify(event)}, { bubbles: true })); })()`);
}
async function setSelect(id, value) {
  await setValue(id, value, 'change');
}
async function fillLaunch({ date, type, category, description, form, term, installments, value, obs, previewName }) {
  await click('#tab-lancamentos');
  await setValue('lan-data', date, 'change');
  await setSelect('lan-tipo', type);
  await setSelect('lan-categoria', category);
  await setValue('lan-descricao', description);
  await setSelect('lan-forma', form);
  await setSelect('lan-prazo-tipo', term);
  if (installments) await setValue('lan-parcelas', installments);
  await setValue('lan-valor', value);
  await setValue('lan-obs', obs);
  if (previewName) await snap(previewName, 3);
  await click('button[onclick="salvarLancamento()"]');
  await wait(1200);
}
let frames = 0;

try {
  await cdp('Page.enable');
  await cdp('Runtime.enable');
  await waitForExpression(`document.readyState === 'complete' && !!document.getElementById('login-screen')`);
  await snap('01-login', 5);

  await setValue('login-password', 'Almeida@131208');
  await click('button[onclick="tentarLogin()"]');
  await waitForExpression(`document.getElementById('app-wrapper') && !document.getElementById('app-wrapper').classList.contains('hidden')`);
  await snap('02-acesso-autorizado', 4);

  await click('#tab-config');
  await snap('03-configuracoes-iniciais', 1.5);
  await setValue('cfg-saldo-inicial', '5000.00');
  await setValue('cfg-data-inicial', '2026-06-01', 'change');
  await setValue('cfg-santander-inicio', '7');
  await setValue('cfg-santander-fim', '6');
  await setValue('cfg-santander-vencimento', '12');
  await setValue('cfg-bradesco-inicio', '10');
  await setValue('cfg-bradesco-fim', '9');
  await setValue('cfg-bradesco-vencimento', '15');
  await click('button[onclick="salvarConfiguracoes()"]');
  await snap('04-saldo-e-cartoes-configurados', 1.5);

  const categories = await evaluate(`Array.from(document.querySelectorAll('#lan-categoria option')).map(o => o.value).filter(Boolean)`);
  const category = categories?.includes('Alimentação') ? 'Alimentação' : categories?.[0] || 'Outros';
  await fillLaunch({ date: '2026-06-05', type: 'Receita', category, description: 'Receita demonstrativa', form: 'PIX', term: 'A Vista', value: '6500.00', obs: 'Apresentação para a família', previewName: '05-receita-preenchida' });
  await snap('05-receita-lancada', 1.5);
  await fillLaunch({ date: '2026-06-08', type: 'Despesa', category, description: 'Despesa à vista demonstrativa', form: 'PIX', term: 'A Vista', value: '420.00', obs: 'Compra do mês', previewName: '06-despesa-a-vista-preenchida' });
  await snap('06-despesa-a-vista', 1.5);
  await fillLaunch({ date: '2026-07-12', type: 'Despesa', category, description: 'Despesa parcelada demonstrativa', form: 'Cartão de Crédito - Santander', term: 'A Prazo', installments: '4', value: '1600.00', obs: 'Parcelamento em quatro vezes', previewName: '07-despesa-parcelada-preenchida' });
  await snap('08-despesa-parcelada-salva', 3);

  await click('#tab-dashboard');
  await evaluate('window.scrollTo({ top: 0, behavior: "instant" })');
  await snap('09-dashboard-visao-geral', 4);
  await evaluate('window.scrollTo({ top: 500, behavior: "instant" })');
  await snap('10-dashboard-projecoes', 3);
  await evaluate(`(() => { const c = document.getElementById('chart-projecao-despesas'); const r = c.getBoundingClientRect(); c.dispatchEvent(new MouseEvent('click', { bubbles:true, clientX:r.left+r.width*.25, clientY:r.top+r.height*.5 })); })()`);
  await snap('11-clique-grafico-primeiro-mes', 4);
  await evaluate(`(() => { const c = document.getElementById('chart-projecao-receitas'); const r = c.getBoundingClientRect(); c.dispatchEvent(new MouseEvent('click', { bubbles:true, clientX:r.left+r.width*.65, clientY:r.top+r.height*.5 })); })()`);
  await snap('12-clique-grafico-outro-mes', 4);
  await evaluate('window.scrollTo({ top: 1050, behavior: "instant" })');
  await snap('13-graficos-detalhados', 4);

  ws.close();
  cleanup();
  console.log(`FRAMES=${outDir}`);
} catch (error) {
  console.error(error.stack || error.message);
  ws.close();
  cleanup();
  process.exitCode = 1;
}
