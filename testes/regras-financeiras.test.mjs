/**
 * Testes das regras financeiras.
 *
 * O projeto não tinha nenhum teste unitário das contas — só três scripts que
 * abriam o Chromium e conferiam se a tela renderizava, e que nem rodam fora do
 * Linux. Estes aqui rodam em qualquer sistema, em menos de um segundo:
 *
 *     node --test testes/
 *
 * Cobrem os quatro erros de cálculo que o laudo apontou.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

// O arquivo é um script clássico, para o navegador poder carregá-lo com uma
// tag <script> comum. Importado aqui, o IIFE não encontra `module` e publica a
// API em globalThis — o mesmo código serve ao app e ao teste, sem build.
await import('../client/public/regras-financeiras.js');
const regras = globalThis.RegrasFinanceiras;

// Configuração igual à padrão do sistema.
const SANTANDER = { fim: 6, vencimento: 12 };
const BRADESCO = { fim: 9, vencimento: 15 };

const soma = (lista) => lista.reduce((a, b) => a + b, 0);
// Compara dinheiro em centavos para não esbarrar em ponto flutuante.
const emCentavos = (v) => Math.round(v * 100);

test('parcelas somam exatamente o total', async (t) => {
  await t.test('casos que antes davam diferença', () => {
    // 100/3 dava 99,99 e 100/6 dava 100,02 no código anterior.
    for (const [total, n] of [[100, 3], [100, 6], [1000, 7], [3600, 12], [0.05, 3], [1120, 4]]) {
      const parcelas = regras.dividirEmParcelas(total, n);
      assert.equal(parcelas.length, n, `${total} em ${n}x deveria gerar ${n} parcelas`);
      assert.equal(emCentavos(soma(parcelas)), emCentavos(total), `${total} em ${n}x não fecha`);
    }
  });

  await t.test('varredura ampla: nenhum centavo se perde', () => {
    for (let centavos = 1; centavos <= 5000; centavos += 7) {
      for (let n = 1; n <= 24; n++) {
        const total = centavos / 100;
        assert.equal(emCentavos(soma(regras.dividirEmParcelas(total, n))), centavos,
          `R$ ${total.toFixed(2)} em ${n}x não fecha`);
      }
    }
  });

  await t.test('o resto vai para as primeiras parcelas', () => {
    // R$ 100 em 6x = 16,67 quatro vezes e 16,66 duas vezes.
    assert.deepEqual(regras.dividirEmParcelas(100, 6), [16.67, 16.67, 16.67, 16.67, 16.66, 16.66]);
  });

  await t.test('entradas degeneradas não quebram', () => {
    assert.deepEqual(regras.dividirEmParcelas(100, 0), [100]);
    assert.deepEqual(regras.dividirEmParcelas(0, 3), [0, 0, 0]);
    assert.deepEqual(regras.dividirEmParcelas(null, 1), [0]);
  });
});

test('ciclo de fatura respeita o dia de fechamento', async (t) => {
  await t.test('compra até o fechamento entra no ciclo que fecha agora', () => {
    // Fechamento dia 6: compra em 05/06 pertence ao ciclo aberto em maio.
    assert.equal(regras.mesCicloCartao('2026-06-05', 0, SANTANDER), '2026-05');
    assert.equal(regras.mesCicloCartao('2026-06-06', 0, SANTANDER), '2026-05');
  });

  await t.test('compra depois do fechamento abre o ciclo do mês', () => {
    assert.equal(regras.mesCicloCartao('2026-06-07', 0, SANTANDER), '2026-06');
    assert.equal(regras.mesCicloCartao('2026-06-20', 0, SANTANDER), '2026-06');
  });

  await t.test('o fechamento realmente muda o resultado', () => {
    // Este era o bug: o campo existia na tela e não entrava em conta nenhuma.
    const comFechamento6 = regras.mesCicloCartao('2026-06-20', 0, { fim: 6, vencimento: 12 });
    const comFechamento28 = regras.mesCicloCartao('2026-06-20', 0, { fim: 28, vencimento: 12 });
    assert.notEqual(comFechamento6, comFechamento28);
  });

  await t.test('parcelas avançam um ciclo por vez, virando o ano', () => {
    assert.equal(regras.mesCicloCartao('2026-11-20', 0, SANTANDER), '2026-11');
    assert.equal(regras.mesCicloCartao('2026-11-20', 1, SANTANDER), '2026-12');
    assert.equal(regras.mesCicloCartao('2026-11-20', 2, SANTANDER), '2027-01');
    assert.equal(regras.mesCicloCartao('2026-11-20', 13, SANTANDER), '2027-12');
  });

  await t.test('cada cartão usa a própria configuração', () => {
    // Dia 8: já passou o fechamento do Santander (6), não o do Bradesco (9).
    assert.equal(regras.mesCicloCartao('2026-06-08', 0, SANTANDER), '2026-06');
    assert.equal(regras.mesCicloCartao('2026-06-08', 0, BRADESCO), '2026-05');
  });

  await t.test('data inválida devolve null em vez de NaN', () => {
    assert.equal(regras.mesCicloCartao('ontem', 0, SANTANDER), null);
    assert.equal(regras.mesCicloCartao('', 0, SANTANDER), null);
  });
});

test('vencimento da fatura', async (t) => {
  await t.test('vence no mês seguinte ao da abertura do ciclo', () => {
    const d = regras.vencimentoFatura('2026-06', SANTANDER);
    assert.equal(d.getFullYear(), 2026);
    assert.equal(d.getMonth(), 6); // julho (0-indexado)
    assert.equal(d.getDate(), 12);
  });

  await t.test('vira o ano corretamente', () => {
    const d = regras.vencimentoFatura('2026-12', SANTANDER);
    assert.equal(d.getFullYear(), 2027);
    assert.equal(d.getMonth(), 0); // janeiro
    assert.equal(regras.mesVencimentoFatura('2026-12', SANTANDER), '2027-01');
  });

  await t.test('mês curto não estoura para o mês seguinte', () => {
    // Vencimento dia 31 com ciclo de janeiro cairia em 31/02.
    const d = regras.vencimentoFatura('2026-01', { fim: 6, vencimento: 31 });
    assert.equal(d.getMonth(), 1, 'deveria continuar em fevereiro');
    assert.equal(d.getDate(), 28, 'deveria ser o último dia de fevereiro de 2026');
  });

  await t.test('ano bissexto', () => {
    const d = regras.vencimentoFatura('2028-01', { fim: 6, vencimento: 31 });
    assert.equal(d.getDate(), 29, 'fevereiro de 2028 tem 29 dias');
  });

  await t.test('sempre à meia-noite local, para comparação de datas', () => {
    const d = regras.vencimentoFatura('2026-06', SANTANDER);
    assert.equal(d.getHours(), 0);
    assert.equal(d.getMinutes(), 0);
  });
});

test('situação da dívida de cartão', async (t) => {
  const compra = { data: '2026-06-10', parcelas: 4 };

  await t.test('em aberto enquanto a última parcela não venceu', () => {
    // Compra 10/06 -> ciclo jun; 4ª parcela -> ciclo set; vence 12/10.
    assert.equal(regras.situacaoDeCartao(compra, SANTANDER, '2026-08-31'), 'Em Aberto');
    assert.equal(regras.situacaoDeCartao(compra, SANTANDER, '2026-10-11'), 'Em Aberto');
  });

  await t.test('quitada no dia do vencimento da última parcela', () => {
    assert.equal(regras.situacaoDeCartao(compra, SANTANDER, '2026-10-12'), 'Quitada');
    assert.equal(regras.situacaoDeCartao(compra, SANTANDER, '2027-01-01'), 'Quitada');
  });

  await t.test('compra à vista quita no vencimento da própria fatura', () => {
    const aVista = { data: '2026-06-05', parcelas: 1 };
    assert.equal(regras.situacaoDeCartao(aVista, SANTANDER, '2026-06-11'), 'Em Aberto');
    assert.equal(regras.situacaoDeCartao(aVista, SANTANDER, '2026-06-12'), 'Quitada');
  });

  await t.test('usa cred_parcelas quando existe (PIX no crédito)', () => {
    const pix = { data: '2026-06-10', parcelas: 1, cred_parcelas: 4 };
    assert.equal(regras.situacaoDeCartao(pix, SANTANDER, '2026-08-31'), 'Em Aberto');
  });
});

test('cenário completo: os dados de demonstração', async (t) => {
  // Reproduz a conta que o painel faz, para travar o comportamento verificado
  // no navegador: junho fecha em R$ 5.450,00.
  const saldoInicial = 2000;
  const receitas = 4500 + 1000;
  const saidaDireta = 1200; // aluguel no PIX

  await t.test('supermercado de 05/06 vence em junho e sai do caixa', () => {
    const ciclo = regras.mesCicloCartao('2026-06-05', 0, SANTANDER);
    assert.equal(ciclo, '2026-05');
    assert.equal(regras.mesVencimentoFatura(ciclo, SANTANDER), '2026-06');
  });

  await t.test('fatura do PIX no crédito só começa a sair em julho', () => {
    const ciclo = regras.mesCicloCartao('2026-06-10', 0, SANTANDER);
    assert.equal(regras.mesVencimentoFatura(ciclo, SANTANDER), '2026-07');
  });

  await t.test('saldo de junho fecha em 5.450', () => {
    const financiamentoJunho = regras.dividirEmParcelas(600, 3)[0]; // 200
    const faturaJunho = 650; // supermercado
    const saldo = saldoInicial + receitas - saidaDireta - financiamentoJunho - faturaJunho;
    assert.equal(emCentavos(saldo), emCentavos(5450));
  });

  await t.test('as 4 parcelas do PIX no crédito somam a dívida', () => {
    assert.equal(emCentavos(soma(regras.dividirEmParcelas(1120, 4))), emCentavos(1120));
  });
});

test('variação percentual', async (t) => {
  await t.test('aumento e queda comuns', () => {
    assert.equal(regras.variacaoPercentual(100, 150), 50);
    assert.equal(regras.variacaoPercentual(200, 150), -25);
  });

  await t.test('base zero devolve null, não 100%', () => {
    // Sair de R$ 0 para R$ 500 não é "aumento de 100%": não existe percentual
    // sobre nada. A tela mostra um traço em vez de inventar um número.
    assert.equal(regras.variacaoPercentual(0, 500), null);
    assert.equal(regras.variacaoPercentual(0, 0), null);
    assert.equal(regras.variacaoPercentual(0.002, 500), null, 'centavo de arredondamento também conta como zero');
  });

  await t.test('valores negativos: melhorar o saldo é variação positiva', () => {
    // Métrica "saldo" pode ser negativa. Com base sem valor absoluto, ir de
    // -1000 para -500 (uma melhora) daria -50%, dizendo o oposto do que houve.
    assert.equal(regras.variacaoPercentual(-1000, -500), 50);
    // De -500 para -1000 o rombo dobra: piora de 100% sobre a base, não de 50%.
    assert.equal(regras.variacaoPercentual(-500, -1000), -100);
  });

  await t.test('sem variação nenhuma', () => {
    assert.equal(regras.variacaoPercentual(3200, 3200), 0);
  });
});

test('período comparável entre dois anos', async (t) => {
  await t.test('ano corrente fecha no mês de hoje', () => {
    // Em 15/09/2026, comparar 2026 contra 2025 tem de parar em setembro
    // (índice 8) dos dois lados. Somar o ano cheio de 2025 contra os 9 meses
    // de 2026 mostraria uma "queda" que é só o futuro ainda não vivido.
    assert.equal(regras.ultimoMesComparavel(2026, '2026-09-15'), 8);
    assert.equal(regras.ultimoMesComparavel(2026, '2026-01-05'), 0, 'em janeiro compara só janeiro');
  });

  await t.test('ano já encerrado compara os 12 meses', () => {
    assert.equal(regras.ultimoMesComparavel(2025, '2026-09-15'), 11);
  });

  await t.test('ano futuro também compara 12 meses', () => {
    assert.equal(regras.ultimoMesComparavel(2027, '2026-09-15'), 11);
  });

  await t.test('dezembro do ano corrente equivale ao ano cheio', () => {
    assert.equal(regras.ultimoMesComparavel(2026, '2026-12-31'), 11);
  });
});

test('dias de cartão fora da faixa 1-31', async (t) => {
  await t.test('vencimento negativo venceria ANTES do ciclo fechar', () => {
    // Este é o motivo de existir a poda em tela-config.js. Com vencimento -3, a
    // fatura do ciclo de junho vencia em 27/06 — antes de o ciclo fechar, ou
    // seja, o dinheiro saía do caixa antes de as compras entrarem nele.
    const cru = { fim: 6, vencimento: -3 };
    const ciclo = regras.mesCicloCartao('2026-06-15', 0, cru);
    const venc = regras.vencimentoFatura(ciclo, cru);
    assert.equal(ciclo, '2026-06');
    assert.equal(venc.getMonth(), 5, 'junho: o mês do próprio ciclo, não o seguinte');

    // Com o dia podado para 1, o vencimento volta para o mês seguinte.
    const podado = { fim: 6, vencimento: 1 };
    const vencOk = regras.vencimentoFatura(regras.mesCicloCartao('2026-06-15', 0, podado), podado);
    assert.equal(vencOk.getMonth(), 6, 'julho');
    assert.equal(vencOk.getDate(), 1);
  });

  await t.test('vencimento maior que o mês cai no último dia', () => {
    const cfg = { fim: 6, vencimento: 31 };
    // Fevereiro de 2027 tem 28 dias: o dia 31 vira 28, não vaza para março.
    const venc = regras.vencimentoFatura('2027-01', cfg);
    assert.equal(venc.getMonth(), 1, 'fevereiro');
    assert.equal(venc.getDate(), 28);
  });
});
