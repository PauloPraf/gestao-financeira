/**
 * Servidor local do Gestão Financeira.
 *
 *     node ferramentas/servidor-local.mjs
 *
 * Serve a pasta client/public em http://localhost:4173. Não instala nada, não
 * baixa nada, não precisa de internet: usa só o que já vem dentro do Node.
 *
 * Por que isto existe, se o sistema é um arquivo HTML?
 *
 * Porque o JavaScript foi dividido em módulos (import/export), e o navegador se
 * recusa a carregar módulo a partir de file:// — é uma regra de segurança dele,
 * não um defeito do projeto. Abrir o HTML com dois cliques mostraria a tela em
 * branco e um erro de CORS no console. Servindo por http://, tudo funciona.
 *
 * O `pnpm dev` (Vite) também serve, mas exige instalar as dependências do
 * projeto. Este aqui roda com o Node puro, e é o caminho mais curto para quem
 * só quer usar o sistema.
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', 'client', 'public');
const PORTA = Number(process.env.PORTA || 4173);
const PAGINA_INICIAL = '/sistema-original.html';

const TIPOS = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2'
};

const servidor = createServer(async (req, resposta) => {
    try {
        const url = new URL(req.url, `http://localhost:${PORTA}`);
        let caminhoPedido = decodeURIComponent(url.pathname);
        if (caminhoPedido === '/') caminhoPedido = PAGINA_INICIAL;

        // Impede que ..%2f..%2f saia da pasta pública e leia o resto do disco.
        // Servidor local não é desculpa: qualquer página aberta no navegador
        // pode fazer requisições para localhost.
        const destino = normalize(join(RAIZ, caminhoPedido));
        if (!destino.startsWith(RAIZ + sep) && destino !== RAIZ) {
            resposta.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
            resposta.end('Fora da pasta pública.');
            return;
        }

        const info = await stat(destino);
        if (info.isDirectory()) {
            resposta.writeHead(302, { Location: PAGINA_INICIAL });
            resposta.end();
            return;
        }

        const conteudo = await readFile(destino);
        resposta.writeHead(200, {
            'Content-Type': TIPOS[extname(destino).toLowerCase()] || 'application/octet-stream',
            // Sem cache: durante o desenvolvimento, editar um módulo e recarregar
            // tem de mostrar a versão nova, não a que o navegador guardou.
            'Cache-Control': 'no-store'
        });
        resposta.end(conteudo);
    } catch {
        resposta.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        resposta.end('Não encontrado.');
    }
});

servidor.on('error', (erro) => {
    if (erro.code === 'EADDRINUSE') {
        console.error(`\n  A porta ${PORTA} já está em uso.`);
        console.error(`  Feche o outro programa, ou escolha outra porta:\n`);
        console.error(`      PORTA=5000 node ferramentas/servidor-local.mjs\n`);
        process.exit(1);
    }
    throw erro;
});

servidor.listen(PORTA, () => {
    console.log(`\n  Gestão Financeira rodando.\n`);
    console.log(`      http://localhost:${PORTA}\n`);
    console.log(`  Abra esse endereço no navegador. Para parar, Ctrl+C.\n`);
});
