# Análise técnica — Gestão Financeira & Crédito

Revisão feita sobre o pacote recebido, com leitura completa do código e verificação ao vivo no navegador
(app servido localmente, console e rede inspecionados). Cada afirmação abaixo tem arquivo e linha.

**Resumo em uma frase:** o produto é mais completo e mais ambicioso do que se espera de alguém que não
programa — o "PIX no crédito" com geração automática do par receita/dívida é algo que nem app de mercado
brasileiro faz —, mas o número mais importante da tela principal está aritmeticamente errado, o pacote
compartilhado contém credenciais vivas, e a identidade visual que ele desenhou nunca chegou a aparecer
na tela por causa de dois erros de uma linha.

---

## 0. Antes de qualquer coisa: uma ação para hoje

O arquivo `.project-config.json` (que veio dentro do zip) contém credenciais reais:

| Campo | O que é |
|---|---|
| `JWT_SECRET` | segredo de assinatura de sessão |
| `BUILT_IN_FORGE_API_KEY` / `VITE_FRONTEND_FORGE_API_KEY` | chaves de API da Manus/Forge |
| `git_remote.token` (`art_v2_x_...`) | token de escrita no repositório do projeto |
| `OWNER_NAME`, `OWNER_OPEN_ID` | identificação da conta |

O `.gitignore` cobre esse arquivo (última linha), então **não vazou pelo git — vazou pelo zip**. Quem
recebeu o pacote tem as chaves. Ele deve **revogar/rotacionar essas credenciais na conta Manus** e, ao
compartilhar de novo, apagar o `.project-config.json` e a pasta `.manus/` do arquivo.

Junto disso, o pacote também carrega dados pessoais em texto claro: nome completo no rodapé
(`sistema-original.html:1180`), a senha impressa na tela de recuperação (`:426`) e a resposta secreta
`2017` para "ano de conclusão do ensino médio" (`:1298`) — que estreita a data de nascimento.

---

## 1. O que ele quis fazer

Pelo `todo.md`, `ideas.md` e `GUIA-PARA-PROGRAMADOR.md`, a intenção era clara e bem articulada:

- Um **livro-caixa pessoal** que enxergasse não só o presente, mas o **compromisso futuro** — parcelas,
  faturas de cartão por ciclo, projeção mês a mês.
- Tratamento de primeira classe para **"PIX no crédito"** (antecipação via cartão), com cálculo de juros.
- Uma identidade visual própria, batizada de **"Ledger Editorial"**: fundo marfim, azul-petróleo, cobre
  `#B56A45`, tipografia `DM Serif Display` + `Plus Jakarta Sans`, densidade de relatório impresso em vez
  de "mais um dashboard".
- Metas com aportes, alertas de fatura, extrato em PDF, backup.

A intenção de produto é boa. O problema não é falta de visão — é que várias decisões foram tomadas para
**não mexer no que já funcionava**, e isso cobrou um preço.

---

## 2. O que o sistema realmente faz hoje

Funciona de verdade, verificado no código e rodando:

- **4 abas**: Configurações, Lançamentos, Dashboard, Metas.
- **Lançamentos** com 9 formas de pagamento, à vista ou parcelado, categoria, observação.
- **PIX no crédito**: gera automaticamente dois registros — a receita que entra e a dívida parcelada no
  cartão — e calcula a diferença como juros (`:2141-2218`).
- **Ciclo de cartão**: aloca a compra na fatura certa conforme o dia de abertura do ciclo (`:1473`).
- **6 cards de resumo** e **6 gráficos Chart.js** com drilldown por clique.
- **Filtros avançados** na tabela — busca livre, data, tipo, categoria, forma, faixa de valor, contador de
  resultados, limpar tudo. Esta parte está genuinamente bem feita.
- **Metas** com aportes, percentual, status, extrato individual de aportes.
- **Alerta de fatura** a vencer nos próximos 7 dias.
- **Backup** export/import JSON e **extrato para impressão/PDF** com layout A4 caprichado.

Uma observação sobre o `todo.md`: os 14 itens listados como *"obrigatórios antes da entrega"* continuam
todos como `[ ]`, **mas todos estão implementados**. O checklist fossilizou — cada rodada com a IA criou
uma seção nova no fim do arquivo e deixou as antigas para trás. Hoje ele não é mapa de nada, e isso é
perigoso: leva a refazer o que já existe.

---

## 3. O elefante na sala: a arquitetura

O pacote parece um projeto React moderno — React 19, TypeScript, Vite 7, Tailwind 4, ~60 componentes
shadcn/ui, 50+ dependências. **Nada disso é usado.**

