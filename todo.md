# Restauração funcional — Gestão Financeira & Crédito

## Itens obrigatórios antes da entrega

- [ ] Preservar a visão geral com os gráficos originais: distribuição de gastos por categoria/gênero, meios de pagamento, evolução de caixa, receitas por categoria, custo/juros e variação mensal das faturas dos cartões.
- [ ] Restaurar os cards de resumo do dashboard: caixa disponível, receitas, despesas, receita de PIX no crédito, dívida de PIX no crédito e juros.
- [ ] Restaurar o lançamento com forma de pagamento completa: PIX, cartões Santander e Bradesco, débito, financiamento, dinheiro, transferência, boleto e PIX no crédito.
- [ ] Restaurar a escolha entre “À Vista” e “A Prazo”, incluindo quantidade de parcelas e regras de parcelamento.
- [ ] Restaurar o campo de observações do lançamento.
- [ ] Restaurar os campos especiais de PIX no crédito: cartão vinculado, valor recebido, valor total a pagar, juros automático e quantidade de parcelas do cartão.
- [ ] Restaurar ciclos, fechamento e vencimento dos cartões Santander e Bradesco.
- [ ] Restaurar filtros por tipo, ano e mês, incluindo drilldown dos gráficos e detalhamento das faturas.
- [ ] Restaurar tabelas de registros, despesas, receitas e fatura do cartão selecionado.
- [ ] Restaurar criação, edição/exclusão, limpeza com confirmação e atualização automática dos cálculos.
- [ ] Restaurar configurações: saldo inicial, data de referência, categorias e backup local.
- [ ] Restaurar exportação/importação JSON e geração de relatório para impressão/PDF.
- [ ] Manter o login, recuperação de acesso e persistência local do código original, deixando claro que a senha fixa é apenas uma proteção local demonstrativa.
- [ ] Validar a paridade funcional em desktop e mobile antes de criar o novo checkpoint.

## Etapa de design visual — sem alteração funcional

- [ ] Atualizar a camada visual global do sistema original sem alterar IDs, nomes de funções, eventos `onclick`/`onchange`, estruturas de dados ou regras de cálculo.
- [ ] Melhorar a identidade visual da tela de login mantendo o fluxo de autenticação e recuperação exatamente igual.
- [ ] Refinar cabeçalho, abas, cartões, formulários, tabelas e modais apenas com CSS.
- [ ] Preservar todos os gráficos, canvases, filtros, campos e controles existentes.
- [ ] Validar a aparência em desktop e mobile e confirmar que o sistema continua compilando e abrindo no preview.

## Botão de saída

- [x] Inserir botão “Sair” no cabeçalho do sistema original.
- [x] Limpar a sessão de login e retornar à tela de autenticação ao clicar.
- [x] Confirmar que os dados permanecem salvos e que o login pode ser realizado novamente.

## Recuperação de acesso por SMS

- [ ] Confirmar o número de telefone e o provedor de SMS a utilizar.
- [ ] Definir se o código validado permitirá redefinir a senha ou apenas exibir a senha existente; a opção segura recomendada é redefinir.
- [ ] Migrar o fluxo de senha para armazenamento seguro no backend, sem deixar credencial fixa exposta no HTML.
- [ ] Criar geração de código numérico de 4 dígitos com expiração, uso único, limite de tentativas e limite de reenvio.
- [ ] Adicionar a interface para solicitar o SMS, inserir o código e concluir a recuperação.
- [ ] Manter a pergunta de recuperação existente como alternativa.
- [ ] Testar sucesso, código incorreto, código expirado, reenvio e retorno ao login.

## Filtro detalhado dos Registros Financeiros

- [x] Mapear os campos usados atualmente na tabela e na função de filtragem original.
- [x] Adicionar busca livre por descrição, observação e forma de pagamento.
- [x] Adicionar filtros combináveis por data inicial e final, tipo, categoria, forma de pagamento, cartão e situação.
- [x] Adicionar filtro por faixa de valor, quando compatível com os dados existentes.
- [x] Exibir quantidade de resultados e permitir limpar todos os filtros em um clique.
- [x] Garantir que os filtros afetem somente a tabela de registros e não alterem os lançamentos armazenados ou os cálculos do dashboard.
- [x] Validar os filtros em desktop e mobile.

