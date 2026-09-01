<div align="center">

<img src="client/public/monograma-ea.svg" width="72" height="72" alt="Monograma E.A.">

# Gestão Financeira &amp; Crédito

**Livro-caixa pessoal com controle de cartões, parcelas, PIX no crédito e metas.**
Roda inteiro no navegador, sem servidor e sem conta.

</div>

---

## O que é

Um sistema de finanças pessoais feito para uma pessoa só, que enxerga não apenas o
saldo de hoje, mas **o compromisso futuro**: parcelas em aberto, faturas por ciclo de
cartão e projeção mês a mês.

O que ele faz de diferente da maioria dos apps do gênero é tratar **PIX no crédito**
(antecipação via cartão) como uma operação de primeira classe: você informa quanto
recebeu e quanto vai pagar, e o sistema cria sozinho os dois lados — a entrada do
dinheiro e a dívida parcelada no cartão — calculando o custo da operação.

### Funcionalidades

| | |
|---|---|
| **Lançamentos** | Receitas e despesas, à vista, parceladas ou **fixas (todo mês)**, com categoria e observação |
| **Cartões** | Lista editável, cada um com fechamento, vencimento e cor próprios |
| **Fluxo de caixa** | A compra no cartão entra na fatura do ciclo e debita o caixa no vencimento |
| **PIX no crédito** | Gera o par entrada + dívida parcelada, vinculados entre si |
| **Metas** | Objetivos com aportes, progresso, prazo e extrato individual |
| **Painel** | 6 indicadores e 6 gráficos com detalhamento ao clicar |
| **Alertas** | Aviso de fatura vencendo nos próximos 7 dias |
| **Orçamento** | Teto mensal por categoria, com barra de consumo e aviso ao estourar |
| **Importar** | Extrato do banco em OFX ou CSV, com conferência e detecção de duplicata |
| **Saídas** | Extrato em PDF, planilha `.csv` e backup `.json` |
| **Celular** | Instalável e funciona sem internet (PWA) |

---

## Começando

Requer **Node.js 22+** e **pnpm**.

```bash
pnpm install
pnpm dev
```

Abra o endereço que o Vite mostrar. A senha de acesso padrão é `131208`.