O app inteiro é **um único arquivo HTML de 3.219 linhas** (`client/public/sistema-original.html`), com
~2.000 linhas de JavaScript numa única tag `<script>`. O React existe só para isto:

```
client/src/pages/Home.tsx:5-9   →   <iframe src="/sistema-original.html" />
```

Ou seja: um projeto React inteiro cuja única função é abrir um `<iframe>`. Consequências práticas:

- **Peso morto**: `recharts`, `react-hook-form`, `zod`, `framer-motion`, `axios`, `embla-carousel`,
  `react-day-picker`, `cmdk`, `vaul`, `sonner` e os ~60 componentes de UI são baixados, instalados e
  versionados sem nunca rodar.
- **Tailwind duas vezes**: uma via build (`@tailwindcss/vite`) e outra via CDN dentro do HTML (`:10`).
  O console do navegador reclama: *"cdn.tailwindcss.com should not be used in production"* — confirmei ao vivo.
- **Dependências sem versão fixada**: `chart.js` sem versão (`:12`) e `lucide@latest` (`:14`), sem `integrity`.
  Uma atualização de qualquer uma delas pode quebrar os gráficos dele num dia qualquer, sem que ele tenha
  mudado uma linha. Este é, na prática, o caminho mais realista de código malicioso entrar no app.
- **O iframe** complica impressão, histórico de navegação e teclado no celular sem entregar nada em troca.

Isso não é culpa dele — é o template da ferramenta que gerou o projeto. Mas quem for continuar precisa saber
que **o projeto React é cenário; o sistema é o HTML**.

---

## 4. Os erros de conta

Esta é a parte que mais importa, porque é um app de dinheiro. Verifiquei rodando, com os próprios dados de
demonstração que vêm no arquivo.

### 4.1 O "Caixa Disponível" está errado — e é o número principal da tela

```js
// sistema-original.html:2379
const formasSaidaCaixaReal = ['PIX', 'Transferência', 'Boleto', 'Cartão de Débito', 'Dinheiro'];
```

Só essas formas descontam do caixa. **Cartão de crédito e financiamento nunca saem — em mês nenhum.**
Não existe o conceito de "pagar a fatura". O saldo só cresce.

Com os dados de demonstração que abrem o app:

| Card | Valor mostrado |
|---|---|
| Caixa Disponível | **R$ 6.300,00** |
| Receitas do mês | R$ 5.500,00 |
| Despesas do mês | R$ 1.680,00 |

Saldo inicial R$ 2.000 + R$ 5.500 − R$ 1.680 = **R$ 5.820**, não R$ 6.300. **Os cards da mesma tela não
fecham entre si**, por R$ 480 — que são exatamente as parcelas de cartão que entram em "Despesas" mas não
saem do "Caixa". Num cenário real (R$ 3.000 gastos no Santander ao longo de três meses, faturas pagas
normalmente pelo banco), o app mostra R$ 3.000 a mais do que ele tem.

Pior: uma operação de PIX no crédito de R$ 1.000 que custa R$ 120 de juros aparece no caixa como
**+R$ 1.000 e mais nada**. O sistema criado justamente para controlar antecipação de crédito é o que mais
esconde o custo dela.

### 4.2 Campos de configuração que não fazem nada

Três controles que o usuário preenche e que o código ignora:

- **"Dia Fim" (fechamento) do cartão** — salvo em `:2028`/`:2032`, mas `obterMesCicloCartao` (`:1473-1493`)
  só usa `inicio`. Testei ao vivo: mudar o fechamento de 6 para 28 **não altera nada**.
- **"Data de referência"** (`configuracoes.dataInicial`) — salva em `:2025`, exibida em `:1987`, e nunca
  usada em cálculo nenhum. O saldo inicial soma todos os lançamentos, inclusive os anteriores à data.
- **"Proprietário"** — existe em `:1357`, mas o rodapé tem o nome cravado no HTML (`:1180`).

E um filtro morto: **"Situação: Quitada"** (`:819`). O campo `cred_status` é gravado sempre como
`"Em Aberto"` (`:1368`, `:2213`) e nenhuma função o altera. Filtrar por "Quitada" sempre devolve zero.

### 4.3 As parcelas não somam o total

```js
// :2516, :2536, :2554
let valorParcela = parseFloat((item.valor / item.parcelas).toFixed(2));
```

Arredonda uma vez e multiplica por N, sem parcela de ajuste. Testado:

