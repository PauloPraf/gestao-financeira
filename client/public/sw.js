/**
 * Service worker do Gestão Financeira.
 *
 * O app já é offline por natureza: os dados vivem no localStorage e todas as
 * contas rodam no navegador. Ele só não funcionava sem internet porque o CSS
 * (Tailwind), os gráficos (Chart.js), os ícones (Lucide) e as fontes vêm de CDN.
 * Este arquivo guarda tudo isso em cache.
 *
 * Estratégia:
 * - Arquivos do próprio app: rede primeiro, cache como reserva. Assim uma
 *   correção publicada aparece na próxima vez que houver internet, em vez de
 *   ficar presa numa versão antiga.
 * - Bibliotecas de CDN e fontes: cache primeiro. São imutáveis na prática e é
 *   o que permite abrir o app no celular sem sinal.
 */
const VERSAO = 'gestao-financeira-v5';

/**
 * Tudo o que o app precisa para abrir sem rede.
 *
 * A lista tem de estar completa: o service worker só passa a controlar a página
 * a partir da SEGUNDA visita, então o que não for guardado aqui, na instalação,
 * não estará em cache se o usuário instalar o app e ficar offline em seguida.
 *
 * Ao criar um módulo novo em /js/, acrescente-o aqui.
 */
const ARQUIVOS_DO_APP = [
  '/sistema-original.html',
  '/manifest.webmanifest',
  '/monograma-ea.svg',

  // Módulos puros, carregados pelo estado.js e pela importacao.js
  '/regras-financeiras.js',
  '/importador-extrato.js',

  // O sistema
  '/js/app.js',
  '/js/eventos.js',
  '/js/estado.js',
  '/js/formato.js',
  '/js/calculo.js',
  '/js/ui.js',
  '/js/login.js',
  '/js/painel.js',
  '/js/painel-cards.js',
  '/js/painel-comparativo.js',
  '/js/painel-faturas.js',
  '/js/painel-graficos.js',
  '/js/tela-lancamentos.js',
  '/js/tela-metas.js',
  '/js/tela-config.js',
  '/js/tela-config-contas.js',
  '/js/arquivos.js',
  '/js/importacao.js'
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(VERSAO)
      // addAll falha inteiro se um item falhar; aqui cada um é independente.
      .then((cache) => Promise.allSettled(ARQUIVOS_DO_APP.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((chaves) => Promise.all(chaves.filter((c) => c !== VERSAO).map((c) => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (evento) => {
  const requisicao = evento.request;
  if (requisicao.method !== 'GET') return;

  const url = new URL(requisicao.url);
  const ehDoApp = url.origin === self.location.origin;

  if (ehDoApp) {
    // Rede primeiro: a versão nova ganha assim que houver conexão.
    evento.respondWith(
      fetch(requisicao)
        .then((resposta) => {
          const copia = resposta.clone();
          caches.open(VERSAO).then((cache) => cache.put(requisicao, copia));
          return resposta;
        })
        .catch(() => caches.match(requisicao).then((cache) => cache || caches.match('/sistema-original.html')))
    );
    return;
  }

  // CDN e fontes: cache primeiro, rede só na primeira vez.
  evento.respondWith(
    caches.match(requisicao).then((emCache) => {
      if (emCache) return emCache;
      return fetch(requisicao).then((resposta) => {
        // Respostas opacas (CDN sem CORS) são guardadas do mesmo jeito: servem
        // para <script> e <link>, que não precisam ler o conteúdo.
        const copia = resposta.clone();
        caches.open(VERSAO).then((cache) => cache.put(requisicao, copia));
        return resposta;
      });
    })
  );
});
