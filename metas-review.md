# Validação da aba Metas

A quarta aba Metas foi adicionada ao cabeçalho sem remover Configurações, Lançamentos ou Dashboard. O painel possui cadastro de meta com nome, valor-alvo, valor já guardado, prazo e observação; cards de resumo; progresso; valor restante; status; aporte; edição e exclusão.

O teste funcional automatizado criou a meta “Férias” com alvo de R$ 5.000,00, valor inicial de R$ 1.000,00 e aporte de R$ 500,00. O resultado confirmado foi: 1 meta, R$ 1.500,00 guardados, 30% de progresso, R$ 3.500,00 restantes, status “Em andamento” e persistência no localStorage.

A interface foi verificada em 390x844 e 1280x720. A tela de login continua renderizando corretamente e o cabeçalho permanece responsivo; a aba Metas usa navegação horizontal no celular.