| Compra | Parcela calculada | Total das parcelas | Erro |
|---|---|---|---|
| R$ 100 em 3x | 33,33 | 99,99 | −R$ 0,01 |
| R$ 100 em 6x | 16,67 | **100,02** | +R$ 0,02 |
| R$ 1.000 em 7x | 142,86 | **1.000,02** | +R$ 0,02 |

Centavos, mas em um livro-caixa eles se acumulam e o total nunca bate com a fatura do banco.

### 4.4 O extrato PDF discorda do dashboard

`gerarPDFRelatorio` (`:1647-1664`) filtra os lançamentos crus por data e soma **`item.valor` inteiro** —
sem parcelamento, sem ciclo de cartão. O dashboard usa `calcularProjecaoMensalTotal`, que divide.

Resultado: uma compra de R$ 3.600 em 12x aparece como **R$ 3.600 de despesa** no PDF de julho, enquanto o
dashboard mostra **R$ 300** no mesmo mês. Se ele mandar esse extrato para alguém, os números não batem com
a tela dele.

### 4.5 Outros pontos de cálculo

- **Juros sem taxa** (`:2116-2127`): "juros" é só `valor a pagar − valor recebido`. Não há % ao mês nem CET.
  Ele vê "R$ 120,00 de juros" mas não consegue comparar duas ofertas de antecipação — que é a decisão real.
- **Alerta de fatura cego na virada do ano** (`:2683`): só varre o ano selecionado no dashboard. Em 28 de
  dezembro, uma fatura que vence em 3 de janeiro não gera alerta.
- **Datas em UTC** (`:1795`, `:1850`, `:1899`): `new Date().toISOString()` — no Brasil, entre 21h e meia-noite
  a data padrão do lançamento vira **a de amanhã**.
- **Compra de junho rotulada como maio**: `obterMesCicloCartao('2026-06-05')` devolve `2026-05` (testado).
  Está correto do ponto de vista de ciclo, mas o rótulo mostra o mês em que o ciclo abriu — para o usuário,
  parece erro.
- **Metas não conversam com o caixa** (`:1907-1918`): "guardei R$ 500 para as férias" não tira R$ 500 de
  lugar nenhum. O dinheiro aparece disponível e reservado ao mesmo tempo.
- **`tipo` significa duas coisas diferentes**: `Receita`/`Despesa` nos lançamentos e `À Vista`/`Parcela`/
  `Fatura Cartão` nos itens da projeção. Por isso o filtro `if (it.tipo === 'Receita') return;` (`:2971`,
  `:3151`) **nunca dispara** — é código morto que parece proteção.
- **Não dá para editar um lançamento.** Só apagar e redigitar tudo. Errou R$ 65 em vez de R$ 650? Nove
  campos de novo.
- **Excluir não pede confirmação** (`:2352`): o `×` na tabela apaga na hora e grava. Sem desfazer. Contrasta
  com "Limpar tudo", que confirma.

---

## 5. Risco de perder tudo

Toda a vida financeira dele vive em **três chaves de `localStorage`** de um navegador. Limpar cache,
reinstalar o navegador ou "liberar espaço" no celular apaga tudo. Além disso:

- **`safeSave` mente** (`:1198-1206`): se a escrita falhar (cota de ~5MB estourada, modo privado), o erro vai
  para o console e **o toast verde "Lançamento adicionado!" aparece do mesmo jeito**. O usuário acredita que
  salvou.
- **O "Fail-Safe em memória" anunciado no console (`:1195`) não existe** — não há nenhum armazenamento
  alternativo. `safeSave` vira no-op e `safeLoad` devolve sempre o padrão. Em navegador restrito, ele digita
  tudo e volta aos 6 lançamentos de demonstração ao recarregar, sem nenhum aviso na tela.
- **Importar backup não valida nada** (`:1408`): checa só se as chaves `configuracoes` e `lancamentos`
  existem. E **grava no localStorage antes de renderizar** (`:1417`) — um arquivo malformado é persistido e
  pode deixar o app travado no boot, sem caminho de recuperação pela interface.
- **O campo `versao: "2.1"` é escrito na exportação (`:1383`) e nunca lido na importação.** Não há migração.
- **Duas abas abertas se sobrescrevem** silenciosamente — não há `addEventListener('storage', ...)`.
- **IDs por `Date.now()`** com colisão garantida no PIX no crédito: usa `timestamp` e `timestamp + 1`
  (`:2184`, `:2197`). Duas operações em milissegundos consecutivos geram id duplicado, e `deletarLancamento`
  filtra por id — apaga os dois.
