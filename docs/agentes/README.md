# Fluxo de agentes deste repositório

As regras de trabalho vêm do agent-kit (`~/agent-kit/AGENTS.md`, commit `1af328f53169611253611512172050e4459e2ed0`). O que é específico deste repositório está no [AGENTS.md](../../AGENTS.md). As 12 skills são cópias versionadas em `.claude/skills/` (Claude Code) e `.agents/skills/` (Codex). O Git guarda uma única vez cada arquivo idêntico.

## Em outra máquina

1. Clone o agent-kit e fixe o commit, se ainda não existir:
   `git clone https://github.com/LuizFilipeMoura/agent-kit.git ~/agent-kit` e `git -C ~/agent-kit switch --detach 1af328f53169611253611512172050e4459e2ed0`.
2. Abra o agente na raiz do repositório. O Claude Code pede aprovação para o import de `~/agent-kit/AGENTS.md` no `CLAUDE.md` e para o hook do projeto.

Não rode o `setup.js` do kit: ele instala tudo no nível do usuário, e as skills globais venceriam as de cada projeto.

## Guard

`.claude/settings.json` roda `~/agent-kit/hooks/guard.js` nas chamadas de ferramenta do Claude Code. Ele nega worktrees, `git add -A` / `.` / `commit -a`, Jest sem `--maxWorkers=4` e leituras pelo shell (`cat`, `grep`, `sed -n` e afins); para isso, use Read, Grep e Glob. `.agents/guard.json` liga o gate de revisão: `gh pr create` pede confirmação se o parecer em `docs/reviews/` não terminar em APPROVED. `productionHosts` fica vazio até haver hosts de produção. O Codex não usa esse guard.

## Origem das skills

| Skill | Origem | Adaptação |
| --- | --- | --- |
| ponytail | DietrichGebert/ponytail | nenhuma |
| grilling, grill-with-docs, domain-modeling | mattpocock/skills | `domain-modeling` usa o glossário indicado no AGENTS.md |
| design-taste-frontend, redesign-existing-projects | Leonxlnx/taste-skill | `design-taste-frontend`: o design system do projeto prevalece |
| make-interfaces-feel-better | Jakub Krehel | nenhuma |
| security-audit | Cloudflare | nenhuma |
| pr-workflow, survivable-code-review, diagram-page, pr-file-map | LuizFilipeMoura/agent-kit `1af328f` | nenhuma |

Commits upstream: `DietrichGebert/ponytail` `09c434a`, `mattpocock/skills` `5beb35b`, `Leonxlnx/taste-skill` `b9ca2fd`, `jakubkrehel/make-interfaces-feel-better` `3845620`, `LuizFilipeMoura/agent-kit` `1af328f`. Licenças MIT em [licenses/](licenses/) e nas pastas das skills que trazem a sua.
