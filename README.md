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
| **Contas** | Conta corrente, poupança, carteira, investimento — cada uma com saldo próprio |
| **Transferências** | Mover dinheiro entre contas suas sem virar despesa nem receita |
| **Cartões** | Lista editável, cada um com fechamento, vencimento e cor próprios |
| **Fluxo de caixa** | A compra no cartão entra na fatura do ciclo e debita o caixa no vencimento |
| **PIX no crédito** | Gera o par entrada + dívida parcelada, vinculados entre si |
| **Metas** | Objetivos com aportes, progresso, prazo e extrato individual |
| **Painel** | 6 indicadores e 7 gráficos com detalhamento ao clicar |
| **Ano a ano** | Comparativo mês a mês contra o ano anterior, em despesas, receitas ou saldo |
| **Alertas** | Aviso de fatura vencendo nos próximos 7 dias |
| **Orçamento** | Teto mensal por categoria, com barra de consumo e aviso ao estourar |
| **Importar** | Extrato do banco em OFX ou CSV, com conferência e detecção de duplicata |
| **Saídas** | Extrato em PDF, planilha `.csv` e backup `.json` |
| **Celular** | Instalável e funciona sem internet (PWA) |

---

## Começando

**Você precisa de uma coisa só: o [Node.js](https://nodejs.org).** Baixe a versão
LTS, instale clicando em avançar, pronto. Não precisa instalar mais nada — nem
`pnpm`, nem as dependências do projeto.

Depois, abra o terminal na pasta do projeto e rode:

```bash
node ferramentas/servidor-local.mjs
```

Vai aparecer isto:

```
  Gestão Financeira rodando.

      http://localhost:4173

  Abra esse endereço no navegador. Para parar, Ctrl+C.
```

Abra `http://localhost:4173` no navegador. A senha de acesso padrão é `131208`.

<details>
<summary><strong>Como abrir o terminal na pasta certa</strong></summary>

- **Windows:** abra a pasta no Explorador de Arquivos, clique na barra de endereço,
  digite `cmd` e aperte Enter.
- **macOS:** clique com o botão direito na pasta → Serviços → "Novo Terminal na Pasta".
- **Linux:** botão direito dentro da pasta → "Abrir no Terminal".

</details>

> **Por que preciso de um servidor se é só um arquivo HTML?**
>
> Porque o JavaScript foi dividido em módulos, e o navegador se recusa a carregar
> módulo a partir de `file://` — é uma regra de segurança dele, não um defeito do
> projeto. Abrir o HTML com dois cliques mostraria uma tela em branco. Servindo por
> `http://`, tudo funciona. O servidor roda na sua máquina; nada sai dela.

> **Sobre a senha:** ela é validada no próprio navegador e está escrita no código.
> É uma tranca de armário, não um cofre — serve para evitar que alguém abra a tela
> por acidente, não para proteger os dados de quem tem acesso à máquina.
> Veja [Segurança](#segurança).

### Instalar no celular

Com o servidor rodando, descubra o IP do seu computador na rede local e abra
`http://SEU-IP:4173` no celular, na mesma rede Wi-Fi. O navegador vai oferecer
"Adicionar à tela de início" — a partir daí ele abre como aplicativo e **funciona
sem internet**.

### Para quem for mexer no código

O caminho acima basta para *usar* o sistema. Para rodar os testes e o linter,
instale as dependências de desenvolvimento:

```bash
pnpm install
```

```bash
pnpm servir     # o servidor local acima, sem depender de nada instalado
pnpm test       # 72 testes das regras financeiras e do importador
pnpm lint       # ESLint: import faltando, variável morta, atribuição a import
pnpm verificar  # lint + testes, o mesmo que a integração contínua roda
pnpm format     # formata o código com Prettier
pnpm dev        # servidor do Vite (só necessário para a casca React — veja abaixo)
```

Toda alteração enviada ao GitHub roda `lint` e `test` automaticamente
([`.github/workflows/verificar.yml`](.github/workflows/verificar.yml)). Se ficar
vermelho, não faça o merge: é dinheiro na tela.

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

### Contas e saldo inicial

Em *Configurações → Contas* você cadastra quantas contas quiser — corrente,
poupança, dinheiro em espécie, investimento — **cada uma com o seu saldo inicial**.
Todo lançamento pertence a uma conta.

A **data de referência**, uma só para todas, é a data a que esses saldos iniciais
correspondem. Lançamentos anteriores a ela são considerados já embutidos no saldo e
não são contados de novo.

No painel, o card grande mostra o total; abaixo dele vem a quebra por conta, com a
conta negativa em vermelho — porque o total pode estar positivo enquanto uma conta
específica está estourada.

### Transferência entre contas

Marque **"Transferência entre contas"** no formulário de lançamento para mover
dinheiro de uma conta sua para outra.

Isso **não é despesa nem receita.** Passar R$ 500 da corrente para a poupança muda o
saldo das duas, mas você não gastou nem ganhou nada. Se fosse lançado como uma
despesa e uma receita comuns, o ano fecharia com R$ 500 a mais gastos **e** R$ 500 a
mais ganhos, e todos os gráficos por categoria herdariam a distorção.

Por isso a transferência:

- **entra** no saldo das duas contas;
- **fica fora** dos cards de receitas e despesas, dos gráficos por categoria e por
  forma de pagamento, do orçamento, do comparativo anual e do relatório em PDF;
- aparece na tabela de lançamentos com uma etiqueta, para você não achar que sumiu;
- é gravada como **duas linhas ligadas** — excluir uma apaga a outra, senão sobraria
  dinheiro entrando sem sair de lugar nenhum.

No CSV exportado há uma coluna `Transferência` (Sim/Não), porque numa planilha você
vai somar a coluna Valor e a soma sairia inflada sem ela.

### Comparativo ano a ano

O card *Comparativo com o ano anterior* põe os dois anos lado a lado, mês a mês, em
**despesas**, **receitas** ou **saldo**.

Um detalhe que muda o número: **quando o ano ainda está em curso, os totais somam só
até o mês de hoje nos dois lados.** Comparar os 12 meses do ano passado contra os
meses já vividos deste ano e chamar a diferença de "queda" seria falso — os meses que
faltam não são economia, são futuro. O card escreve o período usado (`Jan–Set`) para
não haver dúvida. O gráfico continua mostrando os 12 meses.

Variação sobre base zero mostra um traço, não "100%": sair de R$ 0 para R$ 500 é
aumento a partir do nada, e qualquer percentual ali seria invenção.

---

## Estrutura do projeto

```
client/public/
  sistema-original.html    ← só o HTML e os estilos (1.259 linhas; eram 4.478)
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
    painel-graficos.js     ← os seis gráficos do painel (tudo que depende do Chart.js)
    painel-comparativo.js  ← o comparativo ano a ano
    tela-lancamentos.js    ← formulário, filtros, tabela
    tela-metas.js          ← metas e aportes
    tela-config.js         ← data de referência, cartões, categorias, orçamento
    tela-config-contas.js  ← cadastro de contas
    arquivos.js            ← backup JSON, planilha CSV, extrato PDF
    importacao.js          ← fluxo de importação do extrato
    eventos.js             ← delegação: traduz data-acao para as funções

testes/                    ← testes das regras, do importador e do service worker
ferramentas/
  servidor-local.mjs       ← o servidor estático sem dependências (pnpm servir)
  md-para-pdf.mjs          ← gerador de PDF a partir de Markdown
docs/                      ← documentação gerada
.github/workflows/         ← integração contínua: lint + testes a cada push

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
painel-graficos.js · painel-comparativo.js
login.js · tela-*.js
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
global — `regras-financeiras.js` e `importador-extrato.js`. Sobre eles, mais o
service worker, rodam **72 testes**:

```bash
pnpm test
```

Rodam em qualquer sistema operacional, em menos de um décimo de segundo.

- **Regras financeiras (38):** divisão em parcelas (varredura de 5.000 valores ×
  24 parcelas), ciclo de fatura, virada de ano, mês curto, ano bissexto,
  quitação da dívida, variação percentual e período comparável entre dois anos.
- **Importador (29):** OFX 1.x e 2.x, CSV com os formatos que os bancos
  brasileiros usam, conversão de valores, datas, sugestão de categoria e
  detecção de duplicata.
- **Service worker (5):** conferem que a lista de arquivos guardados para uso
  offline bate com os que existem em disco. É uma lista escrita à mão, e o erro
  de esquecer um módulo nela é invisível em desenvolvimento (sempre tem rede) e
  catastrófico para quem instalou o app no celular.

**Rode antes de dar qualquer mudança nas contas por pronta.** Estes testes já
pegaram um erro de fuso horário que passou por uma revisão manual inteira.

Além deles, `pnpm lint` roda o ESLint com foco em erro, não em estilo. Duas regras
se pagam sozinhas: `no-import-assign` (atribuir a um import lança em tempo de
execução, e só quando aquela linha roda — foi o bug que derrubava o painel e que
passou por revisão manual e pelos testes) e `no-undef` (função usada sem o import
correspondente, o erro mais provável num sistema dividido em módulos).

---

## Dados e backup

Tudo fica no `localStorage` do navegador, em três chaves. **Não há servidor** — os
dados nunca saem da sua máquina.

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

Todos os itens do plano original e os dois seguintes — comparativo ano a ano e
múltiplas contas — foram concluídos. O que faria sentido a seguir:

1. **Retirar o peso morto do React.** O repositório carrega 50+ dependências e ~60
   componentes de interface que não executam nada (veja o aviso sobre a arquitetura
   acima). Removê-los encolheria o projeto sem mudar uma linha do que funciona — mas
   é uma decisão de quem for manter, não uma correção.
2. **Detecção de duplicata por conta.** Hoje a importação não olha a conta: duas
   transações de mesmo dia, valor e descrição em contas diferentes seriam marcadas
   como repetidas. O identificador do banco (FITID), quando o extrato traz, não tem
   esse problema. Como a tela de conferência põe uma pessoa no meio do caminho — a
   marca vem desmarcada e visível —, o risco é baixo.
3. **Autenticação de verdade,** se algum dia o sistema sair da máquina de uma pessoa
   só. Veja [Segurança](#segurança).

---

## Licença

MIT — veja [`package.json`](package.json).