> **Sobre a senha:** ela é validada no próprio navegador e está escrita no código.
> É uma tranca de armário, não um cofre — serve para evitar que alguém abra a tela
> por acidente, não para proteger os dados de quem tem acesso à máquina.
> Veja [Segurança](#segurança).

### Comandos

```bash
pnpm dev      # ambiente de desenvolvimento
pnpm build    # gera a versão de produção
pnpm test     # roda os testes das regras financeiras
pnpm check    # verificação de tipos do TypeScript
pnpm format   # formata o código
```

---

## Como o dinheiro é calculado

Vale entender isto antes de mexer em qualquer coisa, porque é o que define os
números na tela.

### Ciclo de fatura

Cada cartão tem um **dia de fechamento** e um **dia de vencimento**. O ciclo abre no
dia seguinte ao fechamento.

```
Cartão com fechamento dia 6 e vencimento dia 12:

  compra em 05/jun ──► ciclo que abriu em 07/mai ──► fecha 06/jun ──► sai do caixa em 12/jun
  compra em 10/jun ──► ciclo que abriu em 07/jun ──► fecha 06/jul ──► sai do caixa em 12/jul
```

Compras parceladas avançam um ciclo por parcela.

### O que sai do caixa, e quando

| Forma de pagamento | Quando sai do caixa |
|---|---|
| PIX, transferência, boleto, débito, dinheiro | no ato |
| Cartão de crédito | no **vencimento da fatura** do ciclo |
| Financiamento | na própria parcela (não tem fatura) |

Essa classificação vive num único lugar no código (`FORMAS_DE_PAGAMENTO`), e é dela
que saem tanto os menus da tela quanto o cálculo do saldo.

### Divisão em parcelas

A conta é feita em centavos inteiros e o resto vai de um em um para as primeiras
parcelas, como as operadoras fazem:

```
R$ 100 em 6x  →  16,67 · 16,67 · 16,67 · 16,67 · 16,66 · 16,66  =  R$ 100,00
```

### Saldo inicial e data de referência

Em *Configurações* você define um **saldo inicial** e a **data de referência** a que
ele corresponde. Lançamentos anteriores a essa data são considerados já embutidos no
saldo — não são contados de novo.

---

## Estrutura do projeto

```
client/public/
  sistema-original.html    ← só o HTML e os estilos (1.147 linhas)
  regras-financeiras.js    ← as contas puras (testáveis, sem tela)
  importador-extrato.js    ← leitura de OFX e CSV (também pura e testável)
  monograma-ea.svg         ← a marca
  sw.js, manifest.webmanifest  ← offline e instalação no celular

  js/                      ← O SISTEMA, um arquivo por assunto
    app.js                 ← entrada: inicialização, abas e atalhos
    estado.js              ← dados, persistência, cartões, formas de pagamento
    formato.js             ← formatação e escape
    calculo.js             ← projeção, saldo, orçamento, situação das dívidas
    ui.js                  ← avisos, modal de confirmação, faixas do topo
    login.js               ← tela de acesso
    painel.js              ← orquestra a sequência de redesenho do dashboard
    painel-cards.js        ← os seis cards, orçamento e alerta de fatura
    painel-faturas.js      ← seletor de ano e tabelas de detalhe do mês
    painel-graficos.js     ← os seis gráficos (tudo que depende do Chart.js)
    tela-lancamentos.js    ← formulário, filtros, tabela
    tela-metas.js          ← metas e aportes
    tela-config.js         ← saldo inicial, cartões, categorias
    arquivos.js            ← backup JSON, planilha CSV, extrato PDF
    importacao.js          ← fluxo de importação do extrato
    eventos.js             ← delegação: traduz data-acao para as funções

testes/                    ← testes das regras e do importador
ferramentas/               ← utilitários (gerador de PDF a partir de Markdown)
docs/                      ← documentação gerada

client/src/, server/       ← ver "Aviso importante" abaixo
```

### Aviso importante sobre a arquitetura

O repositório **parece** um projeto React (React 19, Vite, Tailwind, ~60 componentes
de interface, 50+ dependências). **Nada disso executa lógica do sistema.**

O sistema é `client/public/sistema-original.html` mais os módulos em
`client/public/js/`. O projeto React existe apenas para exibi-lo dentro de um
`<iframe>`:

```
client/src/pages/Home.tsx  →  <iframe src="/sistema-original.html" />
```

Isso vem do modelo usado para gerar o projeto originalmente. Quem for mexer precisa
saber: **o React é cenário; o sistema é o HTML mais o `js/`.**

### Como os módulos se encaixam

Sem ciclos: cada camada só depende das de cima.

```
regras-financeiras.js · importador-extrato.js   (puros, testados)
                    ↑
estado.js · formato.js                          (dados e formatação)
                    ↑
calculo.js · ui.js                              (contas e peças de interface)
                    ↑
painel-cards.js · painel-faturas.js             (partes do painel)
painel-graficos.js · login.js · tela-*.js
                    ↑
painel.js                                       (orquestra o painel)
                    ↑
arquivos.js · importacao.js                     (entrada e saída de arquivo)
                    ↑
app.js · eventos.js                             (entrada e delegação)
```

Dentro do painel a ordem também é fixa: `painel.js` recalcula a projeção **uma vez**
e passa o resultado adiante — cards, faturas e gráficos consomem o mesmo dado em vez
de refazer a conta cada um. Os gráficos vêm por último e são opcionais: se o Chart.js
não carregar, os números continuam corretos, só sem os desenhos.

Duas coisas que valem saber antes de mexer:

- **O estado mutável mora só em `estado.js`.** Um módulo ES exporta binding de
  leitura: outro arquivo lê o valor atualizado, mas não consegue atribuir. Para
  escrever existe um setter (`definirMesSelecionadoGeral`, `definirLancamentos`…),
  o que também deixa rastreável quem muda o quê.
- **Não existe variável global.** O markup declara a intenção e o `eventos.js`
  traduz, por delegação:

  ```html
  <button data-acao="salvarLancamento">
  <button data-acao="removerCartao" data-arg="2">
  <select data-acao-change="alterarAnoDashboard">
  <div    data-acao="fecharEdicaoMeta" data-fundo="1">  <!-- só ao clicar no fundo -->
  ```

  Três listeners no documento cobrem a aplicação inteira, inclusive o HTML que o
  próprio JavaScript gera depois. Para ligar um botão novo bastam o atributo e uma
  linha no registro de ações.

---

## Design

A identidade se chama **Ledger Editorial** e está descrita em
[`ideas.md`](ideas.md): a ideia é parecer um livro-caixa bem cuidado, não mais um
painel genérico.

| Token | Valor | Uso |
|---|---|---|
| `ink` | `#12343b` | azul-petróleo: estrutura, cabeçalho, texto |
| `paper` | `#f5f1e9` | marfim: fundo da aplicação |
| `surface` | `#fbfaf7` | superfície dos cards |
| `copper` | `#a85f3d` | ações principais (contraste 4,8:1 com branco) |
| `copper-mark` | `#b56a45` | a cor de marca: traços e marcadores |
| `positive` / `negative` | `#34765d` / `#a13030` | receita e despesa |

Tipografia: **DM Serif Display** nos títulos, **Plus Jakarta Sans** na interface.

As cores, os raios de canto (`field` 10px, `card` 14px, `section` 20px) e as sombras
ficam definidos como tokens do Tailwind, dentro do próprio HTML. **Não crie uma
segunda camada de CSS por cima** — foi assim que a versão anterior chegou a 90
declarações `!important` disputando entre si.

O acabamento segue a referência
[make-interfaces-feel-better](.claude/skills/make-interfaces-feel-better/SKILL.md),
que está instalada no repositório: raio concêntrico, sombra no lugar de borda para
elevação, números de largura fixa, área de toque mínima de 44px e contenção de
movimento.

---

## Testes

O que decide os números fica isolado em dois módulos sem tela e sem estado
global — `regras-financeiras.js` e `importador-extrato.js`. Sobre eles rodam
**57 testes**:

```bash
pnpm test
```

Rodam em qualquer sistema operacional, em menos de um décimo de segundo.

- **Regras financeiras (28):** divisão em parcelas (varredura de 5.000 valores ×
  24 parcelas), ciclo de fatura, virada de ano, mês curto, ano bissexto e
  quitação da dívida.
- **Importador (29):** OFX 1.x e 2.x, CSV com os formatos que os bancos
  brasileiros usam, conversão de valores, datas, sugestão de categoria e
  detecção de duplicata.

**Rode antes de dar qualquer mudança nas contas por pronta.** Estes testes já
pegaram um erro de fuso horário que passou por uma revisão manual inteira.

---

## Dados e backup

Tudo fica no `localStorage` do navegador, em três chaves. **Não há servidor.**

Consequências práticas:

- Limpar os dados de navegação **apaga tudo**.
- Os dados existem em um navegador só — não sincronizam entre dispositivos.
- Aba anônima não guarda nada ao fechar.

Por isso o sistema **avisa na tela** quando não consegue gravar e **lembra de fazer
backup** se passarem 14 dias sem exportar. A importação valida o arquivo antes de
substituir qualquer coisa e guarda uma cópia do estado anterior, com botão de
desfazer.

Exporte em *Configurações → Cópia de Segurança*, em `.json` (para restaurar) ou
`.csv` (para abrir no Excel).

---

## Segurança

É um sistema local, de um usuário só, sem servidor — a maior parte dos problemas de
segurança "de manual" não se aplica. Ainda assim, seja realista sobre o que a senha
faz:

- Ela é validada no navegador e **está escrita no código**. Não há nada a
  descobrir por tentativa.
- **Quem tem acesso à máquina lê os dados sem passar pelo login**, porque eles ficam
  no armazenamento do navegador em texto claro.
- Para uso pessoal isso é aceitável. Para qualquer coisa além disso, a autenticação
  precisa ir para um servidor, com senha protegida por hash, sessão com expiração e
  limite de tentativas.

O arquivo `.project-config.json`, se existir na sua cópia, contém credenciais da
ferramenta que gerou o projeto. Ele está no `.gitignore` — **não o compartilhe**.

---

## Documentação

| Arquivo | O que é |
|---|---|
| [`MUDANCAS.md`](MUDANCAS.md) | Tudo o que mudou em relação à primeira versão, explicado sem jargão |
| [`docs/MUDANCAS.pdf`](docs/MUDANCAS.pdf) | O mesmo documento, em PDF |
| [`ANALISE-TECNICA.md`](ANALISE-TECNICA.md) | Revisão técnica completa, com arquivo:linha para cada achado |
| [`ideas.md`](ideas.md) | A direção de design original |

Para regenerar o PDF depois de editar o Markdown:

```bash
node ferramentas/md-para-pdf.mjs MUDANCAS.md docs/MUDANCAS.pdf "O que mudou no sistema" "Subtítulo"
```

---

## Roteiro

Os itens do plano original foram concluídos. O que faria sentido a seguir:

1. **Comparativo ano a ano** — hoje os gráficos mostram um ano por vez.
2. **Múltiplas contas** — existe um saldo só; conta corrente, poupança e carteira
   digital viram um número.

---

## Licença

MIT — veja [`package.json`](package.json).
