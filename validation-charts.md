# Validação dos gráficos — 29/08/2026

A validação autenticada na prévia confirmou que os canvas críticos estão presentes: `chart-despesas-categoria`, `chart-formas-pagamento` e `chart-evolucao-caixa`; não existe mais canvas separado para juros.

Com os dados padrão do sistema, o gráfico de categorias renderizou `ALIMENTAÇÃO`, `MORADIA`, `OUTROS` e `EDUCAÇÃO`, sem a receita de salário nem a entrada PIX no crédito. O gráfico de meios de pagamento renderizou somente `CARTÃO DE CRÉDITO - SANTANDER`, `PIX` e `FINANCIAMENTO`, sem `TRANSFERÊNCIA`, confirmando o filtro exclusivo de despesas.

O gráfico combinado renderizou duas séries: `SALDO DISPONÍVEL`, com pontos mensais de janeiro a dezembro, e `CUSTO DE JUROS`, com R$ 120,00 em junho para o lançamento PIX no crédito do cenário padrão. As séries usam eixos Y independentes, legenda superior no desktop e legenda inferior no mobile.

A tela de acesso também foi revisada visualmente: a marca E.A. aparece com wordmark compacto `E.A. / LIVRO-CAIXA`, metadados `REGISTRO PRIVADO` e `PERÍODO 2026`, superfície marfim, campo e CTA em cobre, sem cortes no layout de 390x844.

O `pnpm check` e o `pnpm build` foram executados com sucesso; o build apresentou apenas o aviso existente de chunk acima de 500 kB e os avisos do campo `pnpm` do package.json ignorado pela versão atual do pnpm.

O painel autenticado visto no navegador exibiu os títulos dos gráficos secundários em caixa alta por CSS, incluindo `DISTRIBUIÇÃO POR CATEGORIA`, `MEIOS DE PAGAMENTO`, `EVOLUÇÃO DE CAIXA E CUSTO DE JUROS` e `RECEITAS POR CATEGORIA`.

## Execução automatizada final

- `pnpm check`: aprovado.
- `pnpm build`: aprovado; permaneceu somente o aviso de chunk grande e os avisos do pnpm já conhecidos.
- `node charts-smoke-test.mjs`: aprovado; categorias e formas sem receitas, séries combinadas presentes, juros de junho em 120, sem canvas separado de juros e sem overflow em viewport 390 px.
- `node pdf-smoke-test.mjs`: aprovado; extrato HTML gerado com 11.397 caracteres.
- `node metas-smoke-test.mjs`: aprovado; meta Férias, aportes, progresso, status e persistência confirmados.

O smoke test de gráficos também gerou `/tmp/gestao-dashboard-charts.png` como evidência visual da composição mobile autenticada.

## Revisão corretiva — 29/08/2026

A tela de login foi restaurada ao padrão do checkpoint anterior: cartão escuro Ledger Editorial, monograma central, título `Acesso Reservado`, texto anterior e botão `Desbloquear Painel`; o wordmark, os metadados e o fundo marfim adicionados na revisão anterior foram removidos.

O eixo direito do gráfico combinado (`yJuros`) agora possui `beginAtZero: true` e `min: 0`. A captura autenticada mobile mostrou a escala de juros iniciando em `R$ 0`, com a série de juros em junho no valor de `R$ 120`, sem escala negativa.

O smoke test atualizado confirmou: `loginTitle` igual a `Acesso Reservado`, ausência de `.login-brand-lockup`, fundo calculado `rgba(18, 52, 59, 0.8)`, `interestAxisMin` igual a `0`, série de juros em junho igual a `120` e ausência de canvas separado para juros.

## Simplificação do gráfico — 29/08/2026

O gráfico combinado foi reorganizado para reduzir a ambiguidade visual: o `SALDO DISPONÍVEL` passou a ser exibido como barras mensais, com cobre para valores negativos e azul-petróleo para valores positivos; o `CUSTO DE JUROS` permanece como linha contínua em cobre. Os dois eixos receberam títulos explícitos (`SALDO (R$)` e `JUROS (R$)`), e o painel ganhou uma legenda textual explicando barras e linha.

O smoke test confirmou novamente os valores do cenário padrão, incluindo juros de junho em R$ 120,00, eixo de juros com mínimo 0, ausência de canvas separado e ausência de overflow em 390 px. A captura mobile autenticada foi revisada e mostrou as barras, a linha e as escalas identificáveis no mesmo painel.

## Referência zero por indicador — 29/08/2026

Para eliminar a distorção causada pela combinação de escalas, o painel passou a conter dois gráficos coordenados: `SALDO DISPONÍVEL` em barras e `CUSTO DE JUROS` em linha, cada um com seu próprio eixo vertical. O gráfico de juros usa `min: Math.min(0, ...faturasJuros)`, garantindo que o zero permaneça sempre incluído; a grade do zero recebe destaque visual.

