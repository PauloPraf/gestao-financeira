/**
 * Testes do leitor de extrato bancário.
 *
 * Cada banco exporta de um jeito. Estes casos usam os formatos que aparecem de
 * verdade: OFX 1.x (SGML, tags sem fechamento), OFX 2.x (XML), CSV com ponto e
 * vírgula, CSV com vírgula, e CSV que separa débito e crédito em duas colunas.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

await import('../client/public/importador-extrato.js');
const imp = globalThis.ImportadorExtrato;

// OFX 1.x: SGML, tags não fechadas, data com fuso entre colchetes.
const OFX_1 = `OFXHEADER:100
DATA:OFXSGML
<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20260815120000[-3:BRT]
<TRNAMT>-150.75
<FITID>202608150001
<MEMO>SUPERMERCADO BOM PRECO
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20260901000000[-3:BRT]
<TRNAMT>4500.00
<FITID>202609010002
<MEMO>SALARIO MENSAL
</STMTTRN>
</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;

// OFX 2.x: XML de verdade, tags fechadas.
const OFX_2 = `<?xml version="1.0"?>
<OFX><BANKTRANLIST>
  <STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20260820</DTPOSTED>
    <TRNAMT>-89.90</TRNAMT><FITID>abc123</FITID>
    <NAME>POSTO IPIRANGA</NAME><MEMO>COMBUSTIVEL</MEMO></STMTTRN>
</BANKTRANLIST></OFX>`;

test('OFX', async (t) => {
  await t.test('lê o formato 1.x (SGML)', () => {
    const linhas = imp.lerOFX(OFX_1);
    assert.equal(linhas.length, 2);

    assert.deepEqual(linhas[0], {
      fitid: '202608150001',
      data: '2026-08-15',
      valor: 150.75,
      tipo: 'Despesa',
      descricao: 'SUPERMERCADO BOM PRECO'
    });
    assert.equal(linhas[1].tipo, 'Receita');
    assert.equal(linhas[1].valor, 4500);
  });

  await t.test('lê o formato 2.x (XML) e junta NAME com MEMO', () => {
    const linhas = imp.lerOFX(OFX_2);
    assert.equal(linhas.length, 1);
    assert.equal(linhas[0].data, '2026-08-20');
    assert.equal(linhas[0].valor, 89.9);
    assert.equal(linhas[0].descricao, 'POSTO IPIRANGA — COMBUSTIVEL');
  });

  await t.test('valor negativo vira Despesa com valor positivo', () => {
    // O sistema guarda sempre valor positivo e o sinal vai no campo tipo.
    imp.lerOFX(OFX_1).forEach((l) => assert.ok(l.valor > 0, 'valor deveria ser positivo'));
  });

  await t.test('descarta transação sem data ou sem valor', () => {
    const quebrado = '<STMTTRN><TRNAMT>-10.00</TRNAMT><MEMO>sem data</MEMO></STMTTRN>';
    assert.equal(imp.lerOFX(quebrado).length, 0);
  });

  await t.test('arquivo vazio ou inválido não quebra', () => {
    assert.deepEqual(imp.lerOFX(''), []);
    assert.deepEqual(imp.lerOFX('qualquer coisa'), []);
    assert.deepEqual(imp.lerOFX(null), []);
  });
});

test('CSV', async (t) => {
  await t.test('ponto e vírgula com valor em pt-BR', () => {
    const csv = 'Data;Descrição;Valor\n15/08/2026;SUPERMERCADO;-1.234,56\n01/09/2026;SALARIO;4.500,00';
    const linhas = imp.lerCSV(csv);
    assert.equal(linhas.length, 2);
    assert.equal(linhas[0].data, '2026-08-15');
    assert.equal(linhas[0].valor, 1234.56);
    assert.equal(linhas[0].tipo, 'Despesa');
    assert.equal(linhas[1].valor, 4500);
    assert.equal(linhas[1].tipo, 'Receita');
  });

  await t.test('vírgula com valor em formato inglês', () => {
    const csv = 'Date,Description,Amount\n2026-08-15,GROCERY STORE,-150.75';
    const linhas = imp.lerCSV(csv);
    assert.equal(linhas[0].valor, 150.75);
    assert.equal(linhas[0].data, '2026-08-15');
  });

  await t.test('colunas separadas de débito e crédito', () => {
    const csv = 'Data;Historico;Debito;Credito\n15/08/2026;COMPRA;150,00;\n01/09/2026;DEPOSITO;;500,00';
    const linhas = imp.lerCSV(csv);
    assert.equal(linhas.length, 2);
    assert.equal(linhas[0].tipo, 'Despesa');
    assert.equal(linhas[0].valor, 150);
    assert.equal(linhas[1].tipo, 'Receita');
    assert.equal(linhas[1].valor, 500);
  });

  await t.test('respeita aspas com separador dentro', () => {
    const csv = 'Data;Descrição;Valor\n15/08/2026;"LOJA A; FILIAL B";-99,90';
    const linhas = imp.lerCSV(csv);
    assert.equal(linhas[0].descricao, 'LOJA A; FILIAL B');
    assert.equal(linhas[0].valor, 99.9);
  });

  await t.test('cabeçalho sem coluna de valor devolve vazio em vez de lixo', () => {
    assert.deepEqual(imp.lerCSV('Nome;Idade\nAna;30'), []);
  });

  await t.test('BOM no início não atrapalha', () => {
    const csv = '﻿Data;Descrição;Valor\n15/08/2026;TESTE;-10,00';
    assert.equal(imp.lerCSV(csv).length, 1);
  });
});

test('conversão de valores', async (t) => {
  await t.test('formatos que aparecem em extrato brasileiro', () => {
    assert.equal(imp.paraNumero('1.234,56'), 1234.56);
    assert.equal(imp.paraNumero('1234.56'), 1234.56);
    assert.equal(imp.paraNumero('1,234.56'), 1234.56);
    assert.equal(imp.paraNumero('-150,75'), -150.75);
    assert.equal(imp.paraNumero('R$ 1.500,00'), 1500);
    assert.equal(imp.paraNumero('(250,00)'), -250); // parênteses = negativo
    assert.equal(imp.paraNumero('1.234'), 1234);    // ponto de milhar, não decimal
    assert.equal(imp.paraNumero('12,5'), 12.5);
  });

  await t.test('entrada inválida vira NaN em vez de zero', () => {
    // Zero silencioso seria pior: viraria um lançamento de R$ 0,00.
    assert.ok(Number.isNaN(imp.paraNumero('')));
    assert.ok(Number.isNaN(imp.paraNumero('abc')));
    assert.ok(Number.isNaN(imp.paraNumero(null)));
  });
});

test('datas', () => {
  assert.equal(imp.normalizarData('15/08/2026'), '2026-08-15');
  assert.equal(imp.normalizarData('2026-08-15'), '2026-08-15');
  assert.equal(imp.normalizarData('15-08-2026'), '2026-08-15');
  assert.equal(imp.normalizarData('5/8/26'), '2026-08-05');
  assert.equal(imp.normalizarData('20260815'), '2026-08-15');
  assert.equal(imp.normalizarData('ontem'), null);
});

test('sugestão de categoria', async (t) => {
  const categorias = ['Alimentação', 'Transporte', 'Moradia', 'Salário'];

  await t.test('aprende com o histórico do usuário', () => {
    const historico = [
      { descricao: 'SUPERMERCADO BOM PRECO', categoria: 'Alimentação' },
      { descricao: 'SUPERMERCADO EXTRA', categoria: 'Alimentação' },
      { descricao: 'POSTO IPIRANGA', categoria: 'Transporte' }
    ];
    const indice = imp.construirIndiceDeCategorias(historico);
    assert.equal(imp.sugerirCategoria('SUPERMERCADO NOVO HORIZONTE', categorias, indice), 'Alimentação');
    assert.equal(imp.sugerirCategoria('POSTO SHELL', categorias, indice), 'Transporte');
  });

  await t.test('cai para o nome da categoria na descrição', () => {
    assert.equal(imp.sugerirCategoria('PAGAMENTO MORADIA ALUGUEL', categorias, null), 'Moradia');
  });

  await t.test('sem palpite: devolve null quando não sabe', () => {
    assert.equal(imp.sugerirCategoria('XPTO 4471', categorias, null), null);
  });

  await t.test('não sugere categoria que foi apagada', () => {
    const indice = imp.construirIndiceDeCategorias([{ descricao: 'ACADEMIA SMART', categoria: 'Academia' }]);
    assert.equal(imp.sugerirCategoria('ACADEMIA SMART FIT', categorias, indice), null);
  });
});

test('detecção de duplicados', async (t) => {
  const existentes = [
    { fitid: '202608150001', data: '2026-08-15', valor: 150.75, descricao: 'SUPERMERCADO BOM PRECO' },
    { fitid: null, data: '2026-08-20', valor: 89.9, descricao: 'POSTO IPIRANGA COMBUSTIVEL' }
  ];

  await t.test('pelo identificador do banco', () => {
    const r = imp.marcarDuplicados([{ fitid: '202608150001', data: '2026-08-15', valor: 150.75, descricao: 'QUALQUER OUTRA COISA' }], existentes);
    assert.equal(r[0].duplicado, true, 'FITID igual deveria bastar');
  });

  await t.test('sem identificador, por data + valor + descrição', () => {
    const r = imp.marcarDuplicados([{ fitid: null, data: '2026-08-20', valor: 89.9, descricao: 'POSTO IPIRANGA COMBUSTIVEL' }], existentes);
    assert.equal(r[0].duplicado, true);
  });

  await t.test('mesmo valor em data diferente não é duplicado', () => {
    const r = imp.marcarDuplicados([{ fitid: null, data: '2026-09-20', valor: 89.9, descricao: 'POSTO IPIRANGA COMBUSTIVEL' }], existentes);
    assert.equal(r[0].duplicado, false);
  });

  await t.test('linha repetida dentro do próprio arquivo', () => {
    const linha = { fitid: null, data: '2026-10-01', valor: 50, descricao: 'PADARIA CENTRAL' };
    const r = imp.marcarDuplicados([linha, { ...linha }], []);
    assert.equal(r[0].duplicado, false, 'a primeira é legítima');
    assert.equal(r[1].duplicado, true, 'a segunda é repetição');
  });

  await t.test('extrato novo em conta vazia não marca nada', () => {
    const r = imp.marcarDuplicados(imp.lerOFX(OFX_1), []);
    assert.equal(r.filter((x) => x.duplicado).length, 0);
  });
});

test('fluxo completo: OFX importado duas vezes', () => {
  // O caso real: a pessoa importa o extrato de agosto e, no mês seguinte, baixa
  // um arquivo que inclui agosto de novo. Nada pode ser duplicado.
  const primeira = imp.marcarDuplicados(imp.lerExtrato(OFX_1, 'extrato.ofx'), []);
  assert.equal(primeira.length, 2);
  assert.equal(primeira.filter((x) => x.duplicado).length, 0);

  const jaImportados = primeira.map((c) => ({ fitid: c.fitid, data: c.data, valor: c.valor, descricao: c.descricao }));
  const segunda = imp.marcarDuplicados(imp.lerExtrato(OFX_1, 'extrato.ofx'), jaImportados);
  assert.equal(segunda.filter((x) => x.duplicado).length, 2, 'tudo deveria ser marcado como já importado');
});
