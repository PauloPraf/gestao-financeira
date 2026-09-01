# Próximos passos

> **Nota.** O `todo.md` anterior tinha 130 itens, dos quais 46 ainda apareciam como
> abertos — **mas todos já estavam implementados**. Cada rodada com a IA criava uma
> seção nova no fim do arquivo e deixava as antigas para trás, então o checklist
> deixou de descrever o sistema e passou a ser uma armadilha: seguir por ele levava a
> refazer o que já existia.
>
> O histórico completo daquele arquivo continua no Git (`git log -- todo.md`).
> O que segue é o que **de fato falta**, verificado contra o código.

---

## Agora

- [ ] **Revogar as credenciais da Manus.** O `.project-config.json` tem `JWT_SECRET`,
      duas chaves de API e um token de escrita no repositório. Ele nunca entrou no Git,
      mas foi distribuído dentro do zip. Rotacionar na conta Manus.

## Próxima onda

- [ ] **Orçamento por categoria.** Hoje o sistema responde "quanto gastei em
      Alimentação?" mas não "posso gastar mais este mês?". É a diferença entre
      contabilidade e orçamento, e é a maior lacuna de produto que resta.
      Precisa de: teto mensal por categoria nas Configurações, barra de consumo no
      painel e aviso ao ultrapassar.

- [ ] **Importar extrato do banco (OFX/CSV).** Digitar tudo à mão é a maior causa de
      abandono neste tipo de sistema. O modelo de dados já está pronto para receber.
      Precisa de: leitor de OFX, tela de conferência antes de importar e detecção de
      lançamento duplicado.

## Eventualmente

- [ ] **Terminar de separar o JavaScript do HTML.** As regras financeiras já saíram
      para `client/public/regras-financeiras.js`. O resto continua no HTML porque os
      botões chamam as funções pelo nome (`onclick="..."`); mover exige trocar isso
      por listeners registrados no código.

- [ ] **Decidir o que fazer com o projeto React.** São 50+ dependências e ~60
      componentes de interface que não executam nada — o sistema inteiro é o HTML, e o
      React só o abre dentro de um `<iframe>`. Remover deixaria o repositório honesto,
      mas só vale a pena se a ferramenta Manus não for mais usada para gerar versões.

- [ ] **Testes de interface.** Os scripts em `ferramentas/legado/` só rodam em Linux e
      testam a tela antiga. Se valer a pena ter isso de novo, o caminho é Playwright.

- [ ] **Comparativo ano a ano.** Todos os gráficos mostram um ano por vez; não dá para
      ver "agosto de 2026 contra agosto de 2025".

- [ ] **Múltiplas contas.** Hoje existe um saldo só. Se houver conta corrente,
      poupança e carteira digital, tudo vira um número.

---

## Já feito

O que foi corrigido e implementado a partir da primeira versão está documentado em:

- [`MUDANCAS.md`](MUDANCAS.md) — explicação completa, sem jargão
- [`ANALISE-TECNICA.md`](ANALISE-TECNICA.md) — a revisão técnica que originou o trabalho
- `git log` — um commit por correção, com o porquê e a verificação