- **O par receita/dívida do PIX no crédito não é vinculado.** Apagar a receita deixa a fatura de R$ 1.120
  órfã no cartão.

---

## 6. Segurança — calibrando

Sendo justo: é um app local, de um usuário só, sem servidor. A maior parte dos "problemas de segurança"
clássicos não se aplica. Mas vale ser preciso sobre o que é e o que não é risco.

- **A senha é teatro.** `const SENHA_CORRETA = "131208"` (`:1220`) roda no navegador; e ela está **escrita
  como texto visível no HTML** na tela de recuperação (`:426`), com um botão que preenche o campo (`:1312`).
  O risco real **não** é força bruta — é que não existe nada a quebrar. Para uso local isso é aceitável,
  desde que ele saiba que **é uma tranca de armário, não um cofre**: os dados ficam legíveis no
  `localStorage` sem passar pelo login.
- **XSS armazenado, real.** A função de escape existe e está correta (`escapeMetaTexto`, `:1835`) — mas foi
  aplicada **só nas metas** (3 pontos). Descrição, categoria e forma de pagamento entram cruas em `innerHTML`
  na tabela (`:2327-2345`) e no PDF (`:1676`). O vetor de entrega é o próprio botão de importar backup.
  Mesmo sem malícia: uma descrição legítima como `Reforma <cozinha>` já quebra a célula.
- **Falso alarme, para ele não perder tempo:** o `app.get("*")` do `server/index.ts` **não** tem path
  traversal — o caminho é constante e não usa dados da requisição.

---

## 7. Design: a identidade que nunca chegou a ser vista

Este é o achado que eu acho mais interessante da revisão inteira.

O `ideas.md` especifica `DM Serif Display` para títulos e `Plus Jakarta Sans` para interface. **Nenhuma das
fontes carrega.** Duas causas independentes, ambas de uma linha:

```css
/* :17 — sintaxe errada: "wght=" deveria ser "wght@" */
@import url('...css2?family=Inter:wght=300;400;500;600;700&display=swap');

/* :111 — @import DEPOIS de outras regras no mesmo <style> → inválido, o browser descarta */
@import url('...css2?family=DM+Serif+Display&family=Plus+Jakarta+Sans:wght@400;...');
```

Verificado: a primeira URL retorna **HTTP 400** (a mesma com `wght@` retorna 200); a segunda **nem aparece**
na lista de regras da folha de estilo do navegador. `document.fonts` está **vazio**.

O app inteiro roda em Arial e Times New Roman. Todo o caráter editorial descrito no `ideas.md` — a razão de
existir da direção visual — **nunca foi visto por ninguém**, nem por ele. E é correção de dois minutos.

Outros pontos visuais:

- **O logo está quebrado.** O monograma é referenciado em 5 lugares (`:7`, `:8`, `:357`, `:500`, `:1747`)
  apontando para `/manus-storage/...png`, **pasta que não existe no pacote**. Confirmei 4 requisições 404 ao
  vivo: login, cabeçalho, favicon e cabeçalho do PDF.
- **90 `!important`** — a camada "Ledger Editorial" (linha 110+) foi empilhada por cima do CSS original
  (16-108) com seletores frágeis como `header > div:first-child > div:first-child`.
- **O anel de foco foi apagado** (`:132`): a regra `input:focus { box-shadow: 0 0 0 3px rgba(181,106,69,.13) !important }`
  sobrescreve o `ring-2 ring-blue-500` do Tailwind por um brilho de **13% de opacidade** — invisível,
  especialmente no cartão de login escuro.
- **O cobre da marca reprova em contraste**: `.bg-blue-600 { background-color: var(--ledger-copper) !important }`
  (`:135`) repinta todos os botões primários de `#B56A45`. Com texto branco dá **4,1:1** — abaixo do mínimo
  AA de 4,5:1. Justamente a cor que o `ideas.md` reserva para ações primárias.
- **Classe inexistente**: `border-copper/40` (`:499`) não existe no Tailwind padrão e não há `tailwind.config`.
  O anel do monograma no cabeçalho deveria ser cobre e é cinza.
- **O layout assimétrico do `ideas.md` nunca foi executado** — continua o mesmo cabeçalho centralizado com
  abas. A direção virou uma pintura por cima, não uma estrutura.

---

## 8. Usabilidade e acessibilidade

### O bug que mais me incomodou

**Errar a senha não produz nenhum feedback visível.** Verificado ao vivo: o toast *é* criado, mas
`#toast-container` (`:441`) está **dentro** de `#app-wrapper` (`:438`), que tem a classe `hidden` durante o
login. E mesmo que não tivesse, o toast é `z-50` contra `z-99999` da tela de login.

