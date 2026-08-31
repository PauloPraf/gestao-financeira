# Gestão Financeira & Crédito — Guia para programador

Este pacote contém o código-fonte do sistema de gestão financeira desenvolvido em React, com uma aplicação financeira legada incorporada em `client/public/sistema-original.html`.

## Estrutura principal

- `client/src/`: entrada React e estrutura do projeto WebDev.
- `client/public/sistema-original.html`: interface, regras financeiras, lançamentos, cartões, parcelas, PIX no crédito, metas, gráficos, alertas e emissão do extrato.
- `charts-smoke-test.mjs`: teste automatizado com Chromium para login, gráficos, juros, alerta de fatura e responsividade mobile.
- `validation-charts.md`: histórico das validações e decisões visuais.
- `todo.md`: checklist do projeto.
- `package.json` e `pnpm-lock.yaml`: dependências e scripts.

## Como executar

Use Node.js 22 ou superior e `pnpm`.

```bash
pnpm install
pnpm dev
```

Depois, abra o endereço local informado pelo Vite. Para verificar o projeto:

```bash
pnpm check
pnpm build
node charts-smoke-test.mjs
```

## Observação de segurança

Esta versão ainda é uma aplicação estática. A senha de acesso é validada no navegador e, portanto, permanece tecnicamente localizável no código-fonte. A senha atual configurada é `131208`; ela deve ser substituída antes de qualquer uso real com dados sensíveis. Para produção, a autenticação precisa ser migrada para um backend com hash seguro, sessão expirada, limitação de tentativas e recuperação de senha por e-mail.

## Persistência

Os dados do usuário são armazenados no `localStorage` do navegador. O código não inclui os dados pessoais armazenados em um navegador específico; eles não fazem parte deste pacote-fonte.

## Escopo funcional preservado

O sistema inclui lançamentos de receitas e despesas, formas de pagamento, compras à vista e a prazo, parcelas, ciclos dos cartões Santander e Bradesco, PIX no crédito com cálculo de juros, projeções, gráficos, metas com aportes, alertas de faturas próximas e exportação de dados e extrato.