O smoke test foi ampliado com uma operação temporária de juros negativo (`R$ -20,00`) e verificou que o eixo assumiu mínimo negativo e máximo positivo, que o ponto positivo ficou acima do pixel da linha zero e que o ponto negativo ficou abaixo. A operação é removida antes do encerramento do teste e não é persistida. O cenário padrão continua exibindo R$ 120,00 de juros em junho, com eixo mínimo 0.

A captura mobile final mostra os dois indicadores separados no mesmo painel, sem overflow, mantendo as informações de caixa e juros legíveis.

## Juros como único gráfico — 29/08/2026

O gráfico de saldo foi removido do painel. Agora permanece somente `CUSTO DE JUROS — PIX NO CRÉDITO`, ocupando a área principal, com eixo próprio, linha zero destacada e indicação textual de que valores positivos ficam acima e negativos abaixo.

A validação final confirmou `hasCashChart: false`, `hasInterestChart: true`, `interestDatasetLabel: CUSTO DE JUROS`, `jurosEmJunho: 120`, `interestAxisMin: 0`, tipo `line`, sete canvases totais no dashboard e ausência de overflow em viewport de 390 px. O smoke test também continua validando uma operação temporária negativa e sua posição abaixo da linha zero, sem persistir o dado.

`pnpm check`, `pnpm build` e `node charts-smoke-test.mjs` foram aprovados. O build mantém apenas os avisos conhecidos de chunk grande e do campo `pnpm` ignorado pela versão atual do pnpm.

## Legendas dos gráficos de pizza — 29/08/2026

Removido o plugin que desenhava textos ao redor das fatias, pois os rótulos se sobrepunham em desktop quando havia várias categorias. Os gráficos `DISTRIBUIÇÃO POR CATEGORIA` e `MEIOS DE PAGAMENTO` agora usam legenda nativa abaixo do pizza, com uma entrada por fatia, cores correspondentes, quebra em múltiplas linhas, limite de altura e abreviação controlada para textos longos.

O smoke test foi ampliado para rejeitar entradas vazias, `undefined` ou `null` nas legendas. A captura mobile confirmou as legendas abaixo das fatias, sem sobreposição visual. `pnpm check`, `pnpm build` e `node charts-smoke-test.mjs` foram aprovados; os valores e filtros de despesas permaneceram inalterados.

## Redesenho completo do dashboard — 29/08/2026

Os gráficos principais foram redesenhados com foco em comparação direta e leitura sem sobreposição. O fluxo mensal agora usa barras agrupadas de `DESPESAS` e `RECEITAS` em um único canvas, com tooltip monetário, linha de referência em zero e clique por mês preservado. A fatura dos cartões continua em linhas, com Santander em vermelho e Bradesco em azul, pontos menores, tooltip comparativo e eixo `FATURA (R$)`. Distribuição por categoria, meios de pagamento e receitas por categoria passaram a barras horizontais ordenadas do maior para o menor, com eixos `VALOR (R$)` e tooltips com valores; categorias e meios continuam filtrados somente para despesas. O gráfico de juros segue como linha independente com zero próprio.

A captura mobile mostrou os rótulos das barras legíveis, sem legendas sobrepostas ou overflow. `pnpm check`, `pnpm build` e o smoke test atualizado foram aprovados: fluxo presente como `bar` com datasets `DESPESAS`/`RECEITAS`, categorias e meios como `bar` horizontal, cartão como `line`, juros em R$ 120 no mês esperado, canvasCount 6, login restaurado e viewport mobile sem overflow.

## Alerta de fatura — 30/08/2026

Foi adicionado um alerta interno no Dashboard entre os cartões-resumo e os gráficos. A regra considera faturas projetadas de Santander e Bradesco, usa o vencimento configurado de cada cartão e exibe apenas faturas com valor maior que zero vencendo hoje ou nos próximos 7 dias. O cartão informa a instituição, o status do prazo, a data e o valor total projetado; quando não há faturas no intervalo, o bloco permanece oculto.

A captura desktop com cenário temporário mostrou o bloco com contraste adequado, hierarquia clara e sem sobreposição. O smoke test confirmou a exibição de Santander com vencimento amanhã e total projetado de R$ 601,45 (incluindo a parcela já existente), além do retorno ao estado oculto após a limpeza. Build, TypeScript e responsividade mobile permanecem aprovados.

## Rótulo monetário dos gráficos — 31/08/2026

Removido o prefixo `R$` das escalas, tooltips e títulos dos eixos dos gráficos, mantendo os valores numéricos e os cartões-resumo intactos. A captura mobile confirmou escalas mais limpas, sem perda de legibilidade. A verificação não encontrou referências `R$` na configuração dos gráficos; o smoke test e `pnpm check` foram aprovados.