O usuário digita a senha errada, o campo é limpo e **nada acontece**. A leitura natural é "o sistema travou".
É a primeira tela do produto.

### Acessibilidade

Medido no DOM, com o app aberto:

| Item | Situação |
|---|---|
| Campos de formulário sem `<label>` associado | **40** de 47 |
| `<label>` sem atributo `for` | 34 de 40 |
| `<th>` com `scope` | **0** de 20 |
| Atributos `aria-*` no arquivo inteiro | **4** |
| Tags `<form>` | **0** |

Mais:

- **O zoom está bloqueado** (`:5`): `maximum-scale=1.0, user-scalable=no`. Falha direta de WCAG 1.4.4, e
  grave *neste* app, que é cheio de texto de 9 a 11px.
- **Modais sem `role="dialog"`, sem foco preso, sem fechar no Escape** (`:444-494`). Ao abrir "Apagar todos
  os lançamentos", o Tab passeia pela página atrás do overlay.
- **Toasts sem `aria-live`** — leitor de tela não recebe confirmação nem erro.
- **Os 6 gráficos são `<canvas>` vazios**, sem `aria-label` nem tabela equivalente. Metade do dashboard é
  invisível para tecnologia assistiva.
- **As abas não têm semântica de aba** (`:506-517`) — nem `role="tab"`, nem `aria-selected`. O estado ativo é
  comunicado só por cor.
- **Botões só com ícone** sem nome acessível, incluindo o `×` que apaga lançamento permanentemente.

### Usabilidade

- **Primeiro uso hostil**: abre no Dashboard com **R$ 2.000 fictícios** herdados do template (`:1355`),
  cinco cards zerados, seis gráficos vazios e nenhuma orientação sobre por onde começar.
- **O dashboard abre em junho de 2026** (`:1441-1442`, valor cravado) — hoje é agosto. Confirmado ao vivo.
- **Formulário de lançamento com 8 campos fixos** (até 13 com PIX no crédito). Registrar um café de R$ 8 no
  celular exige rolar por oito campos, sendo que cinco já têm o valor certo por padrão.
- **Validação genérica**: "Preencha a Data e a Descrição" num toast no canto da tela, sem marcar qual campo.
- **Editar meta usa `prompt()` do navegador** (`:1962`) — dois pop-ups nativos em sequência, quebrando toda a
  linguagem visual. E só permite editar nome e valor-alvo; prazo e observação ficam presos.
- **Português misturado**: `lang="pt-PT"`, "palavra-passe", "telemóvel", "introduza", "Ficheiro" convivendo
  com "Sair", "senha", "registros".
- **Dinheiro formatado em `pt-PT`**: `toLocaleString('pt-PT')` produz **`R$ 1 234 567,50`** (espaço como
  separador) em vez de `R$ 1.234.567,50`. Verificado.
- **Períodos diferentes lado a lado**: com o filtro em "Todos", os gráficos de categoria e de meios de
  pagamento somam **o ano inteiro** (`:2977`, `:3148`) enquanto os cards ao lado mostram **um mês**.

---

## 9. Qualidade de código e ferramental

- **Um arquivo, 3.219 linhas, 63 funções globais.** Cálculo, formatação, manipulação de DOM e persistência
  na mesma função. Acima de ~3.500 linhas, até a IA passa a errar mais e reescrever o que não devia.
- **33 handlers `onclick=` inline** no HTML, dependendo de nomes de funções globais.
- **Re-renderização manual e frágil**: cada mutação precisa lembrar de chamar a combinação certa de 4 a 6
  funções. Já esqueceram pelo menos duas vezes:
  - `salvarConfiguracoes` (`:2035-2038`) não chama `reconstruirGraficos` — mudar o ciclo do cartão atualiza
    os cards mas **não os gráficos**, deixando números conflitantes na mesma tela.
  - `removerCategoria` (`:2055-2062`) não chama `renderizarTabelas` — o filtro continua oferecendo a
    categoria removida.
- **`renderizarTabelas` usa `innerHTML +=` dentro do loop** (`:2327`) — reparse do `<tbody>` inteiro a cada
  linha. Fica lento com histórico grande.
- **`reconstruirGraficos` recalcula a projeção 3 vezes** por render (chama direto, e depois
  `atualizarControlesCaixa` e `atualizarAlertaFatura` chamam de novo).
