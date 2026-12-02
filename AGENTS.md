# Instruções para agentes — gestao-financeira

As regras de trabalho 1–17 estão em `~/agent-kit/AGENTS.md`, no commit `1af328f53169611253611512172050e4459e2ed0`. Leia esse arquivo antes de trabalhar; o Claude Code o carrega pelo `CLAUDE.md`. Este arquivo traz o que é específico do repositório e prevalece em caso de conflito. Instalação, guard e origem das skills: [docs/agentes/README.md](docs/agentes/README.md).

## Projeto

- Repositório pessoal `PauloPraf/gestao-financeira`. A base de branches e PRs é `main`, salvo pedido de Paulo. Gerenciador de pacotes: pnpm.
- `client/` (Vite), `server/` (Node, empacotado com esbuild) e `shared/`. Visão geral em `README.md`, `ANALISE-TECNICA.md` e `GUIA-PARA-PROGRAMADOR.md`.
- Testes: `pnpm test` (`node --test testes/*.test.mjs`); não há Jest, então a regra 10 vale como "uma rodada por vez, encerrar só as suas". Lint: `pnpm lint`.
- Ainda não há hosts de produção registrados. Até haver, teste só em `localhost` (regra 9). Quando existirem, liste-os aqui e em `.agents/guard.json`.

## Registros

- Tarefas médias e grandes têm `docs/tasks/AAAA-MM-DD-assunto/` com `contexto.md`, `plano.md` e `execucao.md`: objetivo, plano, decisões, verificações e o próximo passo exato para retomar em outra sessão ou máquina. Atualize durante o trabalho e faça commit junto com ele.
- Parecer de revisão (regra 5): `docs/reviews/<branch-com-barras-trocadas-por-hifens>.md`, commitado na própria PR.
- Diagramas (regra 12): `docs/tasks/<tarefa>/diagramas/`. Mapas de PR (regra 15): publicados pela skill `pr-file-map`.
- Glossário (regra 2): `CONTEXT.md` na raiz, no formato da skill `domain-modeling`, criado quando a primeira tarefa precisar. ADRs em `docs/adr/NNNN-*.md`.

## Entrega

Quando Paulo pedir claramente uma mudança com escopo e implementação definidos, conclua, verifique e faça commit automaticamente. As mensagens seguem o estilo do histórico (frase curta em português, no presente) e separam assuntos independentes. Commit não autoriza push, merge ou deploy.
