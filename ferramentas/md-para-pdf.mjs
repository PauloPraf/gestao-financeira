/**
 * Converte um Markdown deste projeto em PDF, usando o Edge/Chrome em modo
 * headless para imprimir.
 *
 *     node ferramentas/md-para-pdf.mjs MUDANCAS.md docs/MUDANCAS.pdf "Título"
 *
 * Por que assim: a máquina não tem Python (logo, nada de reportlab) e o projeto
 * não tem dependências instaladas. O navegador já está no sistema e imprime PDF
 * com qualidade tipográfica melhor do que qualquer gerador simples.
 *
 * O conversor de Markdown abaixo é propositalmente pequeno: cobre exatamente o
 * que os documentos deste repositório usam (títulos, parágrafos, tabelas, listas,
 * código, links, negrito, itálico, citações e linhas). Não é um parser completo
 * e não pretende ser.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

// --------------------------------------------------------------------------
// Markdown -> HTML
// --------------------------------------------------------------------------

const escaparHtml = (t) =>
  String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Formatação dentro de uma linha: código, negrito, itálico e links. */
function inline(texto) {
  const codigos = [];
  // Tira o código do caminho antes de escapar, senão o conteúdo dele é alterado.
  let t = String(texto).replace(/`([^`]+)`/g, (_, c) => {
    codigos.push(c);
    return `\uE000${codigos.length - 1}\uE000`;
  });

  t = escaparHtml(t);
  t = t.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, rotulo, href) => `<a href="${href}">${rotulo}</a>`);
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  t = t.replace(/\uE000(\d+)\uE000/g, (_, i) => `<code>${escaparHtml(codigos[Number(i)])}</code>`);
  return t;
}

const gerarAncora = (texto) =>
  texto.toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s-]/g, '')
    .trim().replace(/\s+/g, '-');

function markdownParaHtml(md) {
  const linhas = md.replace(/\r\n/g, '\n').split('\n');
  const saida = [];
  let i = 0;

  const ehSeparadorDeTabela = (l) => /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(l) && l.includes('-');
  const celulas = (l) => l.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map((c) => c.trim());

  while (i < linhas.length) {
    const linha = linhas[i];

    // Bloco de código cercado
    if (/^```/.test(linha)) {
      const lang = linha.replace(/^```/, '').trim();
      const corpo = [];
      i++;
      while (i < linhas.length && !/^```/.test(linhas[i])) corpo.push(linhas[i++]);
      i++;
      saida.push(`<pre class="codigo${lang ? ' lang-' + lang : ''}"><code>${escaparHtml(corpo.join('\n'))}</code></pre>`);
      continue;
    }

    // Linha horizontal
    if (/^\s*---+\s*$/.test(linha)) { saida.push('<hr>'); i++; continue; }

    // Títulos
    const tit = linha.match(/^(#{1,6})\s+(.*)$/);
    if (tit) {
      const nivel = tit[1].length;
      const texto = tit[2].trim();
      saida.push(`<h${nivel} id="${gerarAncora(texto)}">${inline(texto)}</h${nivel}>`);
      i++;
      continue;
    }

    // Tabela
    if (linha.includes('|') && i + 1 < linhas.length && ehSeparadorDeTabela(linhas[i + 1])) {
      const cabecalho = celulas(linha);
      i += 2;
      const corpo = [];
      while (i < linhas.length && linhas[i].includes('|') && linhas[i].trim()) corpo.push(celulas(linhas[i++]));
      saida.push(
        '<table><thead><tr>' + cabecalho.map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>' +
        corpo.map((l) => '<tr>' + l.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') +
        '</tbody></table>'
      );
      continue;
    }

    // Citação
    if (/^>\s?/.test(linha)) {
      const corpo = [];
      while (i < linhas.length && /^>\s?/.test(linhas[i])) corpo.push(linhas[i++].replace(/^>\s?/, ''));
      saida.push(`<blockquote>${inline(corpo.join(' '))}</blockquote>`);
      continue;
    }

    // Listas (com continuação recuada)
    const marcador = linha.match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
    if (marcador) {
      const ordenada = /\d/.test(marcador[2]);
      const itens = [];
      while (i < linhas.length) {
        const m = linhas[i].match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
        if (m) { itens.push(m[3]); i++; continue; }
        // Linha recuada logo abaixo de um item pertence a ele.
        if (/^\s{2,}\S/.test(linhas[i]) && itens.length) { itens[itens.length - 1] += ' ' + linhas[i].trim(); i++; continue; }
        break;
      }
      const tag = ordenada ? 'ol' : 'ul';
      saida.push(`<${tag}>` + itens.map((t) => `<li>${inline(t)}</li>`).join('') + `</${tag}>`);
      continue;
    }

    // Linha em branco
    if (!linha.trim()) { i++; continue; }

    // Parágrafo
    const paragrafo = [];
    while (i < linhas.length && linhas[i].trim() && !/^(#{1,6}\s|```|>\s?|\s*---+\s*$)/.test(linhas[i]) &&
           !linhas[i].match(/^(\s*)([-*]|\d+\.)\s+/) &&
           !(linhas[i].includes('|') && i + 1 < linhas.length && ehSeparadorDeTabela(linhas[i + 1]))) {
      paragrafo.push(linhas[i++]);
    }
    if (paragrafo.length) saida.push(`<p>${inline(paragrafo.join(' '))}</p>`);
    else i++;
  }

  return saida.join('\n');
}

// --------------------------------------------------------------------------
// Página para impressão — identidade Ledger Editorial
// --------------------------------------------------------------------------

const paginaHtml = (titulo, corpo, subtitulo, cssDasFontes) => `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="UTF-8"><title>${escaparHtml(titulo)}</title>
<style>${cssDasFontes}</style>
<style>
  :root {
    --ink: #12343b; --ink-soft: #26363a; --copper: #a85f3d; --copper-mark: #b56a45;
    --paper: #f5f1e9; --surface: #fbfaf7; --line: #e4ded2; --muted: #6f7c7e;
    --positive: #34765d; --negative: #a13030;
  }
  @page { size: A4; margin: 18mm 16mm 20mm; }
  * { box-sizing: border-box; }
  html { -webkit-font-smoothing: antialiased; }
  body {
    margin: 0; font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
    font-size: 10pt; line-height: 1.6; color: var(--ink-soft);
    font-variant-numeric: tabular-nums;
  }
  h1, h2, h3, h4 { font-family: 'DM Serif Display', Georgia, serif; font-weight: 400; color: var(--ink); text-wrap: balance; }
  h1 { font-size: 26pt; line-height: 1.15; margin: 0 0 4pt; letter-spacing: -.01em; }
  h2 { font-size: 17pt; margin: 22pt 0 8pt; padding-bottom: 5pt; border-bottom: 2px solid var(--copper-mark); break-after: avoid; }
  h3 { font-size: 12.5pt; margin: 16pt 0 5pt; color: var(--copper); break-after: avoid; }
  h4 { font-size: 11pt; margin: 12pt 0 4pt; break-after: avoid; }
  p { margin: 0 0 8pt; text-wrap: pretty; }
  a { color: var(--copper); text-decoration: none; border-bottom: 1px solid rgba(168,95,61,.3); }
  strong { font-weight: 700; color: var(--ink); }
  ul, ol { margin: 0 0 10pt; padding-left: 16pt; }
  li { margin-bottom: 4pt; text-wrap: pretty; }
  hr { border: 0; border-top: 1px solid var(--line); margin: 18pt 0; }
  code { font-family: 'Consolas', 'SFMono-Regular', monospace; font-size: 8.8pt;
         background: #efeade; padding: 1pt 3.5pt; border-radius: 3px; color: var(--ink); }
  pre.codigo { background: var(--ink); color: #e8e2d5; padding: 9pt 11pt; border-radius: 6px;
               overflow-x: auto; margin: 0 0 10pt; border-left: 3px solid var(--copper-mark); break-inside: avoid; }
  pre.codigo code { background: none; color: inherit; padding: 0; font-size: 8.6pt; line-height: 1.5; }
  blockquote { margin: 0 0 10pt; padding: 7pt 11pt; background: var(--surface);
               border-left: 3px solid var(--copper-mark); border-radius: 0 5px 5px 0;
               color: var(--ink); font-style: italic; break-inside: avoid; }
  table { width: 100%; border-collapse: collapse; margin: 0 0 12pt; font-size: 9pt; break-inside: avoid; }
  thead { background: var(--ink); color: #fff; }
  th { text-align: left; padding: 6pt 7pt; font-weight: 700; font-size: 8pt;
       text-transform: uppercase; letter-spacing: .06em; }
  td { padding: 5.5pt 7pt; border-bottom: 1px solid var(--line); vertical-align: top; }
  tbody tr:nth-child(even) { background: var(--surface); }
  /* Capa */
  .capa { padding: 26pt 0 20pt; border-bottom: 3px solid var(--copper-mark); margin-bottom: 22pt; }
  .capa .marca { display: flex; align-items: center; gap: 10pt; margin-bottom: 20pt; }
  .capa .marca svg { width: 34pt; height: 34pt; }
  .capa .nome { font-size: 8.5pt; font-weight: 800; letter-spacing: .2em;
                text-transform: uppercase; color: var(--copper); }
  .capa .sub { font-size: 10.5pt; color: var(--muted); margin-top: 6pt; }
  .capa .meta { margin-top: 16pt; font-size: 8.5pt; color: var(--muted); }
  h2 + p, h3 + p { break-before: avoid; }
</style></head>
<body>
  <div class="capa">
    <div class="marca">
      <svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Monograma E.A.">
        <rect width="64" height="64" rx="14" fill="#12343b"/>
        <g fill="#f5f1e9">
          <rect x="11" y="17" width="17" height="4.6" rx="1.2"/>
          <rect x="11" y="29.7" width="12" height="4.6" rx="1.2"/>
          <rect x="11" y="42.4" width="17" height="4.6" rx="1.2"/>
        </g>
        <g fill="none" stroke="#b56a45" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round">
          <path d="M34 47 L43.5 17 L53 47"/><path d="M37.6 36.5 H49.4"/>
        </g>
      </svg>
      <div><div class="nome">Gestão Financeira &amp; Crédito</div></div>
    </div>
    <h1>${escaparHtml(titulo)}</h1>
    <p class="sub">${escaparHtml(subtitulo)}</p>
    <p class="meta">Documento gerado a partir de ${escaparHtml(process.argv[2] || 'MUDANCAS.md')}</p>
  </div>
  ${corpo}
</body></html>`;

// --------------------------------------------------------------------------
// Fontes embutidas
// --------------------------------------------------------------------------

/**
 * Baixa o CSS do Google Fonts e troca cada URL de fonte por um data: URI.
 *
 * Sem isso o navegador imprimia antes de as fontes chegarem: os títulos até
 * saíam em DM Serif, mas o corpo caía para a fonte do sistema. Embutindo, não
 * há requisição nenhuma no momento da impressão — e a ferramenta passa a
 * funcionar offline depois do primeiro uso.
 */
const URL_FONTES = 'https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap';
// User-Agent de navegador moderno: sem ele o Google devolve TTF em vez de woff2.
const UA_NAVEGADOR = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

// fileURLToPath, não new URL().pathname: o caminho deste projeto tem espaços,
// que viriam como %20 e quebrariam o mkdir.
const PASTA_CACHE = resolve(dirname(fileURLToPath(import.meta.url)), '.cache-fontes');
const ARQUIVO_CACHE = resolve(PASTA_CACHE, 'fontes-embutidas.css');

async function cssComFontesEmbutidas() {
  if (existsSync(ARQUIVO_CACHE)) return readFileSync(ARQUIVO_CACHE, 'utf8');

  const css = await fetch(URL_FONTES, { headers: { 'User-Agent': UA_NAVEGADOR } }).then((r) => r.text());

  // Só os trechos latinos: o resto (cirílico, vietnamita) dobraria o PDF à toa.
  const blocos = css.split('@font-face').slice(1)
    .map((b) => '@font-face' + b.slice(0, b.indexOf('}') + 1))
    .filter((b) => /unicode-range/.test(b) === false || /U\+0000|U\+0100|U\+0300/.test(b));

  const embutidos = [];
  for (const bloco of blocos) {
    const url = (bloco.match(/url\((https:[^)]+)\)/) || [])[1];
    if (!url) continue;
    const dados = Buffer.from(await fetch(url, { headers: { 'User-Agent': UA_NAVEGADOR } }).then((r) => r.arrayBuffer()));
    embutidos.push(bloco.replace(url, `data:font/woff2;base64,${dados.toString('base64')}`));
  }

  const resultado = embutidos.join('\n');
  mkdirSync(PASTA_CACHE, { recursive: true });
  writeFileSync(ARQUIVO_CACHE, resultado, 'utf8');
  return resultado;
}

// --------------------------------------------------------------------------
// Impressão via navegador
// --------------------------------------------------------------------------

const NAVEGADORES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
];