- **Código morto**: `chartEvolucao` é destruído (`:2761`) mas nunca criado.
- **Testes**: os três `*-smoke-test.mjs` sobem `chromium` direto via `spawn`, com porta fixa e caminhos
  `/tmp/` — **só rodam em Linux**, e exigem o servidor já no ar. Verificam se a tela renderiza, **não se a
  conta está certa**. Não existe script `test` no `package.json` (embora o `.project-config.json` declare
  `"pnpm test"`), não há ESLint, não há CI, e a pasta **não é um repositório git** — não há histórico nem
  como desfazer.

**Um ponto positivo, para ser justo:** o ciclo de vida dos gráficos está correto — todos os `Chart` são
destruídos antes de recriados (`:2759-2766`). Não há vazamento de memória ali.

---

## 10. Lacunas de produto

Comparando com o que apps de finanças pessoais entregam, e filtrando pelo que faz sentido para uso pessoal:

**Vale muito:**
- **Recorrências / despesas fixas.** Não existem. Aluguel e assinaturas são digitados manualmente todo mês.
  "A Prazo" é o oposto: parcelar R$ 1.200 em 12x termina; aluguel não.
- **Editar lançamento.** Já citado, mas é a lacuna que mais dói no dia a dia.
- **Pagamento de fatura** — o conceito que falta para o caixa fechar (seção 4.1).
- **Orçamento por categoria.** Hoje o sistema é retrovisor: responde "quanto gastei" mas não "posso gastar".
- **PWA.** O app já é 100% client-side e offline por natureza; só não funciona offline porque CSS e gráficos
  vêm da internet. Um manifest + service worker o tornaria instalável no celular. Retorno alto, esforço baixo.
- **Exportar para planilha (CSV).** Hoje só há JSON (não abre no Excel) e PDF (não é editável).

**Trava a evolução:**
- **Dois cartões fixos.** `santander` e `bradesco` não são uma lista — são **um par de campos gêmeos**
  (`:1359-1360`, `:679-680`, `:2530-2531`, `:2696-2698`...), citados em **72 linhas distintas** do arquivo.
  Abrir um Nubank não é preencher um campo: é caçar e replicar dezenas de trechos.
- **Formas de pagamento em três listas independentes** que precisam concordar: o select do formulário
  (`:678-686`), o select do filtro (`:799`) e `formasSaidaCaixaReal` (`:2379`). Se a IA adicionar "Vale
  Refeição" só no primeiro, a despesa passa a existir mas nunca sai do caixa. Falha silenciosa.

**Não vale agora:**
- **Importação de OFX/CSV do banco e categorização automática.** Valor altíssimo (digitação manual é a maior
  causa de abandono), mas depende do modelo de dados estar arrumado primeiro.
- **Anexos de comprovante.** Descartar, não adiar: fotos em `localStorage` estouram a cota de 5MB com poucas
  dezenas de imagens e — pelo caminho do `catch` em `:1203` — as gravações passariam a falhar em silêncio,
  colocando **todo o histórico** em risco.
- **Multi-moeda, múltiplas contas, comparativo ano-a-ano.** Legítimos, mas não são o gargalo dele.

---

## 11. Roadmap sugerido — 3 ondas

Pensado para quem não programa e continua evoluindo com ajuda de IA. A ordem respeita as dependências.

### Onda 1 — "parar de sangrar" (dias, não semanas)

1. Revogar as credenciais da Manus e limpar `.project-config.json` do pacote.
2. Corrigir as duas linhas de `@import` das fontes — a identidade visual aparece de graça.
3. Incluir a imagem do monograma no pacote (ou trocar por um SVG inline).
4. Mover `#toast-container` para fora de `#app-wrapper` — o login volta a dar feedback.
5. Remover `maximum-scale=1.0, user-scalable=no` do viewport.
6. Trocar `toLocaleString('pt-PT')` por `'pt-BR'` e padronizar o texto em português do Brasil.
7. Confirmação antes de excluir lançamento.
8. Trocar `Date.now()` por `crypto.randomUUID()` nos IDs.
9. Fazer o dashboard abrir no **mês atual**, não em junho de 2026.
10. **Colocar a pasta no git.** Sem histórico, toda mudança é uma aposta.

### Onda 2 — "fazer a conta fechar" (o coração do problema)

11. **Modelar pagamento de fatura**: a compra no cartão entra na fatura do ciclo; a fatura, ao vencer,
    debita o caixa. Isso conserta o card principal e alinha PDF e dashboard.
