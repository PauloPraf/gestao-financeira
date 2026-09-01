/**
 * Leitura de extrato bancário: OFX e CSV.
 *
 * Digitar lançamento a lançamento é a maior causa de abandono em sistema de
 * finanças pessoais. Este módulo transforma o arquivo que o banco exporta numa
 * lista de candidatos, que a interface mostra para conferência antes de gravar.
 *
 * Tudo aqui é função pura, sem DOM e sem estado — o mesmo arquivo é carregado
 * pelo navegador (window.ImportadorExtrato) e pelos testes (module.exports).
 *
 * Nada é importado automaticamente. O usuário revisa, ajusta a categoria e
 * escolhe o que entra: um extrato traz transferências entre contas próprias,
 * estornos e o pagamento da fatura do cartão, que NÃO devem virar despesa nova
 * (a fatura já é calculada a partir das compras).
 */
(function (raiz) {
  'use strict';

  // ---------------------------------------------------------------- utilidades

  /** "20260815120000[-3:BRT]" ou "20260815" -> "2026-08-15" */
  function dataDoOFX(bruto) {
    const m = String(bruto || '').match(/^\s*(\d{4})(\d{2})(\d{2})/);
    return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
  }

  /**
   * Converte texto em número, aceitando os dois formatos que aparecem em
   * extrato brasileiro: "1.234,56" (pt-BR) e "1234.56" (inglês).
   */
  function paraNumero(bruto) {
    let t = String(bruto ?? '').trim().replace(/\s/g, '').replace(/R\$/gi, '');
    if (!t) return NaN;

    const negativo = /^-/.test(t) || /^\(.*\)$/.test(t);
    t = t.replace(/[()]/g, '').replace(/^-/, '');

    const temVirgula = t.includes(',');
    const temPonto = t.includes('.');

    if (temVirgula && temPonto) {
      // O último separador que aparece é o decimal.
      t = t.lastIndexOf(',') > t.lastIndexOf('.')
        ? t.replace(/\./g, '').replace(',', '.')
        : t.replace(/,/g, '');
    } else if (temVirgula) {
      t = t.replace(',', '.');
    }
    // Só ponto: pode ser decimal (1234.56) ou milhar (1.234). Se as casas depois
    // do último ponto forem exatamente 3 e houver mais dígitos antes, é milhar.
    else if (temPonto && /^\d{1,3}(\.\d{3})+$/.test(t)) {
      t = t.replace(/\./g, '');
    }

    const n = parseFloat(t);
    return Number.isFinite(n) ? (negativo ? -n : n) : NaN;
  }

  /** "15/08/2026", "2026-08-15" e "15-08-2026" -> "2026-08-15" */
  function normalizarData(bruto) {
    const t = String(bruto || '').trim();
    let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[1]}-${m[2]}-${m[3]}`;
    m = t.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})/);
    if (m) {
      const ano = m[3].length === 2 ? '20' + m[3] : m[3];
      return `${ano}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    }
    const daOFX = dataDoOFX(t);
    return daOFX || null;
  }

  const limparTexto = (t) => String(t || '').replace(/\s+/g, ' ').trim();

  // ---------------------------------------------------------------------- OFX

  /**
   * Lê OFX 1.x (SGML, tags sem fechamento) e 2.x (XML).
   *
   * No OFX 1.x o valor da tag vai até o próximo "<" ou até a quebra de linha,
   * então não dá para usar um parser de XML — daí a leitura por expressão
   * regular, que é o que a maioria dos bancos brasileiros exige na prática.
   */
  function lerOFX(texto) {
    const conteudo = String(texto || '');
    const blocos = conteudo.match(/<STMTTRN>[\s\S]*?<\/STMTTRN>/gi) || [];

    const campo = (bloco, tag) => {
      const re = new RegExp(`<${tag}>\\s*([^<\\r\\n]*)`, 'i');
      const m = bloco.match(re);
      return m ? limparTexto(m[1]) : '';
    };

    return blocos.map((bloco) => {
      const valor = paraNumero(campo(bloco, 'TRNAMT'));
      const memo = campo(bloco, 'MEMO');
      const nome = campo(bloco, 'NAME');
      // MEMO costuma ser mais descritivo que NAME nos bancos brasileiros;
      // quando os dois existem e são diferentes, junta.
      const descricao = memo && nome && memo !== nome ? `${nome} — ${memo}` : (memo || nome || 'Lançamento importado');

      return {
        fitid: campo(bloco, 'FITID') || null,
        data: dataDoOFX(campo(bloco, 'DTPOSTED')),
        valor: Number.isFinite(valor) ? Math.abs(valor) : NaN,
        tipo: valor < 0 ? 'Despesa' : 'Receita',
        descricao
      };
    }).filter((t) => t.data && Number.isFinite(t.valor) && t.valor > 0);
  }

  // ---------------------------------------------------------------------- CSV

  function dividirLinhaCSV(linha, separador) {
    const celulas = [];
    let atual = '';
    let dentroDeAspas = false;
    for (let i = 0; i < linha.length; i++) {
      const c = linha[i];
      if (c === '"') {
        if (dentroDeAspas && linha[i + 1] === '"') { atual += '"'; i++; }
        else dentroDeAspas = !dentroDeAspas;
      } else if (c === separador && !dentroDeAspas) {
        celulas.push(atual); atual = '';
      } else atual += c;
    }
    celulas.push(atual);
    return celulas.map((c) => c.trim());
  }

  /**
   * Lê CSV de extrato. Cada banco exporta de um jeito, então o formato é
   * detectado: o separador é o caractere mais frequente entre ; , e tabulação,
   * e as colunas são achadas pelo nome no cabeçalho.
   *
   * Bancos que separam débito e crédito em duas colunas também funcionam.
   */
  function lerCSV(texto) {
    const linhas = String(texto || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
    if (linhas.length < 2) return [];

    const candidatos = [';', ',', '\t'];
    const separador = candidatos
      .map((s) => ({ s, n: (linhas[0].match(new RegExp(`\\${s}`, 'g')) || []).length }))
      .sort((a, b) => b.n - a.n)[0].s;

    const cabecalho = dividirLinhaCSV(linhas[0], separador)
      .map((c) => c.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));

    const achar = (...termos) => cabecalho.findIndex((c) => termos.some((t) => c.includes(t)));
    const iData = achar('data', 'date');
    const iDescricao = achar('descric', 'histor', 'memo', 'lancamento', 'detalhe', 'description');
    const iValor = achar('valor', 'amount', 'montante');
    const iDebito = achar('debito', 'saida', 'debit');
    const iCredito = achar('credito', 'entrada', 'credit');

    if (iData === -1 || (iValor === -1 && iDebito === -1 && iCredito === -1)) return [];

    return linhas.slice(1).map((linha) => {
      const cel = dividirLinhaCSV(linha, separador);
      const data = normalizarData(cel[iData]);

      let valor = NaN;
      if (iValor !== -1) valor = paraNumero(cel[iValor]);
      else {
        const debito = iDebito !== -1 ? paraNumero(cel[iDebito]) : NaN;
        const credito = iCredito !== -1 ? paraNumero(cel[iCredito]) : NaN;
        if (Number.isFinite(debito) && debito !== 0) valor = -Math.abs(debito);
        else if (Number.isFinite(credito) && credito !== 0) valor = Math.abs(credito);
      }

      return {
        fitid: null,
        data,
        valor: Number.isFinite(valor) ? Math.abs(valor) : NaN,
        tipo: valor < 0 ? 'Despesa' : 'Receita',
        descricao: limparTexto(iDescricao !== -1 ? cel[iDescricao] : '') || 'Lançamento importado'
      };
    }).filter((t) => t.data && Number.isFinite(t.valor) && t.valor > 0);
  }

  /** Escolhe o leitor pela extensão e, se não bater, pelo conteúdo. */
  function lerExtrato(texto, nomeDoArquivo) {
    const nome = String(nomeDoArquivo || '').toLowerCase();
    if (nome.endsWith('.ofx') || /<STMTTRN>/i.test(texto)) return lerOFX(texto);
    return lerCSV(texto);
  }

  // ------------------------------------------------------------- categorização

  const PALAVRAS_IGNORADAS = new Set([
    'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'para', 'com', 'por', 'no', 'na',
    'ltda', 'me', 'sa', 'eireli', 'com', 'br', 'pix', 'ted', 'doc', 'compra',
    'cartao', 'debito', 'credito', 'pagamento', 'recebimento', 'transferencia'
  ]);

  function palavrasDe(texto) {
    return String(texto || '')
      .toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((p) => p.length >= 4 && !PALAVRAS_IGNORADAS.has(p) && !/^\d+$/.test(p));
  }

  /**
   * Aprende com o que já foi lançado: monta um índice palavra -> categoria mais
   * usada. Assim, se "SUPERMERCADO" sempre virou Alimentação, a próxima
   * importação já sugere Alimentação.
   */
  function construirIndiceDeCategorias(lancamentos) {
    const contagem = new Map();
    (lancamentos || []).forEach((item) => {
      if (!item || !item.categoria) return;
      palavrasDe(item.descricao).forEach((palavra) => {
        if (!contagem.has(palavra)) contagem.set(palavra, new Map());
        const porCategoria = contagem.get(palavra);
        porCategoria.set(item.categoria, (porCategoria.get(item.categoria) || 0) + 1);
      });
    });

    const indice = new Map();
    contagem.forEach((porCategoria, palavra) => {
      const melhor = [...porCategoria.entries()].sort((a, b) => b[1] - a[1])[0];
      if (melhor) indice.set(palavra, melhor[0]);
    });
    return indice;
  }

  /**
   * Sugere categoria para uma descrição. Primeiro pelo histórico do próprio
   * usuário; depois pelo nome da categoria aparecer na descrição. Sem palpite:
   * não achando, devolve null e a interface deixa o campo em branco.
   */
  function sugerirCategoria(descricao, categorias, indice) {
    const palavras = palavrasDe(descricao);

    if (indice) {
      for (const palavra of palavras) {
        const achada = indice.get(palavra);
        if (achada && (!categorias || categorias.includes(achada))) return achada;
      }
    }

    const normalizada = String(descricao || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    for (const cat of categorias || []) {
      const catNorm = cat.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (catNorm.length >= 4 && normalizada.includes(catNorm)) return cat;
    }
    return null;
  }

  // ---------------------------------------------------------------- duplicatas

  const chaveDoLancamento = (data, valor, descricao) =>
    `${data}|${Math.round((Number(valor) || 0) * 100)}|${palavrasDe(descricao).slice(0, 3).join('-')}`;

  /**
   * Marca o que já existe. O FITID é o identificador que o próprio banco dá à
   * transação — quando presente, é a checagem confiável. Sem ele, cai para
   * data + valor + as primeiras palavras da descrição.
   */
  function marcarDuplicados(candidatos, lancamentosExistentes) {
    const porFitid = new Set();
    const porChave = new Set();
    (lancamentosExistentes || []).forEach((item) => {
      if (item.fitid) porFitid.add(String(item.fitid));
      porChave.add(chaveDoLancamento(item.data, item.valor, item.descricao));
    });

    const vistosNoArquivo = new Set();
    return (candidatos || []).map((c) => {
      const chave = chaveDoLancamento(c.data, c.valor, c.descricao);
      const jaExiste = (c.fitid && porFitid.has(String(c.fitid))) || porChave.has(chave);
      const repetidoNoArquivo = vistosNoArquivo.has(chave);
      vistosNoArquivo.add(chave);
      return { ...c, duplicado: Boolean(jaExiste || repetidoNoArquivo) };
    });
  }

  const api = {
    paraNumero,
    normalizarData,
    lerOFX,
    lerCSV,
    lerExtrato,
    construirIndiceDeCategorias,
    sugerirCategoria,
    marcarDuplicados
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.ImportadorExtrato = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
