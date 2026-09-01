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
const VERSAO = 'gestao-financeira-v1';

const ARQUIVOS_DO_APP = [
  '/sistema-original.html',
  '/regras-financeiras.js',
  '/monograma-ea.svg',
  '/manifest.webmanifest'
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