12. Arredondamento com **parcela de ajuste** (a última absorve a diferença).
13. **Editar lançamento.**
14. Vincular o par receita/dívida do PIX no crédito por um id de operação.
15. Fazer o "Dia Fim" e a "Data de referência" funcionarem — ou removê-los da tela.
16. Remover o filtro "Quitada" ou implementar a baixa de fatura.
17. Escapar `descricao`/`categoria`/`forma` na tabela e no PDF (a função já existe, é só usar).
18. Validar o JSON na importação **antes** de gravar, e guardar um snapshot do estado anterior.
19. Avisar na tela quando o `localStorage` não estiver disponível, em vez de fingir que salvou.
20. Backup automático: lembrete de exportar a cada N dias.

### Onda 3 — "virar produto" (quando o resto estiver estável)

21. **Extrair o JavaScript do HTML** em 4 ou 5 arquivos por assunto (cálculo, persistência, render, gráficos).
    Isso é pré-requisito para tudo abaixo — e faz a IA parar de errar.
22. **Cartões como lista configurável**, não como par fixo. Uma única fonte de verdade para formas de pagamento.
23. Escrever testes das regras financeiras (ciclo, parcelas, juros) — são funções puras, é o teste mais barato
    e o que mais protege num app de dinheiro.
24. Recorrências / despesas fixas.
25. Orçamento por categoria.
26. PWA (manifest + service worker) e exportação CSV.
27. Acessibilidade: `label for`, `role="dialog"`, `aria-live`, `scope` nas tabelas, alternativa textual para
    os gráficos.
28. Só então: importação de OFX/CSV do banco.

---

## 12. O recado curto para ele

O que ele construiu tem mérito real. A modelagem de PIX no crédito, o ciclo de fatura por cartão, a projeção
mês a mês e os filtros avançados são decisões de produto de quem entende o próprio problema — e isso é a
parte difícil, que ferramenta nenhuma dá de graça.

Os problemas se concentram em três lugares, e nenhum deles é falta de capricho:

1. **A conta principal está errada** porque falta um conceito — "pagar a fatura". Não é um bug de digitação,
   é um pedaço do modelo que não foi modelado.
2. **Várias coisas boas não chegaram à tela** — as fontes, o logo, o feedback de erro no login. Erros de uma
   linha que ninguém viu porque não há teste nem revisão.
3. **A regra "melhorar sem alterar IDs, funções e cálculos"** — que aparece explicitamente no `todo.md` —
   protegeu o que funcionava, mas empilhou 90 `!important` e impediu que a estrutura melhorasse junto. Foi
   uma boa regra para as primeiras rodadas e virou uma armadilha depois.

Se ele só puder fazer uma coisa: **a Onda 1 inteira em um fim de semana**. São correções pequenas, de baixo
risco, e o app melhora visivelmente. Se puder fazer duas: o item 11 (pagamento de fatura), porque enquanto o
"Caixa Disponível" mentir, o resto do sistema não serve para decidir nada.

---

# Estado da execução

Este laudo foi escrito antes das correções. O que segue registra o que foi feito
depois dele, para o documento não ficar descrevendo um sistema que não existe mais.
Cada item tem um commit próprio, com o porquê e a verificação.

## Onda 1 — concluída

Todos os 10 itens. Destaques verificados no navegador:

- **Fontes**: `document.fonts` foi de 0 para 57 faces. A tipografia do `ideas.md`
  passou a existir na tela pela primeira vez.
- **Monograma**: 4 requisições 404 viraram 0. SVG novo, 700 bytes.
- **Login**: errar a senha voltou a dar feedback (o toast era criado e nunca exibido).
- **Moeda**: `R$ 6 300,00` virou `R$ 6.300,00` (locale pt-PT em 19 chamadas).
- **IDs**: `Date.now()` virou UUID; 500 gerados, 500 únicos, dados antigos preservados.
- **Painel**: abria cravado em junho de 2026; agora abre no mês atual.

## Onda 2 — concluída

O erro central do laudo está corrigido. **O caixa fecha.**

| Antes | Depois |
|---|---|
| Caixa R$ 6.300 e receitas−despesas R$ 5.820 na mesma tela | R$ 5.450, conferido à mão mês a mês |
| Cartão nunca saía do caixa | Sai no vencimento da fatura do ciclo |
| Campo "fechamento" não fazia nada | É a fonte de verdade do ciclo |
| "Data de referência" salva e ignorada | Delimita o saldo inicial |
| R$ 100 em 6x = R$ 100,02 | Fecha exato, resto nas primeiras parcelas |
| Não dava para editar lançamento | Modal completo |
| Par do PIX no crédito solto | Vinculado; excluir avisa e remove os dois |
| Filtro "Quitada" sempre vazio | Situação calculada, com coluna própria |
| Importação aceitava lixo e gravava antes de renderizar | Validada; com desfazer |
| Falha ao salvar mostrava toast verde | Faixa de aviso explicando o que fazer |
| PDF contradizia o painel | Declara a base e traz o saldo em caixa |

