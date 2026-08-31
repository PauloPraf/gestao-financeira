import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';

const port = 9224;
const profile = await mkdtemp(join(tmpdir(), 'gestao-charts-'));
const chrome = spawn('chromium', [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
  `--user-data-dir=${profile}`, `--remote-debugging-port=${port}`, '--window-size=1280,900',
  'http://127.0.0.1:3000/sistema-original.html'
], { stdio: 'ignore' });
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const cleanup = async () => { chrome.kill('SIGTERM'); await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); };
process.on('exit', () => chrome.kill('SIGTERM'));
async function json(url) { return (await fetch(url)).json(); }
let target;
for (let i = 0; i < 40 && !target; i++) {
  try { target = (await json(`http://127.0.0.1:${port}/json`)).find(t => t.type === 'page' && t.webSocketDebuggerUrl); } catch {}
  await wait(250);
}
if (!target) throw new Error('Navegador não iniciou');
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
let seq = 0;
const pending = new Map();
ws.onmessage = event => {
  const message = JSON.parse(event.data);
  if (!message.id || !pending.has(message.id)) return;
  const current = pending.get(message.id);
  pending.delete(message.id);
  message.error ? current.reject(new Error(message.error.message)) : current.resolve(message.result);
};
function cdp(method, params = {}) {
  const id = ++seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}
async function evaluate(expression) {
  const result = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text || 'Falha no teste');
  return result.result?.value;
}

await cdp('Runtime.enable');
await evaluate(`new Promise(resolve => { const check = () => document.getElementById('login-password') ? resolve(true) : setTimeout(check, 50); check(); })`);
await evaluate(`(() => { const input = document.getElementById('login-password'); input.value = '131208'; input.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('button[onclick="tentarLogin()"]')?.click(); })()`);
await evaluate(`new Promise(resolve => { const check = () => document.getElementById('app-wrapper') && !document.getElementById('app-wrapper').classList.contains('hidden') ? resolve(true) : setTimeout(check, 50); check(); })`);
await evaluate(`new Promise(resolve => setTimeout(resolve, 700))`);

const result = await evaluate(`(() => {
  const charts = id => Chart.getChart(document.getElementById(id));
  const loginCard = document.querySelector('.login-card');
  const loginTitle = document.querySelector('#login-form-container h2')?.textContent?.trim() || '';
  const fluxo = charts('chart-fluxo-mensal');
  const categorias = charts('chart-despesas-categoria');
  const formas = charts('chart-formas-pagamento');
  const faturas = charts('chart-faturas-cartao');
  const juros = charts('chart-juros-instituicao');
  const categoryLabels = categorias?.data.labels || [];
  const paymentLabels = formas?.data.labels || [];
  const interestData = juros?.data.datasets[0]?.data || [];
  const categoriaLegendDisplay = categorias?.options.plugins.legend.display;
  const formasLegendDisplay = formas?.options.plugins.legend.display;
  return {
    categoryLabels,
    paymentLabels,
    hasFlowChart: Boolean(fluxo),
    flowType: fluxo?.config.type,
    flowDatasetLabels: fluxo?.data.datasets.map(dataset => dataset.label) || [],
    categoryType: categorias?.config.type,
    categoryIndexAxis: categorias?.options.indexAxis,
    paymentType: formas?.config.type,
    paymentIndexAxis: formas?.options.indexAxis,
    cardChartType: faturas?.config.type,
    categoryLegendDisplay: categoriaLegendDisplay,
    formasLegendDisplay,
    interestDatasetLabel: juros?.data.datasets[0]?.label,
    interestData,
    jurosEmJunho: interestData[5],
    hasInterestChart: Boolean(juros),
    canvasCount: document.querySelectorAll('#pane-dashboard canvas').length,
    loginTitle,
    loginHasEditorialLockup: Boolean(document.querySelector('.login-brand-lockup')),
    loginCardBackground: getComputedStyle(loginCard || document.body).backgroundColor,
    interestAxisMin: juros?.options.scales.y.min,
    interestAxisType: juros?.config.type
  };
})()`);