const entrada = process.argv[2];
const saidaPdf = process.argv[3];
const titulo = process.argv[4] || 'Documento';
const subtitulo = process.argv[5] || '';

if (!entrada || !saidaPdf) {
  console.error('uso: node ferramentas/md-para-pdf.mjs <entrada.md> <saida.pdf> [título] [subtítulo]');
  process.exit(1);
}

const navegador = NAVEGADORES.find((p) => existsSync(p));
if (!navegador) {
  console.error('Nenhum navegador encontrado para imprimir. Instale o Edge ou o Chrome.');
  process.exit(1);
}

// A primeira linha "# Título" vira a capa, para não repetir no corpo.
const md = readFileSync(entrada, 'utf8').replace(/^#\s+.*\n/, '');
const cssDasFontes = await cssComFontesEmbutidas();
const html = paginaHtml(titulo, markdownParaHtml(md), subtitulo, cssDasFontes);

const htmlTemp = resolve(tmpdir(), `md-pdf-${Date.now()}.html`);
writeFileSync(htmlTemp, html, 'utf8');

mkdirSync(dirname(resolve(saidaPdf)), { recursive: true });

// headless=new: o modo antigo do Edge/Chrome não embute fontes da web no PDF —
// os títulos saíam em DM Serif e o corpo caía para a fonte do sistema.
const r = spawnSync(navegador, [
  '--headless=new',
  '--disable-gpu',
  '--no-pdf-header-footer',
  // Sem isto o navegador imprime antes de as fontes da web chegarem.
  '--virtual-time-budget=20000',
  `--print-to-pdf=${resolve(saidaPdf)}`,
  'file:///' + htmlTemp.replace(/\\/g, '/')
], { encoding: 'utf8', timeout: 120000 });

rmSync(htmlTemp, { force: true });

if (!existsSync(resolve(saidaPdf))) {
  console.error('Falha ao gerar o PDF.');
  console.error(r.stderr || r.stdout || '(sem saída do navegador)');
  process.exit(1);
}

const kb = (readFileSync(resolve(saidaPdf)).length / 1024).toFixed(0);
console.log(`PDF gerado: ${saidaPdf} (${kb} KB)`);