## Onda 3 — concluída

**Feito:**

- **Testes**: `client/public/regras-financeiras.js` isola as funções puras e
  `testes/regras-financeiras.test.mjs` cobre 28 casos. `pnpm test` funciona em
  qualquer sistema. Os testes encontraram um bug de fuso que a revisão manual
  não pegou: `new Date("2026-06-12")` é meia-noite UTC, e a dívida aparecia
  "Em Aberto" no próprio dia do vencimento. O mesmo erro estava em 7 pontos do app.
- **Despesas fixas**: termo "Fixo (todo mês)", com data-limite opcional.
- **Planilha**: exportação CSV com separador e decimal do Excel brasileiro.
- **PWA**: instala no celular e funciona sem sinal.
- **Gráficos acessíveis**: os 6 `<canvas>` ganharam `role="img"` e descrição com
  os valores.
- **Fonte única das formas de pagamento**: eram três listas independentes; incluir
  uma forma em uma delas fazia a despesa nunca sair do caixa, em silêncio.
- **Acabamento**: 0 classes legadas, 0 alvo de toque abaixo de 44px, 0 rolagem
  horizontal em 375px.

Também concluídos depois da primeira redação deste laudo:

- **Cartões como lista configurável** (item 22). Santander e Bradesco apareciam em
  72 linhas do arquivo. Viraram uma lista editável, com migração automática dos
  dados já salvos e renomeação que acompanha os lançamentos — o nome do cartão vive
  dentro da string da forma de pagamento, então renomear sem atualizá-los deixaria
  tudo órfão.
- **Orçamento por categoria** (item 25). Teto mensal opcional por categoria, com
  barra de consumo no painel. Calculado na mesma base do card de Despesas: a soma
  do orçamento bate exatamente com ele.
- **Importação de OFX/CSV do banco** (item 28). Leitor puro e testado (29 testes),
  aceitando OFX 1.x e 2.x e CSV com detecção de formato. Tela de conferência
  obrigatória, detecção de duplicata por FITID e sugestão de categoria aprendida do
  histórico do próprio usuário.

- **Separar o JavaScript em módulos** (item 21) — concluído. O `sistema-original.html`
  saiu de 4.478 para 1.259 linhas e passou a conter só HTML e estilos. O código virou
  18 módulos em `client/public/js/`, um por assunto. Os `onclick` foram substituídos
  por delegação de eventos (`data-acao`), o que eliminou a última variável global.

## Depois do laudo: o que veio a mais

Nenhum destes estava no plano original. Estão aqui para o documento continuar
descrevendo o sistema como ele é.

- **Múltiplas contas e transferência entre elas.** O saldo era um número único.
  Agora cada conta tem o seu, e transferir entre contas próprias muda os dois saldos
  sem contar como despesa nem receita — a linha entra em `itens` (que o saldo
  percorre) e fica fora de `total` (que os cards e gráficos mostram).
- **Comparativo ano a ano.** Com uma regra que muda o número exibido: no ano em
  curso, os totais fecham no mês de hoje dos dois lados. Somar 12 meses contra 9 e
  chamar de "queda" é falso.
- **ESLint e integração contínua.** `lint` + `test` a cada push. Na primeira
  execução o linter achou `lineLabelPlugin`, 70 linhas de código morto que vinham
  **do zip original** — declarado e nunca registrado em gráfico nenhum. Nem este
  laudo nem a revisão manual tinham pego.
- **Revisão do repositório inteiro**, no estilo de uma análise de PR. Sete
  correções, a mais séria sendo interpolação sem escape em três telas: descrição e
  categoria iam cruas no `innerHTML`, e descrição de extrato OFX é escrita pelo
  banco, não pelo usuário.

## Como rodar

```bash
node ferramentas/servidor-local.mjs   # abre o sistema, só precisa do Node
pnpm test                             # os 75 testes
pnpm verificar                        # lint + testes, o que a CI roda
```

Os 75 testes rodam em qualquer sistema operacional, em menos de 100ms.
Os três `*-smoke-test.mjs` antigos foram para `ferramentas/legado/`: exigiam Linux
e um servidor no ar, e não testavam se as contas estavam certas.