## Fundo claro e gráficos contínuos

- [ ] Remover o preenchimento colorido das linhas de receitas e despesas.
- [ ] Garantir que os gráficos usem fundo transparente ou o mesmo fundo claro dos cartões.
- [ ] Manter cores distintas somente nas linhas, pontos, barras e fatias de identificação.
- [ ] Preservar dados, eixos, filtros, legendas e cliques dos gráficos.
- [ ] Validar a leitura visual em desktop e mobile.

## Variação de borda contínua nos gráficos

- [ ] Remover o fundo branco dos cartões e seções de gráficos.
- [ ] Manter contraste por bordas finas, espaçamento e hierarquia tipográfica.
- [ ] Preservar linhas, pontos, dados, filtros, legendas e interações.
- [ ] Validar a leitura visual em desktop e mobile.

## Roteiro de demonstração compartilhável

- [ ] Usar somente dados demonstrativos, sem expor informações financeiras reais.
- [ ] Iniciar na tela de login e desbloquear o sistema.
- [ ] Configurar saldo inicial e datas/ciclos dos cartões.
- [ ] Lançar uma receita.
- [ ] Lançar uma despesa à vista.
- [ ] Lançar uma despesa parcelada.
- [ ] Abrir o dashboard e demonstrar os cards e gráficos.
- [ ] Clicar em pontos dos gráficos para mostrar a mudança mês a mês.
- [ ] Preparar uma captura ou roteiro reproduzível para compartilhamento.

## Segurança, relatórios e uso móvel

- [ ] Explicar a diferença entre a senha local atual e uma autenticação real com backend.
- [ ] Explicar como funcionará o relatório mensal/anual e quais dados ele consolidará.
- [x] Melhorar a navegação do cabeçalho em telas pequenas.
- [x] Melhorar o formulário de lançamento para leitura e uso por toque.
- [x] Melhorar filtros avançados e controles de configuração no celular.
- [x] Tornar tabelas e áreas de gráficos utilizáveis em telas estreitas sem cortar conteúdo.
- [x] Validar o layout em viewport móvel e desktop sem alterar a lógica original.

## Extrato PDF profissional

- [x] Mapear a função atual de geração do extrato e os campos exibidos.
- [x] Criar cabeçalho profissional com nome do sistema, proprietário, período e data de emissão.
- [x] Organizar resumo financeiro em blocos de receitas, despesas, saldo, parcelas e cartões quando disponíveis.
- [x] Melhorar tabelas com títulos, alinhamento monetário, destaque por tipo e linhas alternadas.
- [x] Adicionar rodapé, numeração e regras de quebra de página para impressão.
- [x] Preservar filtros, dados, cálculos e ações existentes.
- [x] Gerar e validar uma amostra do PDF em diferentes quantidades de registros.

## Aplicação do monograma E.A. — Proposta 1

- [x] Integrar o asset transparente da Proposta 1 ao projeto usando a URL persistente do armazenamento web.
- [x] Substituir o símbolo atual na tela de login.
- [x] Aplicar o monograma no cabeçalho e na navegação principal.
- [x] Aplicar a marca no cabeçalho do extrato PDF.
- [x] Configurar o monograma como favicon em tamanho adequado.
- [x] Validar contraste, proporção e legibilidade em desktop, celular e impressão.

## Aba Metas financeiras

- [x] Adicionar a quarta aba “Metas” ao cabeçalho, preservando Configurações, Lançamentos e Dashboard.
- [x] Criar modelo persistido de meta com nome, valor-alvo, valor guardado, prazo e observação opcional.
- [x] Criar formulário para cadastrar uma nova meta.
- [x] Criar ação para adicionar aportes à meta com data e valor.
- [x] Exibir percentual concluído, valor guardado, valor restante e prazo.
- [x] Exibir painel/resumo geral das metas e estados de concluída, em andamento ou atrasada.
- [x] Permitir editar e excluir metas com confirmação.
- [x] Preservar dados após sair e entrar novamente no sistema.
- [x] Validar cálculos, responsividade mobile e funcionamento das três abas existentes.

## Dashboard clean e profissional

