# Scripts legados

Estes arquivos vieram do pacote original e **não são os testes do projeto**.

Os testes de verdade estão em `testes/` e rodam com `pnpm test`, em qualquer
sistema operacional, em menos de um décimo de segundo.

## Por que estão aqui e não na raiz

Na raiz eles davam a impressão de ser a suíte de testes do projeto, e não são:

- Sobem o `chromium` diretamente, com porta de depuração fixa (9224) e caminhos
  `/tmp/` — **só rodam em Linux**.
- Exigem um servidor já no ar em `127.0.0.1:3000`.
- Verificam se a tela **renderiza**, não se as **contas estão certas**.
- Foram escritos contra a interface anterior ao redesenho, então parte do que
  eles procuram na página mudou de lugar.

## O que é cada um

| Arquivo | O que fazia |
|---|---|
| `charts-smoke-test.mjs` | login, gráficos, juros, alerta de fatura, viewport mobile |
| `metas-smoke-test.mjs` | criação de meta, aporte e extrato |
| `pdf-smoke-test.mjs` | geração do extrato |
| `pdf-render.mjs` | renderização de uma amostra do PDF |
| `demo-record.mjs` | captura de quadros para a demonstração |
| `demo-preview.sh` | atalho para abrir o preview |

Ficam guardados como referência de como automatizar o navegador neste projeto.
Se um dia valer a pena ter testes de interface de verdade, o caminho é
Playwright, que resolve navegador e porta sozinho e roda em qualquer sistema.
