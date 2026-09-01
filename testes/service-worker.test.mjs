/**
 * O service worker guarda uma lista escrita à mão de tudo que precisa entrar em
 * cache para o app abrir sem internet. Toda lista escrita à mão apodrece: já
 * aconteceu de eu dividir o JavaScript em módulos e esquecer de acrescentá-los
 * ali — o app instalado ficava em branco na primeira vez que abrisse offline,
 * porque o service worker só assume o controle da página a partir da SEGUNDA
 * visita, e nessa altura o que não foi guardado na instalação não existe.
 *
 * O bug é invisível em desenvolvimento (sempre tem rede) e catastrófico para
 * quem instalou o app no celular. Estes testes fazem a conferência que ninguém
 * lembra de fazer.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const publico = join(raiz, 'client', 'public');

const textoSw = readFileSync(join(publico, 'sw.js'), 'utf8');
const textoHtml = readFileSync(join(publico, 'sistema-original.html'), 'utf8');

/** Os caminhos listados em ARQUIVOS_DO_APP, sem depender de importar o sw. */
function lerListaDoPrecache() {
    const bloco = textoSw.match(/const ARQUIVOS_DO_APP = \[([\s\S]*?)\n\];/);
    assert.ok(bloco, 'ARQUIVOS_DO_APP não encontrado em sw.js');
    return [...bloco[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
}

const precache = lerListaDoPrecache();

test('todo módulo em /js está no precache do service worker', () => {
    const noDisco = readdirSync(join(publico, 'js'))
        .filter(f => f.endsWith('.js'))
        .map(f => `/js/${f}`)
        .sort();

    const faltando = noDisco.filter(caminho => !precache.includes(caminho));

    assert.deepEqual(
        faltando,
        [],
        `Módulo(s) fora da lista ARQUIVOS_DO_APP em client/public/sw.js. ` +
        `Sem isso o app instalado abre em branco quando estiver offline. ` +
        `Acrescente ${faltando.join(', ')} e suba a VERSAO do cache.`
    );
});

test('o precache não aponta para arquivo que não existe mais', () => {
    const noDisco = new Set(readdirSync(join(publico, 'js')).map(f => `/js/${f}`));
    const orfaos = precache.filter(c => c.startsWith('/js/') && !noDisco.has(c));

    assert.deepEqual(
        orfaos,
        [],
        `A lista cita arquivo(s) que não existem: ${orfaos.join(', ')}. ` +
        `addAll() é tudo-ou-nada: um 404 aqui aborta a instalação inteira do cache.`
    );
});

test('os módulos puros carregados fora de /js também estão no precache', () => {
    for (const arquivo of ['/regras-financeiras.js', '/importador-extrato.js']) {
        assert.ok(precache.includes(arquivo), `${arquivo} fora do precache`);
    }
});

test('a VERSAO do cache muda quando a lista muda', () => {
    // Não dá para testar "mudou junto" sem histórico, mas dá para garantir que a
    // versão existe e é comparável — trocar VERSAO é o que apaga o cache velho.
    const versao = textoSw.match(/const VERSAO = '([^']+)'/);
    assert.ok(versao, 'VERSAO não encontrada em sw.js');
    assert.match(versao[1], /-v\d+$/, 'VERSAO precisa terminar em -vN para ser óbvio quando sobe');
});

test('o HTML carrega o app como módulo, que é o que o precache assume', () => {
    assert.match(
        textoHtml,
        /<script\s+type="module"\s+src="\/js\/app\.js"/,
        'o ponto de entrada mudou: reveja o precache'
    );
});
