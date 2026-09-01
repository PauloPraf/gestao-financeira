# O que mudou no sistema

Este documento explica, do começo ao fim, tudo o que foi alterado no seu projeto a
partir do arquivo `.zip` que você mandou. Foi escrito para ser lido por inteiro,
sem exigir que você saiba programar.

A ordem é a da importância: primeiro o que estava fazendo o sistema mostrar números
errados, depois o que passou a existir, depois a aparência, e por último as coisas
de bastidor. A **Parte 6** conta o trabalho mais recente — várias contas,
transferências, comparativo ano a ano — e a revisão final em que passei o projeto
inteiro procurando defeito.

Se você só puder ler uma seção, leia a **Parte 1**. Se puder ler duas, a **Parte 6**.

Para instalar e rodar, o passo a passo está no `README.md` e também no fim deste
documento, na Parte 8.

---

## Sumário

- [Antes de tudo: uma ação de segurança](#antes-de-tudo-uma-acao-de-seguranca)
- [Parte 1 — As contas estavam erradas](#parte-1--as-contas-estavam-erradas)
- [Parte 2 — Funcionalidades novas](#parte-2--funcionalidades-novas)
- [Parte 3 — A aparência](#parte-3--a-aparencia)
- [Parte 4 — Acessibilidade](#parte-4--acessibilidade)
- [Parte 5 — Bastidor: segurança, testes e organização](#parte-5--bastidor-seguranca-testes-e-organizacao)
- [Parte 6 — O que veio depois: contas, comparativo e a revisão final](#parte-6--o-que-veio-depois-contas-comparativo-e-a-revisao-final)
- [Parte 7 — O que NÃO foi feito, e por quê](#parte-7--o-que-nao-foi-feito-e-por-que)
- [Parte 8 — Como mexer daqui em diante](#parte-8--como-mexer-daqui-em-diante)

---

## Antes de tudo: uma ação de segurança

O arquivo `.project-config.json`, que veio dentro do zip, contém **credenciais reais
da sua conta Manus**: um segredo de sessão (`JWT_SECRET`), duas chaves de API e um
token que dá acesso de escrita ao repositório do projeto.

Elas não vazaram pelo Git — o `.gitignore` já as protegia. Vazaram **pelo próprio
zip**: quem recebeu o arquivo tem as chaves.

**O que fazer:** entre na sua conta Manus e revogue/rotacione essas credenciais.
Ao compartilhar o projeto de novo, apague antes o `.project-config.json` e a pasta
`.manus/`.

Junto disso, o pacote também trazia dados pessoais em texto puro: seu nome no
rodapé, **a senha impressa na tela de recuperação** e a resposta secreta (`2017`,
ano de conclusão do ensino médio — o que estreita bastante a sua data de
nascimento). A senha na tela foi removida; o resto continua sendo dado seu, mas
agora vem da configuração em vez de estar cravado no código.

---

## Parte 1 — As contas estavam erradas

Esta é a parte que mais importa, porque é um sistema de dinheiro.

### 1.1 O "Caixa Disponível" mostrava mais dinheiro do que você tinha

**O problema.** O sistema tinha uma lista de formas de pagamento que "saem do
caixa": PIX, transferência, boleto, débito e dinheiro. **Cartão de crédito e
financiamento não estavam nessa lista** — e não existia, em lugar nenhum do
código, a ideia de *pagar a fatura*.

Consequência: uma compra no cartão entrava nas despesas do mês, aparecia nos
gráficos… e nunca saía do saldo. Em mês nenhum. O caixa só crescia.

Dava para ver isso na tela de abertura, com os dados de demonstração:

| Card | Mostrava |
|---|---|
| Caixa Disponível | **R$ 6.300,00** |
| Receitas do mês | R$ 5.500,00 |
| Despesas do mês | R$ 1.680,00 |

Saldo inicial R$ 2.000 + R$ 5.500 − R$ 1.680 = **R$ 5.820**, não R$ 6.300. Os três
cards da mesma tela não fechavam entre si, por R$ 480 — exatamente as parcelas de
cartão que entravam em "Despesas" e não saíam do "Caixa".

Num uso real, se você gastasse R$ 3.000 no Santander ao longo de três meses e
pagasse as faturas normalmente pelo banco, o sistema mostraria R$ 3.000 a mais do
que você tem na conta.

E o caso mais irônico: uma operação de **PIX no crédito** de R$ 1.000 que custa
R$ 120 de juros aparecia no caixa como **+R$ 1.000 e mais nada**. O sistema que
você criou justamente para controlar antecipação era o que mais escondia o custo
dela.

**Como funciona agora.** A compra no cartão entra na fatura do ciclo, e a fatura
**inteira debita o caixa no dia do vencimento**. Financiamento sai na própria
parcela, porque não tem fatura. Você não precisa fazer nada de diferente: continua
lançando só as compras.

Com os mesmos dados de demonstração, o saldo agora anda assim:

| Mês | Saldo | Por quê |
|---|---|---|
| Jun/2026 | R$ 5.450 | saiu o aluguel (PIX), a 1ª parcela do financiamento e a fatura de maio do Santander |
| Jul/2026 | R$ 4.970 | entrou a 1ª parcela da dívida de PIX no crédito |
| Ago/2026 | R$ 4.490 | 2ª parcela |
| Out/2026 | R$ 3.930 | todas as faturas quitadas |

Cada um desses números foi conferido à mão.

### 1.2 O card principal agora mostra o que estava escondido

Só corrigir a conta não bastava: o saldo sozinho ainda dá a impressão de mais
dinheiro do que está livre, porque parte dele já tem destino.

O card do caixa ganhou duas linhas novas:

- **A pagar em faturas** — tudo o que você já gastou no cartão e ainda não venceu.
- **"Sobram R$ X depois de quitar as faturas em aberto"** — a frase que responde a
  pergunta que você realmente faz ao olhar o painel.

### 1.3 O dia de fechamento do cartão não fazia nada

Você preenchia três campos por cartão: **Dia Início**, **Dia Fim** e **Venc.**

Só o "Dia Início" era usado. Mudar o fechamento de 6 para 28 **não alterava nada**
no sistema — testei antes de corrigir.

**Como funciona agora.** O fechamento passou a ser a fonte da verdade: o ciclo abre
no dia seguinte ao fechamento, que é como cartão funciona de verdade. O campo
"Dia Início" **sumiu da tela**, porque eram dois números que podiam se contradizer
sem que nada avisasse.

No lugar entrou uma frase que explica o comportamento em português:

> *Compras até o dia 6 de agosto entram na fatura que fecha no dia 6 e sai do caixa
> no dia 12 de setembro.*

### 1.4 A "Data de referência" era ignorada

O campo era salvo, aparecia na tela e **nunca era usado em cálculo nenhum**. Se
você definisse "saldo inicial de R$ 2.000 em 01/06/2026" e lançasse algo de março,
esse lançamento era somado por cima do saldo inicial — contando duas vezes.

Agora a data delimita de verdade: lançamentos anteriores a ela são considerados já
embutidos no saldo inicial.

### 1.5 As parcelas não somavam o total

O sistema dividia o valor e arredondava, repetindo o mesmo número em todas as
parcelas. O resultado não fechava:

| Compra | O que o sistema fazia | Erro |
|---|---|---|
| R$ 100 em 3x | 33,33 × 3 = **99,99** | falta 1 centavo |
| R$ 100 em 6x | 16,67 × 6 = **100,02** | sobram 2 centavos |
| R$ 1.000 em 7x | 142,86 × 7 = **1.000,02** | sobram 2 centavos |

Centavos, mas em um livro-caixa eles se acumulam e o total nunca bate com a fatura
do banco.

**Como funciona agora.** A conta é feita em centavos inteiros e o resto é
distribuído de um em um nas primeiras parcelas, como as operadoras fazem. R$ 100 em
6x vira `16,67 · 16,67 · 16,67 · 16,67 · 16,66 · 16,66` — soma exata.

Isso está coberto por um teste automático que varre 5.000 valores diferentes em até
24 parcelas.

### 1.6 A projeção perdia a virada do ano

O sistema só projetava os 12 meses do ano selecionado no painel. Uma fatura que
vencesse em janeiro do ano seguinte simplesmente não era contada no saldo. O mesmo
valia para o alerta de vencimento: em 28 de dezembro, uma fatura de 3 de janeiro
não gerava aviso nenhum.

Os dois foram corrigidos.

### 1.7 O extrato PDF contradizia o painel

Uma compra de R$ 3.600 em 12x aparecia como **R$ 3.600 de despesa** no extrato de
julho e **R$ 300** no painel do mesmo mês. Os dois números estavam certos em bases
diferentes, mas nada na página dizia isso — e quem recebesse o extrato veria uma
contradição.

O extrato continua sendo o que faz sentido para ele (a lista do que foi lançado,
por data e valor total), mas agora **declara a base de leitura** e traz o saldo em
caixa da data final, calculado pela mesma regra do painel.

### 1.8 A data do lançamento podia sair com o dia de amanhã

O sistema usava o relógio em **UTC** para preencher a data padrão do formulário.
No Brasil, entre 21h e meia-noite, isso devolve a data do dia seguinte.

Não é teórico: durante o trabalho, já passava das 21h, e dava para ver o sistema
antigo dizendo `01/09` enquanto o correto era `31/08`.

Estava em 7 pontos diferentes, incluindo a data dos aportes das metas. Todos
corrigidos.

### 1.9 O filtro "Quitada" nunca devolvia nada

O filtro de situação oferecia "Quitada", mas o campo era gravado sempre como
"Em Aberto" e nenhuma função do sistema o alterava. Filtrar por "Quitada"
devolvia zero resultados. Sempre.

**Como funciona agora.** A situação é **calculada**: uma dívida de cartão está
quitada quando a fatura da última parcela já venceu. E ganhou coluna própria na
tabela de registros.

---

## Parte 2 — Funcionalidades novas

### 2.1 Editar lançamento

Antes não existia. Errou R$ 65 no lugar de R$ 650 no supermercado? Tinha que apagar
e redigitar os nove campos.

Agora cada linha da tabela tem um botão de lápis, que abre uma janela com data,
valor, descrição, categoria, forma de pagamento, parcelas e observação.

**Detalhe importante:** em lançamentos que fazem parte de uma operação de PIX no
crédito, a forma de pagamento e as parcelas ficam travadas — o resto continua
editável. Isso evita desmontar o par entrada/dívida.

### 2.2 Despesas fixas (todo mês)

Era a maior lacuna do sistema. O formulário só oferecia "À Vista" e "A Prazo", e
"A Prazo" é o **oposto** de uma despesa fixa: parcelar R$ 1.200 em 12x dá R$ 100 por
mês e acaba; aluguel de R$ 1.200 não divide nada e não termina. Na prática, aluguel
e assinaturas tinham que ser redigitados todo mês.

**Como funciona.** No campo "Termo de Pagamento" existe agora a opção
**"Fixo (todo mês)"**, com uma data-limite opcional ("Repetir até").

- Na tabela de registros aparece **uma linha só**, com a etiqueta "Todo mês".
- Nos cálculos e gráficos, a despesa se repete automaticamente todo mês.
- Se o lançamento for no dia 31, em meses de 30 dias ele cai no último dia — não
  vaza para o mês seguinte.

Exemplo verificado: uma assinatura de R$ 50 a partir de junho leva o caixa de
R$ 5.450 para R$ 5.400 em junho, R$ 4.870 em julho, R$ 4.340 em agosto e R$ 3.580
em dezembro.

### 2.3 Cartões viraram uma lista que você mesmo edita

Santander e Bradesco não eram uma lista — eram **dois blocos fixos escritos à mão**,
citados em 72 linhas do arquivo. Abrir um Nubank não era preencher um campo: era
caçar e replicar dezenas de trechos de código.

**Como funciona agora.** Em *Configurações → Cartões de crédito* você tem uma lista:

- **Adicionar cartão** — cria um cartão novo, com uma cor própria.
- **Nome** — editável. Se você renomear, **todos os lançamentos daquele cartão são
  atualizados junto**, automaticamente.
- **Fechamento e Vencimento** — cada cartão com o seu próprio ciclo, e a frase
  explicativa embaixo se atualiza enquanto você digita.
- **Remover** — avisa quantos lançamentos existem naquele cartão. **Nada é
  apagado**: os lançamentos ficam, e uma faixa amarela avisa que existem registros
  apontando para um cartão que saiu da lista (eles passam a ser calculados pelo
  ciclo do primeiro cartão até você recadastrar com o mesmo nome).

A cor do cartão vale para tudo: o gráfico de faturas ganha uma linha por cartão, o
alerta de vencimento usa a mesma cor, e o painel de detalhe também.

Seus dados atuais foram **migrados automaticamente** na primeira abertura: os dois
cartões antigos viraram os dois primeiros itens da lista, com as mesmas datas. Os
lançamentos não mudaram.

### 2.4 Exportar para planilha (.csv)

Antes só existiam o backup em JSON (formato de máquina, não abre no Excel) e o PDF
(não é editável). Faltava a saída para quando você quiser fazer uma conta que o
sistema não faz, ou mandar para alguém.

O botão está em *Configurações → Cópia de Segurança*. O arquivo sai com ponto e
vírgula como separador e vírgula decimal — que é o que o Excel em português espera —
e com a acentuação correta.

### 2.5 Funciona no celular, sem internet

O sistema sempre foi 100% local: os dados ficam no navegador e as contas rodam nele.
Ele só não abria sem internet porque o visual, os gráficos, os ícones e as fontes
vinham da rede.

Agora ele pode ser **instalado no celular** (o navegador oferece "Adicionar à tela
de início") e **abre sem sinal**.

### 2.6 Excluir agora pergunta antes

O "×" da tabela apagava na hora e gravava, sem confirmação e sem desfazer — num
alvo pequeno, colado na borda de uma tabela que rola de lado. Enquanto isso, o botão
"Limpar tudo" já confirmava.

Agora a confirmação nomeia o item e o valor:

> *Excluir "Supermercado Mensal" de R$ 650,00? Esta ação não pode ser desfeita.*

E dá para cancelar com a tecla **Esc**.

### 2.7 A operação de PIX no crédito ficou inteira

Uma operação de PIX no crédito gera dois registros: a entrada do dinheiro e a
dívida parcelada no cartão. Eles não tinham nenhuma ligação entre si — apagar a
entrada deixava a fatura de R$ 1.120 órfã no cartão, sem origem.

Agora os dois ficam vinculados. Ao excluir um, o sistema avisa que vai remover a
operação inteira e remove os dois.

### 2.8 Importar backup ficou seguro

A verificação anterior era só "existem as duas chaves". Um arquivo com configurações
vazias passava, **era gravado antes de a tela ser desenhada**, e o sistema
quebrava — sem caminho de volta pela interface, porque o dado ruim já estava salvo.

Agora:

- O arquivo é conferido de verdade antes de qualquer coisa (datas, valores, tipos,
  categorias, cartões). Se algo estiver errado, o sistema recusa e diz o quê.
- Antes de substituir, ele guarda uma cópia do estado anterior.
- Aparece um botão **"Desfazer última importação"** nas Configurações.

### 2.9 O sistema avisa quando não consegue salvar

Antes, se o navegador bloqueasse o armazenamento (aba anônima, restrição do
sistema) ou a memória enchesse, o erro ia para um lugar que ninguém abre e **o
aviso verde "Lançamento adicionado!" aparecia do mesmo jeito**. Você acreditava que
tinha salvo.

Agora aparece uma faixa vermelha no topo explicando o que está acontecendo e o que
fazer.

### 2.10 Lembrete de backup

Sem servidor, o backup manual é a única cópia que existe. Se você nunca exportou,
ou se a última vez passou de 14 dias, aparece uma faixa no topo com um botão para
exportar na hora.

### 2.11 Orçamento por categoria

Antes o sistema era um retrovisor: respondia "quanto gastei em Alimentação?" mas não
"posso gastar mais este mês?". É a diferença entre contabilidade e orçamento.

**Como funciona.** Em *Configurações → Categorias*, ao lado de cada categoria há um
campo de teto mensal. Deixar em branco significa sem limite, que é como era antes.

No painel aparece um bloco **Orçamento do mês** com, para cada categoria que tem
teto: quanto foi gasto, quanto sobra, a porcentagem e uma barra. Verde até 80%,
âmbar de 80 a 100%, vermelho acima — e o rótulo diz por escrito ("R$ 300,00
disponível" ou "R$ 200,00 acima"), para não depender só da cor.

O consumo usa **a mesma base do card "Despesas"**: parcela e fatura contam no ciclo
certo, não o valor cheio na data da compra. Se fosse diferente, o orçamento
discordaria do card logo ao lado.

### 2.12 Importar o extrato do banco

Digitar lançamento a lançamento é a maior causa de abandono em sistema de finanças
pessoais.

**Como funciona.** Em *Configurações → Cópia de Segurança*, o botão "Importar
extrato do banco" aceita:

- **OFX** — o formato que os bancos oferecem para download, tanto o antigo (1.x)
  quanto o novo (2.x).
- **CSV** — o formato é detectado sozinho: separador `;`, `,` ou tabulação, colunas
  achadas pelo nome no cabeçalho, valores em `1.234,56` ou `1234.56`, datas em
  `dd/mm/aaaa` ou `aaaa-mm-dd`. Funciona também com bancos que separam débito e
  crédito em duas colunas.

**Nada entra automaticamente.** Abre uma tela de conferência onde você marca o que
importar, ajusta a categoria e escolhe a forma de pagamento. Isso é proposital: um
extrato traz transferência entre contas suas, estorno e — o mais importante — o
**pagamento da fatura do cartão**, que **não pode** virar despesa nova, porque a
fatura já é calculada a partir das compras. Importá-la contaria o gasto duas vezes.
A tela avisa isso explicitamente.

**Duplicatas.** O sistema reconhece o que já existe pelo identificador que o banco
dá à transação (FITID); sem ele, por data + valor + as primeiras palavras da
descrição. Vêm desmarcadas, e o botão "marcar todos" não as ressuscita — seria o
jeito mais fácil de duplicar o histórico inteiro sem perceber. Se você importar o
mesmo arquivo duas vezes, o botão de confirmar simplesmente fica desabilitado.

**Categoria sugerida.** O sistema aprende com o que você já lançou: monta um índice
de palavra para categoria mais usada. Se "SUPERMERCADO" sempre virou Alimentação, a
próxima importação já sugere Alimentação. Quando não sabe, deixa em branco em vez de
chutar.

### 2.13 Metas: editar sem pop-up do navegador

Editar uma meta abria **duas caixinhas do sistema operacional em sequência**, uma
por campo — e nem dava para editar o prazo ou a observação. Excluir usava outra
caixinha dessas, que alguns navegadores de celular simplesmente ignoram.

Agora as duas usam janelas do próprio sistema, com os quatro campos editáveis.

---

## Parte 3 — A aparência

### 3.1 A identidade visual que você desenhou nunca tinha aparecido

Este é o achado mais curioso de toda a revisão.

O seu `ideas.md` especifica a direção "Ledger Editorial", com as fontes
**DM Serif Display** (títulos) e **Plus Jakarta Sans** (interface).

**Nenhuma das fontes carregava.** Por dois erros independentes, cada um de uma
linha:

1. O endereço da fonte Inter usava `wght=` no lugar de `wght@`. O Google Fonts
   rejeita e devolve erro.
2. A importação das outras duas estava no meio do arquivo de estilo. Pela regra da
   linguagem, esse tipo de importação só vale no topo — o navegador descartava a
   linha inteira, em silêncio.

O sistema rodava em Arial e Times New Roman. Todo o caráter editorial que você
descreveu nunca foi visto por ninguém, nem por você.

Corrigido. As três fontes agora carregam.

### 3.2 O logo estava quebrado

O monograma era referenciado em cinco lugares (login, cabeçalho, favicon e o
cabeçalho do PDF), mas **a imagem não veio no pacote**. Eram quatro erros 404 a cada
abertura.

Criei um monograma novo em SVG, seguindo a "Proposta 1 — Editorial Geométrica" do
seu próprio `monograma-propostas.md`: o **E** como três réguas de livro-caixa em
marfim, o **A** como traço ascendente em cobre, sobre azul-petróleo. São 700 bytes
e escala sem perder qualidade.

### 3.3 Errar a senha não dava nenhum sinal

Você digitava a senha errada, o campo era limpo e **nada acontecia**. A leitura
natural é "o sistema travou". Era a primeira tela do produto.

A mensagem de erro existia — era criada e ficava escondida, porque estava dentro de
uma parte da página que fica invisível durante o login.

### 3.4 Seis camadas de estilo brigando entre si

O arquivo tinha seis blocos de estilo empilhados, cada um sobrescrevendo o anterior
com **90 usos de `!important`** e endereços frágeis como
`header > div:first-child > div:first-child`.

Isso não era detalhe estético: era a causa raiz de vários problemas. Um exemplo — o
anel que mostra qual campo está selecionado tinha sido substituído por um brilho de
**13% de opacidade**, praticamente invisível, especialmente na tela de login escura.

Tudo foi substituído por **um sistema de design único**, com as cores, os cantos e
as sombras definidos em um lugar só. Foram 452 substituições no código. Os
`!important` caíram de **90 para 12**, e os 12 restantes são técnicos.

### 3.5 A cor da marca reprovava em contraste

O cobre `#B56A45`, que o seu `ideas.md` reserva para ações principais, dá contraste
de **4,1:1** com texto branco — abaixo do mínimo recomendado (4,5:1). Na tela do
celular sob sol, o texto do botão principal fica difícil de ler.

Criei um cobre um pouco mais escuro (`#A85F3D`, 4,8:1) para os botões, e mantive o
cobre original da marca para traços, marcadores e detalhes — onde ele não é fundo de
texto pequeno.

### 3.6 O painel não tinha hierarquia

Os seis cards do topo tinham exatamente as mesmas cores e o mesmo tamanho. O olho
não tinha onde pousar: **"Caixa Disponível"** — o número que responde à sua pergunta
real — competia de igual para igual com "Juros".

Agora o caixa é o card principal: fundo azul-petróleo, número em fonte editorial
grande (mais que o dobro dos outros), ocupando duas colunas. Os outros cinco ficam
como satélites.

### 3.7 Detalhes de acabamento

Aplicando os princípios da referência de design que o Paulo usou:

- **Números de largura fixa** em todos os valores. Antes, ao trocar de mês, os
  números "pulavam" na tela porque cada dígito tinha largura diferente.
- **Cantos concêntricos**: quando uma caixa está dentro de outra, o canto de fora
  tem que ser o de dentro mais o espaçamento. É um dos detalhes que mais fazem uma
  interface "parecer errada" sem que se saiba por quê.
- **Sombras em camadas** no lugar de bordas para dar profundidade; bordas mantidas
  só onde separam coisas de verdade.
- **Área de toque mínima de 44 pixels** em todos os botões — antes havia botões de
  32 e 36.
- **Animações contidas**: transições curtas, sempre com um sinal visual junto (cor,
  ícone), e desligadas para quem configurou o sistema para reduzir movimento — o que
  o seu `ideas.md` pedia e o código não fazia.

### 3.8 Português do Brasil

O sistema estava marcado como português de Portugal e misturava "palavra-passe",
"telemóvel", "ficheiro" e "introduza" com "senha", "celular" e "registros".

O efeito colateral era visível no dinheiro: com a configuração de Portugal, todo
valor acima de mil aparecia como **`R$ 6 300,00`** (com espaço). Agora sai
**`R$ 6.300,00`**.

### 3.9 O zoom estava bloqueado

A página proibia aumentar com os dedos no celular. Numa interface cheia de texto de
9 a 11 pixels, isso é sério — e reprova numa regra básica de acessibilidade. Foi
liberado.

---

## Parte 4 — Acessibilidade

Este bloco é sobre conseguir usar o sistema com leitor de tela, só com o teclado, ou
com baixa visão.

| O que | Antes | Agora |
|---|---|---|
| Campos com rótulo ligado | 5 de 45 | **51 de 51** |
| Cabeçalhos de tabela identificados | 0 de 24 | **30 de 30** |
| Botões abaixo de 44px | 14 | **0** |
| Gráficos descritos | 0 de 6 | **6 de 6** |
| Zoom no celular | bloqueado | liberado |

Alguns detalhes:

- **Rótulos.** Os textos ao lado dos campos existiam, mas eram apenas texto solto,
  sem ligação com o campo. Agora clicar no rótulo coloca o cursor no campo, e um
  leitor de tela anuncia "Valor Total" em vez de só "caixa de edição".
- **Janelas.** As três janelas do sistema eram caixas genéricas: o teclado
  continuava navegando pela página atrás, e não fechavam com Esc. Agora o foco vai
  para o botão certo ao abrir, volta para onde estava ao fechar, e **Esc fecha**.
- **Gráficos.** Eram seis áreas de desenho vazias — para um leitor de tela, metade
  do painel simplesmente não existia. Agora cada gráfico se anuncia com os valores,
  por exemplo: *"Distribuição de despesas por categoria. MORADIA: R$ 1.200,00;
  OUTROS: R$ 1.120,00; ALIMENTAÇÃO: R$ 650,00."*
- **Avisos.** As mensagens que aparecem no canto da tela agora são anunciadas.

---

## Parte 5 — Bastidor: segurança, testes e organização

### 5.1 O projeto virou um repositório Git

Não havia histórico nenhum. Toda alteração era uma aposta: se algo quebrasse, não
havia como voltar.

Agora são **28 commits**, um por correção, cada um explicando o problema, a solução
e como foi verificado. O primeiro commit é o seu código original, intocado — dá para
comparar qualquer coisa com o ponto de partida.

### 5.2 Testes automáticos das contas

O projeto tinha três scripts que abriam o navegador para ver se a tela aparecia.
Eles não testavam se as **contas estavam certas**, dependiam de um servidor já
ligado e só rodavam em Linux. E o `package.json` nem tinha um comando de teste.

As regras que decidem os números (divisão em parcelas, ciclo de fatura, vencimento,
situação da dívida) foram tiradas de dentro do HTML para um arquivo próprio,
`regras-financeiras.js`. Sobre ele foram escritos **28 testes**, que rodam em
qualquer computador em menos de um décimo de segundo (hoje são 72 no total — veja a
Parte 6):

```bash
pnpm test
```

**Os testes acharam um problema que a leitura manual não pegou:** a comparação de
datas usava o relógio em UTC, e a dívida aparecia como "Em Aberto" no próprio dia
do vencimento. Foi a partir daí que descobri que o mesmo erro estava em outros
7 pontos do sistema.

### 5.3 Segurança

Sendo justo: é um sistema local, de um usuário só, sem servidor. A maior parte dos
problemas de segurança "de manual" não se aplica. Mas vale ser preciso.

- **A senha continua sendo uma tranca de armário, não um cofre.** Ela está escrita
  no código que roda no seu navegador. O risco real *não* é alguém descobri-la por
  tentativa — é que não há nada a descobrir. Para uso pessoal isso é aceitável,
  desde que você saiba: **quem tiver acesso ao seu computador vê os dados sem
  passar pelo login**. O que mudou é que a senha **não é mais impressa na tela** de
  recuperação, e o seu nome saiu da tela de acesso.
- **Textos digitados por você** (descrição, categoria) eram inseridos direto no HTML
  da página e do PDF. Uma descrição legítima como `Reforma <cozinha>` quebrava a
  célula da tabela. Agora tudo passa por uma função de limpeza — que já existia no
  arquivo, mas era usada só nas metas.
- **Falso alarme, para você não perder tempo:** o servidor incluído no projeto
  (`server/index.ts`) *não* tem problema de acesso a arquivos. Verifiquei.

### 5.4 Uma coisa que já estava boa

Vale dizer: os **filtros avançados** da tabela de registros (busca livre, período,
tipo, categoria, forma, faixa de valor, contador de resultados, limpar tudo) estão
genuinamente bem feitos. Não mexi na lógica deles.

O mesmo vale para a modelagem do **PIX no crédito** — gerar automaticamente o par
entrada + dívida parcelada é uma decisão de produto de quem entende o próprio
problema, e nenhum app de mercado brasileiro faz isso.

---

## Parte 6 — O que veio depois: contas, comparativo e a revisão final

As duas ideias que tinham ficado anotadas no `todo.md` foram feitas, e no fim passei
o repositório inteiro em revisão, arquivo por arquivo, procurando defeito. Esta parte
conta as três coisas.

### 6.1 Várias contas, não um saldo só

**Como era.** O sistema tinha um número solto chamado "saldo inicial" e assumia que
todo o seu dinheiro morava no mesmo lugar. Se você tem conta corrente, poupança e
dinheiro na carteira, os três apareciam somados num total único — e não dava para
saber se a conta do aluguel ia virar antes do dia 5.

**Como ficou.** Em *Configurações → Contas* você cadastra quantas quiser. Cada uma
tem nome, tipo (corrente, poupança, dinheiro em espécie, investimento) e **o seu
próprio saldo inicial**. Todo lançamento passa a pertencer a uma conta, e o
formulário tem um campo para escolher qual.

No painel, o card grande continua mostrando o total. Embaixo dele aparece a quebra
por conta — e uma conta no vermelho fica em vermelho, porque o total pode estar
positivo enquanto uma conta específica está estourada. Esse bloco só aparece se você
tiver mais de uma conta; com uma só ele repetiria o número de cima.

**Nada mudou de valor nos seus dados.** Na primeira vez que o sistema abrir, ele cria
uma conta chamada "Conta principal" com exatamente o saldo que já estava lá, e marca
todos os seus lançamentos como sendo dela. Se você nunca cadastrar uma segunda conta,
não vai notar diferença nenhuma.

Na tabela de lançamentos há uma coluna **Conta** e um filtro por conta. Ao importar um
extrato, o sistema pergunta de qual conta ele é — sem isso, quem importa de dois
bancos jogaria tudo na primeira.

### 6.2 Transferência entre contas

Esta parte é a que mais importa entender, porque sem ela a funcionalidade acima
**mentiria**.

Imagine passar R$ 500 da conta corrente para a poupança. Você não gastou nada e não
ganhou nada — o dinheiro só mudou de lugar. Mas se isso fosse lançado como uma
despesa (saindo da corrente) e uma receita (entrando na poupança), o ano fecharia com
R$ 500 a mais gastos **e** R$ 500 a mais ganhos. Seus gráficos por categoria
mostrariam um gasto que não existiu, e o orçamento acusaria consumo de um teto por
dinheiro que continua seu.

Por isso existe a caixa **"Transferência entre contas"** no formulário. Marcando ela,
o sistema esconde os campos que não fazem sentido (tipo, categoria, forma de
pagamento, parcelamento — nenhum se aplica) e pede só de onde sai e para onde vai.

A transferência então:

- **muda o saldo das duas contas**, porque isso aconteceu de verdade;
- **fica de fora** dos cards de receitas e despesas, dos gráficos por categoria e por
  forma de pagamento, do orçamento, do comparativo anual e do relatório em PDF;
- **aparece na tabela** com uma etiqueta "Transferência", para você não achar que ela
  sumiu;
- é gravada como **duas linhas ligadas entre si** — apagar uma apaga a outra, senão
  sobraria dinheiro entrando sem sair de lugar nenhum.

Na planilha `.csv` exportada há uma coluna `Transferência` com Sim/Não, porque no
Excel você vai somar a coluna Valor e o total sairia inflado sem esse aviso.

> **Conferido na mão:** transferi R$ 300 da corrente para a poupança. Corrente foi de
> R$ 20.900 para R$ 20.600, poupança de R$ 500 para R$ 800, o total ficou nos mesmos
> R$ 21.400, e as despesas e receitas do mês não se moveram um centavo.

### 6.3 Comparativo ano a ano

**Como era.** Os gráficos mostravam um ano por vez. Trocar o seletor de ano
redesenhava tudo e o ano anterior sumia. Dava para saber quanto você gastou em março,
mas não se março foi melhor ou pior que o março passado — que costuma ser a pergunta
de verdade.

**Como ficou.** Um card novo no painel põe os dois anos lado a lado, mês a mês, com
três botões: **Despesas**, **Receitas** ou **Saldo**. Acima do gráfico ficam os
totais dos dois anos e a variação percentual entre eles.

Duas decisões nesse card mudam o número que você vê, e vale saber quais:

**Primeira: o ano em curso só é comparado até hoje.** Quando você está em setembro de
2026, somar os 12 meses de 2025 contra os 9 meses que 2026 tem e anunciar uma "queda"
é falso — os três meses que faltam não são economia, são futuro. Com os dados de
teste, essa era exatamente a diferença entre **−39,5%** (mentira) e **−16,7%**
(verdade). Os totais agora fecham no mês de hoje **dos dois lados**, e o card escreve
o período usado (`Jan–Set`) para não restar dúvida. O gráfico continua desenhando os
12 meses, porque ver o ano passado inteiro ao lado é informação boa.

**Segunda: variação sobre zero mostra um traço, não "100%".** Sair de R$ 0 para
R$ 500 não é um aumento de 100% — é um aumento a partir do nada, e qualquer
percentual ali seria invenção.

O verde e o vermelho seguem a métrica: em despesas, gastar mais é ruim; em receitas e
saldo, mais é melhor. Sem isso a cor diria o oposto em dois dos três modos.

Se o ano anterior não tiver lançamento nenhum, o card mostra um aviso em vez de um
gráfico zerado — uma série toda em zero afirmaria que o ano passado foi de gasto
zero, o que é bem diferente de "não sei".

### 6.4 A revisão final do repositório

Com tudo pronto, passei arquivo por arquivo procurando defeito, como numa revisão de
código feita por outra pessoa. Achei sete coisas.

**A mais séria: o sistema podia executar código escondido dentro de um texto.**

Três telas escreviam a descrição e a categoria dos lançamentos direto no HTML da
página, sem tratamento. Uma descrição contendo `Reforma <cozinha>` já quebrava a
célula da tabela. Uma descrição contendo comandos disfarçados de imagem executava
esses comandos ao ser exibida.

O detalhe que torna isso um problema de verdade, e não uma curiosidade: **a descrição
nem sempre é você quem escreve.** Quando você importa um extrato OFX, quem escreveu
aquela descrição foi o banco. Quando você restaura um backup, ele pode ter vindo de
qualquer lugar. Uma pessoa mal-intencionada poderia mandar um "backup" preparado.

Corrigido nas três telas, mais nas mensagens de aviso (que carregam nomes de conta e
de cartão que você digita) e na lista de categorias. Testei plantando comandos reais
em categoria, nome de conta e descrição: antes executavam, agora aparecem como texto
comum, em todas as telas.

**As outras seis:**

- **Uma tabela que não fechava com o próprio total** — falha minha, introduzida
  quando fiz as transferências. O cabeçalho mostrava um número e as linhas somavam
  outro.
- **O mesmo erro no PDF e no CSV**, onde a transferência inflava receitas e despesas
  ao mesmo tempo. Agora ela fica fora do relatório, com a contagem no rodapé para
  ninguém achar que sumiu.
- **Um erro de fuso horário voltou** na tela de exportar PDF: o intervalo de datas
  padrão podia começar no mês errado. Já tínhamos corrigido esse mesmo tipo de erro
  antes, em outro lugar; agora a correção virou uma função só, usada nos dois.
- **A tabela de lançamentos não tinha estado vazio.** Quem instalasse o sistema pela
  primeira vez veria um cabeçalho de tabela e nada embaixo. Agora ela diz "Nenhum
  lançamento ainda" e sugere o que fazer — e distingue isso de "nenhum lançamento com
  esses filtros", que se resolve de outro jeito.
- **Datas invertidas na exportação** ("de dezembro até janeiro") diziam "nenhum
  lançamento encontrado", mandando você procurar problema nos dados em vez de nas
  duas datas.
- **Um cache que podia guardar número velho** por mais tempo que o previsto. Na
  prática nada quebrava, mas era frágil por acidente.

**Uma coisa que encontrei e decidi não corrigir**, para você saber que existe: a
detecção de repetidos na importação não olha a conta. Duas transações do mesmo dia,
mesmo valor e mesma descrição, em contas diferentes, seriam marcadas como repetidas.
O identificador que o banco manda (quando manda) não tem esse problema. Deixei como
está porque a tela de conferência põe você no meio do caminho — a marca vem
desmarcada e visível — e consertar direito brigaria com a troca do seletor de conta.

### 6.5 O código agora se verifica sozinho

Duas coisas de bastidor que valem a menção porque protegem você:

**Um verificador automático de código (ESLint).** Ele lê o código procurando erro, não
estilo. Na primeira vez que rodou, achou 70 linhas de código morto que estavam ali
**desde o zip original** — um pedaço de gráfico que era declarado e nunca usado. Nem
eu nem o laudo tínhamos percebido.

**Verificação a cada alteração enviada ao GitHub.** Toda vez que uma mudança sobe, o
GitHub roda sozinho o verificador e os testes. Se ficar vermelho, a mudança tem
problema. Leva menos de um minuto e não custa nada.

Os testes automáticos passaram de 57 para **72**.

---

## Parte 7 — O que NÃO foi feito, e por quê

Prefiro dizer isso a deixar você descobrir sozinho.

**Todos os itens do plano original foram concluídos**, e também as duas ideias que
tinham ficado anotadas no `todo.md` — comparativo ano a ano e múltiplas contas, que
estão na Parte 6. O que resta é uma decisão que é sua, e dois pontos honestos.

- **O projeto React continua sendo cenário, e a decisão de removê-lo é sua.** O
  pacote parece um projeto React moderno, com 50+ bibliotecas e uns 60 componentes de
  interface. **Nada disso é usado.** O sistema é o `sistema-original.html` mais os
  arquivos em `client/public/js/`; o React existe só para abri-lo dentro de uma
  moldura. Isso não é culpa sua — é o modelo da ferramenta que gerou o projeto.
  Tirar tudo encolheria o repositório sem mudar uma linha do que funciona, mas só
  vale a pena se você não for mais usar a Manus para gerar versões novas.

- **A senha continua sendo uma tranca de armário.** Ela é conferida no próprio
  navegador e está escrita no código. Quem tiver acesso à sua máquina lê os dados sem
  passar pela tela de login, porque eles ficam guardados em texto comum. Para uso
  pessoal isso é aceitável; para qualquer coisa além, a senha precisaria ir para um
  servidor. Isso é uma mudança de natureza do projeto, não um ajuste.

- **A detecção de lançamentos repetidos na importação não olha a conta.** Duas
  transações do mesmo dia, mesmo valor e mesma descrição, em contas diferentes,
  seriam marcadas como repetidas. Está explicado no fim da Parte 6, com o motivo de
  eu ter deixado assim.

---

## Parte 8 — Como mexer daqui em diante

### Onde estão as coisas

| Arquivo | O que é |
|---|---|
| `client/public/sistema-original.html` | A tela e os estilos |
| `client/public/js/` | O sistema, um arquivo por assunto (18 módulos) |
| `client/public/regras-financeiras.js` | As contas que decidem os números (testável) |
| `client/public/importador-extrato.js` | A leitura de OFX e CSV (também testável) |
| `client/public/monograma-ea.svg` | O logo |
| `client/public/sw.js` e `manifest.webmanifest` | O que faz funcionar offline e instalar no celular |
| `testes/` | Os 72 testes |
| `ferramentas/servidor-local.mjs` | O servidor para abrir o sistema (veja abaixo) |
| `README.md` | Instruções de instalação e como o dinheiro é calculado |
| `ANALISE-TECNICA.md` | O laudo original, com tudo o que foi encontrado |
| `MUDANCAS.md` | Este documento |

### Rodando

**Para usar o sistema, você precisa de uma coisa só: o [Node.js](https://nodejs.org).**
Baixe a versão LTS, instale clicando em avançar. Depois, no terminal, dentro da pasta
do projeto:

```bash
node ferramentas/servidor-local.mjs
```

Ele mostra um endereço (`http://localhost:4173`). Abra no navegador. Para parar,
Ctrl+C. Não precisa instalar mais nada.

> **Por que preciso de um servidor se é só um arquivo HTML?** Porque o JavaScript foi
> dividido em vários arquivos, e o navegador se recusa a carregá-los quando você abre
> o HTML com dois cliques — é uma regra de segurança dele, não um defeito do projeto.
> A tela ficaria em branco. O servidor roda na sua máquina; nada sai dela.

Se for mexer no código, instale também as ferramentas de desenvolvimento com
`pnpm install`. Aí você tem:

```bash
pnpm servir     # o mesmo servidor acima
pnpm test       # os 72 testes
pnpm lint       # o verificador de código
pnpm verificar  # os dois juntos, que é o que o GitHub roda sozinho
```

### Três conselhos práticos

1. **Rode os testes antes de dar qualquer mudança por pronta.** Eles já pegaram um
   erro que passou por uma revisão manual inteira.

2. **Cuidado com a regra que você mesmo escreveu no `todo.md`:** *"melhorar sem
   alterar IDs, nomes de funções, eventos ou cálculos"*. Ela foi sensata nas
   primeiras rodadas — protegeu o que funcionava. Mas depois virou armadilha: foi
   ela que produziu as seis camadas de estilo empilhadas e os 90 `!important`,
   porque impedia arrumar a estrutura junto com a aparência. Numa base pequena como
   esta, com Git e testes, mexer na estrutura passou a ser seguro.

3. **O `todo.md` fossilizou.** Os 14 itens marcados como "obrigatórios antes da
   entrega" continuam todos em aberto — **mas todos já estavam implementados**. Cada
   rodada com a IA criou uma seção nova no fim do arquivo e deixou as antigas para
   trás. Ele não é mapa de nada hoje, e confiar nele leva a refazer o que já existe.
   Vale começar um do zero.

---

## Resumo em números

| | Antes | Agora |
|---|---|---|
| Caixa de junho (dados de demonstração) | R$ 6.300 (não fechava) | R$ 5.450 (conferido) |
| `!important` no estilo | 90 | 12 |
| Campos sem rótulo | 40 de 45 | 0 de 51 |
| Alvos de toque pequenos demais | 14 | 0 |
| Imagens quebradas | 4 | 0 |
| Fontes carregando | 0 de 3 | 3 de 3 |
| Testes automáticos | 0 | 72 |
| Verificador de código (linter) | não existia | roda a cada alteração |
| Caixinhas do navegador (`prompt`/`confirm`) | 3 | 0 |
| Cartões suportados | 2, fixos no código | quantos você quiser |
| Contas | 1 saldo único para tudo | quantas você quiser, com transferência entre elas |
| Comparar com o ano anterior | impossível | mês a mês, em despesas, receitas ou saldo |
| Orçamento por categoria | não existia | teto mensal com barra de consumo |
| Entrada de lançamentos | só digitando | digitando ou importando o extrato |
| Estado vazio na tabela principal | tabela em branco | explica o que fazer |
| Texto do banco executado como código | sim, em 3 telas | não |
| O maior arquivo | 4.478 linhas de tudo junto | 1.259 linhas só de tela |
| Histórico de versões | nenhum | 48 commits |
