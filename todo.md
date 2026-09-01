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

- [ ] **Trocar os `onclick` do HTML por listeners registrados no código.** O
      JavaScript já saiu do HTML e virou 13 módulos em `client/public/js/`. O que
      resta é o arquivo `acoes.js`, que existe só para expor os handlers no escopo
      global — porque atributo `onclick` não enxerga escopo de módulo. Trocando os
      atributos por delegação de eventos, esse arquivo some e o sistema fica sem
      nenhuma variável global.

- [ ] **Comparativo ano a ano.** Todos os gráficos mostram um ano por vez; não dá para
      ver "agosto de 2026 contra agosto de 2025".

## Eventualmente

- [ ] **Múltiplas contas.** Hoje existe um saldo só. Se houver conta corrente,
      poupança e carteira digital, tudo vira um número.

- [ ] **Decidir o que fazer com o projeto React.** São 50+ dependências e ~60
      componentes de interface que não executam nada — o sistema inteiro é o HTML, e o
      React só o abre dentro de um `<iframe>`. Remover deixaria o repositório honesto,
      mas só vale a pena se a ferramenta Manus não for mais usada para gerar versões.

- [ ] **Testes de interface.** Os scripts em `ferramentas/legado/` só rodam em Linux e
      testam a tela antiga. Se valer a pena ter isso de novo, o caminho é Playwright.

- [ ] **Anexar comprovante.** Descartado por ora: imagens no armazenamento do navegador
      estouram a cota de ~5 MB com poucas dezenas de fotos e colocariam todo o histórico
      em risco. Só faz sentido junto com um servidor.

---

## Já feito

O que foi corrigido e implementado a partir da primeira versão está documentado em:

- [`MUDANCAS.md`](MUDANCAS.md) — explicação completa, sem jargão
- [`ANALISE-TECNICA.md`](ANALISE-TECNICA.md) — a revisão técnica que originou o trabalho
- `git log` — um commit por correção, com o porquê e a verificação