const invalidRevenueCategories = result.categoryLabels.some(label => ['SALÁRIO', 'FREELANCER', 'INVESTIMENTO'].includes(label));
const invalidRevenueForms = result.paymentLabels.includes('TRANSFERÊNCIA');
if (invalidRevenueCategories || invalidRevenueForms) throw new Error(`Receitas encontradas nos gráficos de despesas: ${JSON.stringify(result)}`);
if (result.categoryLegendDisplay !== false || result.formasLegendDisplay !== false) {
  throw new Error(`Legendas internas inesperadas nos gráficos de distribuição: ${JSON.stringify(result)}`);
}
if (!result.hasFlowChart || result.flowType !== 'bar' || result.categoryType !== 'bar' || result.categoryIndexAxis !== 'y' || result.paymentType !== 'bar' || result.paymentIndexAxis !== 'y' || result.cardChartType !== 'line' || result.interestDatasetLabel !== 'CUSTO DE JUROS') {
  throw new Error(`Estrutura de gráficos inesperada: ${JSON.stringify(result)}`);
}
if (result.jurosEmJunho !== 120 || !result.hasInterestChart || result.canvasCount !== 6 || result.interestAxisMin !== 0 || result.interestAxisType !== 'line') {
  throw new Error(`Custo de juros ou estrutura inesperada: ${JSON.stringify(result)}`);
}
const alertTest = await evaluate(`(() => {
  const originalVencimento = configuracoes.santander.vencimento;
  const originalAno = anoSelecionadoDashboard;
  const hoje = new Date();
  const dataHoje = [hoje.getFullYear(), String(hoje.getMonth() + 1).padStart(2, '0'), String(hoje.getDate()).padStart(2, '0')].join('-');
  const dataAmanha = new Date(hoje);
  dataAmanha.setDate(dataAmanha.getDate() + 1);
  const amanha = dataAmanha.getDate();
  const testeId = 88888;
  anoSelecionadoDashboard = String(hoje.getFullYear());
  configuracoes.santander.vencimento = amanha;
  lancamentos.push({ id: testeId, data: dataHoje, tipo: 'Despesa', categoria: 'Outros', descricao: 'Teste alerta fatura', valor: 321.45, forma: 'Cartão de Crédito - Santander', parcelas: 1 });
  reconstruirGraficos();
  const painel = document.getElementById('alerta-fatura-dashboard');
  const visible = !painel.classList.contains('hidden');
  const text = painel.textContent || '';
  lancamentos.pop();
  configuracoes.santander.vencimento = originalVencimento;
  anoSelecionadoDashboard = originalAno;
  reconstruirGraficos();
  const hiddenAfterCleanup = document.getElementById('alerta-fatura-dashboard').classList.contains('hidden');
  return { visible, mentionsCard: /SANTANDER/i.test(text), mentionsValue: /601/.test(text), mentionsDue: /VENCE|AMANHÃ/i.test(text), hiddenAfterCleanup };
})();`);
if (!alertTest.visible || !alertTest.mentionsCard || !alertTest.mentionsValue || !alertTest.mentionsDue || !alertTest.hiddenAfterCleanup) {
  throw new Error(`Alerta de fatura inesperado: ${JSON.stringify(alertTest)}`);
}
await evaluate(`(() => {
  const hoje = new Date();
  const dataHoje = [hoje.getFullYear(), String(hoje.getMonth() + 1).padStart(2, '0'), String(hoje.getDate()).padStart(2, '0')].join('-');
  const amanha = new Date(hoje);
  amanha.setDate(amanha.getDate() + 1);
  window.__alertScreenshotBackup = { vencimento: configuracoes.santander.vencimento, ano: anoSelecionadoDashboard };
  configuracoes.santander.vencimento = amanha.getDate();
  anoSelecionadoDashboard = String(hoje.getFullYear());
  lancamentos.push({ id: 77777, data: dataHoje, tipo: 'Despesa', categoria: 'Outros', descricao: 'Captura alerta', valor: 321.45, forma: 'Cartão de Crédito - Santander', parcelas: 1 });
  reconstruirGraficos();
})()`);
const alertScreenshot = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
await writeFile('/tmp/gestao-fatura-alerta.png', Buffer.from(alertScreenshot.data, 'base64'));
await evaluate(`(() => {
  lancamentos = lancamentos.filter(item => item.id !== 77777);
  configuracoes.santander.vencimento = window.__alertScreenshotBackup.vencimento;
  anoSelecionadoDashboard = window.__alertScreenshotBackup.ano;
  delete window.__alertScreenshotBackup;
  reconstruirGraficos();
})()`);

const signedInterest = await evaluate(`(() => {
  lancamentos.push({ id: 99999, data: '2026-07-10', tipo: 'Despesa', categoria: 'Outros', descricao: 'Teste de sinal', valor: 100, forma: 'PIX', isPixCreditoDespesa: true, cred_cartao: 'Santander', cred_valor_recebido: 120, cred_valor_pagar: 100, cred_parcelas: 1 });
  reconstruirGraficos();
  const chart = Chart.getChart(document.getElementById('chart-juros-instituicao'));
  const data = chart.data.datasets[0].data;
  const scale = chart.scales.y;
  const zero = scale.getPixelForValue(0);
  const positive = scale.getPixelForValue(120);
  const negative = scale.getPixelForValue(-20);
  lancamentos.pop();
  reconstruirGraficos();
  return { hasNegative: data.includes(-20), min: scale.min, max: scale.max, positiveAboveZero: positive < zero, negativeBelowZero: negative > zero };
})()`);
if (!signedInterest.hasNegative || signedInterest.min >= 0 || signedInterest.max <= 0 || !signedInterest.positiveAboveZero || !signedInterest.negativeBelowZero) {
  throw new Error(`Sinais dos juros inesperados: ${JSON.stringify(signedInterest)}`);
}

await cdp('Page.enable');
await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });
const mobile = await evaluate(`(() => {   const canvas = document.getElementById('chart-juros-instituicao'); return { viewport: window.innerWidth, canvasWidth: canvas?.getBoundingClientRect().width || 0, overflow: document.documentElement.scrollWidth > window.innerWidth + 1 }; })()`);
if (mobile.overflow || mobile.canvasWidth <= 0) throw new Error(`Composição mobile inesperada: ${JSON.stringify(mobile)}`);
if (result.loginTitle !== 'Acesso Reservado' || result.loginHasEditorialLockup || result.loginCardBackground !== 'rgba(18, 52, 59, 0.8)') {
  throw new Error(`Design de login inesperado: ${JSON.stringify(result)}`);
}
const screenshot = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
await writeFile('/tmp/gestao-dashboard-charts.png', Buffer.from(screenshot.data, 'base64'));
console.log(JSON.stringify({ ...result, mobile }));
ws.close();
await cleanup();