- [x] Mapear títulos, subtítulos, legendas e rótulos dos gráficos.
- [x] Colocar títulos e identificações dos gráficos em caixa alta com espaçamento legível.
- [x] Unificar a paleta de fundo do dashboard em uma base clara e neutra.
- [x] Reduzir a mistura de painéis cinza, branco e fundo da tela por meio de superfícies coerentes.
- [x] Refinar bordas, sombras, separadores e hierarquia visual dos cards e tabelas.
- [x] Preservar dados, cálculos, filtros, cliques e atualização mês a mês.
- [x] Validar contraste, desktop e celular antes de salvar a etapa.

## Uniformização das demais abas

- [x] Mapear os painéis e estados visuais de Configurações, Lançamentos e Metas.
- [x] Aplicar superfícies marfim claras, bordas e sombras coerentes com o dashboard.
- [x] Refinar títulos, subtítulos e cabeçalhos de seção.
- [x] Melhorar visualmente campos, selects, botões, filtros e estados de foco.
- [x] Melhorar a leitura das tabelas e do painel de metas em telas pequenas.
- [x] Preservar IDs, eventos, cálculos, filtros, gráficos, aportes e persistência.
- [x] Validar as quatro abas em desktop e celular antes de salvar.

## Extrato de aportes por meta

- [x] Adicionar botão “Extrato de aportes” em cada card de meta.
- [x] Abrir painel/modal com o nome da meta e seu histórico individual.
- [x] Exibir cada aporte com valor e data formatados.
- [x] Exibir total acumulado e quantidade de aportes.
- [x] Mostrar estado vazio quando a meta ainda não tiver aportes.
- [x] Permitir fechar o painel sem perder o contexto da meta.
- [x] Validar cálculo, persistência e leitura em telas pequenas.

## Resumo horizontal no extrato PDF

- [x] Localizar os quadrantes atuais de Receita, Despesa e Saldo.
- [x] Exibir os três quadrantes lado a lado em uma única linha no PDF.
- [x] Preservar cores, valores, cálculos e identificação de cada quadrante.
- [x] Garantir quebra responsiva em telas estreitas sem sobreposição.
- [x] Validar a amostra A4 e a redução de espaço no documento.

## Alertas financeiros

- [x] Adicionar alerta interno de fatura próxima do vencimento no Dashboard.
- [x] Calcular cartão, data de vencimento, dias restantes e valor projetado sem alterar lançamentos.
- [x] Validar estados de alerta, ausência de faturas e layout mobile.

## Redesenho profissional dos gráficos

- [x] Redesenhar os quatro gráficos do dashboard com hierarquia visual clara e sem sobreposição.
- [x] Preservar cálculos, filtros, cliques, cores semânticas e responsividade durante o redesenho.
- [x] Validar os quatro gráficos com receita, despesas, cartões, categorias e juros.

## Correção e união dos gráficos

- [x] Remover o gráfico de saldo e manter somente o gráfico de custo de juros no painel.
- [x] Validar a linha de zero e os sinais positivo/negativo do gráfico de juros após a remoção.

- [x] Corrigir definitivamente a série de juros para usar referência zero própria: positivo acima e negativo abaixo.
- [x] Revisar a fidelidade do cálculo e da representação de sinais no gráfico de juros.

- [x] Simplificar o gráfico combinado de caixa e juros para eliminar a sobreposição confusa de escalas e linhas.
- [x] Manter a série de juros iniciando em zero e validar a leitura em desktop e celular.

- [x] Restaurar o design anterior da tela de login, removendo a alteração editorial aplicada indevidamente.
- [x] Corrigir a escala do eixo de custo de juros para começar em zero e impedir valores negativos no eixo.

- [x] Fazer Meios de Pagamento considerar somente lançamentos do tipo Despesa.
- [x] Fazer Distribuição por Categoria considerar somente lançamentos do tipo Despesa.
- [x] Unificar Evolução de Caixa e Custo de Juros em um único gráfico de linhas.
- [x] Usar séries e legendas distintas para saldo e juros, preservando legibilidade.
- [x] Manter filtros por mês/ano e cliques dos gráficos funcionando.
- [x] Validar com receita, despesa comum, despesa parcelada e juros de PIX no crédito.
- [x] Validar a composição em desktop e celular.
