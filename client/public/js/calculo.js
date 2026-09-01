/**
 * Todas as contas derivadas: projeção mensal, saldo em caixa, consumo do
 * orçamento e situação das dívidas.
 *
 * As regras puras (ciclo, parcelas, vencimento) vivem em regras-financeiras.js,
 * que é testado com `pnpm test`. Aqui ficam as que dependem dos dados.
 */
import { Regras, anoSelecionadoDashboard, cartaoDaForma, configDoCartao, configuracoes, contaDoLancamento, formasQueSaemDoCaixaNoAto, lancamentos, listaContas, definirListaProjecaoMesesGlobal } from './estado.js';
import { hojeISOLocal } from './formato.js';

// O ciclo é identificado pelo mês em que ABRE. Um ciclo que abre em
// junho fecha no dia "fim" de julho e vence no dia "vencimento" de julho.
//
// Antes esta função usava apenas "inicio" e o campo "fim" (dia de
// fechamento), que o usuário configurava na tela, não entrava em conta
// nenhuma — mudar o fechamento de 6 para 28 não alterava nada.
// Agora o fechamento é a fonte de verdade e "inicio" é derivado dele
// (abre no dia seguinte ao fechamento), que é como cartão funciona.
export function obterMesCicloCartao(dataCompra, parcelaNum = 0, cardType) {
    return Regras.mesCicloCartao(dataCompra, parcelaNum, configDoCartao(cardType));
}

// Data em que a fatura do ciclo "AAAA-MM" efetivamente sai da conta.
// O ciclo abre no mês MM e vence no mês seguinte, no dia configurado.
// Meses curtos são tratados: vencimento 31 em fevereiro vira o último dia.
export function dataVencimentoFatura(anoMesCiclo, cardType) {
    return Regras.vencimentoFatura(anoMesCiclo, configDoCartao(cardType));
}

export function mesVencimentoFatura(anoMesCiclo, cardType) {
    return Regras.mesVencimentoFatura(anoMesCiclo, configDoCartao(cardType));
}

// Divide um total em N parcelas sem perder nem criar centavo: as N-1
// primeiras são arredondadas e a última absorve a diferença.
//
// Antes era parseFloat((valor / parcelas).toFixed(2)) repetido N vezes,
// então R$ 100 em 6x virava 6 x 16,67 = R$ 100,02 e R$ 100 em 3x virava
// 3 x 33,33 = R$ 99,99. A soma das parcelas nunca batia com o total.
export function dividirEmParcelas(valorTotal, quantidade) {
    return Regras.dividirEmParcelas(valorTotal, quantidade);
}

// Quando chamada sem argumento, projeta os 12 meses do ano selecionado no
// painel. Com { anoBase: null } cobre todos os meses que existem nos
// dados — o saldo acumulado precisa disso para não perder faturas que
// vencem na virada do ano.
// Expande os lançamentos marcados como "todo mês" em uma ocorrência por
// mês do horizonte. A tabela continua mostrando UMA linha (o original,
// com a etiqueta "todo mês"); só os cálculos veem as repetições.
//
// Antes não existia recorrência: aluguel e assinaturas precisavam ser
// digitados manualmente todo mês, ou virados em "A Prazo", que é o
// oposto — parcelar R$ 1.200 em 12x dá R$ 100/mês e termina.
export function expandirRecorrentes(lista, mesLimite) {
    const saida = [];
    lista.forEach(item => {
        if (!item.recorrente) { saida.push(item); return; }

        const inicio = Regras.dataLocal(item.data);
        if (!inicio) { saida.push(item); return; }

        const fim = item.recorrenciaFim ? String(item.recorrenciaFim).substring(0, 7) : null;
        const cursor = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate());
        let guarda = 0;

        while (guarda++ < 400) {
            const anoMes = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
            if (anoMes > mesLimite) break;
            if (fim && anoMes > fim) break;

            // Dia 31 em mês de 30 cai no último dia, não vaza para o mês seguinte.
            const ultimoDia = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
            const dia = Math.min(inicio.getDate(), ultimoDia);
            const data = `${anoMes}-${String(dia).padStart(2, '0')}`;

            saida.push({ ...item, data, ehOcorrenciaRecorrente: true });
            cursor.setDate(1);
            cursor.setMonth(cursor.getMonth() + 1);
        }
    });
    return saida;
}

// Os doze meses de um ano, sem efeito nenhum. Existe separada de
// gerarListaProjecaoMeses porque o comparativo precisa montar a lista de OUTRO
// ano sem mexer em listaProjecaoMesesGlobal — essa global é o que os seletores
// de mês da tela leem, e trocá-la por baixo dos panos apontaria os filtros para
// o ano errado.
export function listaMesesDoAno(anoFiltro) {
    const mesesAbreviados = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
    const rAno = parseInt(anoFiltro);
    const lista = [];
    for (let i = 0; i < 12; i++) {
        lista.push({
            anoMes: `${rAno}-${String(i + 1).padStart(2, '0')}`,
            rotulo: mesesAbreviados[i],
            mesIdx: i,
            ano: rAno
        });
    }
    return lista;
}

export function gerarListaProjecaoMeses(anoFiltro) {
    const lista = listaMesesDoAno(anoFiltro);
    definirListaProjecaoMesesGlobal(lista);
    return lista;
}

// Todos os meses que os dados alcançam, da primeira data lançada até o
// vencimento da última parcela. Usada só pelo saldo acumulado, por isso
// NÃO toca em listaProjecaoMesesGlobal (que controla os seletores da tela).
export function gerarListaProjecaoCompleta() {
    const mesesAbreviados = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
    const datas = lancamentos.map(i => String(i.data || '')).filter(Boolean).sort();
    if (!datas.length) return [];

    const primeiro = new Date(datas[0] + 'T00:00:00');
    const ultimo = new Date(datas[datas.length - 1] + 'T00:00:00');
    // Margem para as parcelas mais longas e para o vencimento da fatura.
    const maxParcelas = lancamentos.reduce((m, i) => Math.max(m, Number(i.parcelas) || 1), 1);
    let fim = new Date(ultimo.getFullYear(), ultimo.getMonth() + maxParcelas + 2, 1);

    // Despesa fixa não tem fim: o horizonte precisa alcançar pelo menos o
    // ano selecionado no painel, senão o saldo pararia de contá-la.
    if (lancamentos.some(i => i.recorrente)) {
        const alvo = new Date(Number(anoSelecionadoDashboard) + 1, 11, 1);
        if (alvo > fim) fim = alvo;
    }

    const lista = [];
    const cursor = new Date(primeiro.getFullYear(), primeiro.getMonth() - 1, 1);
    while (cursor <= fim) {
        lista.push({
            anoMes: `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`,
            rotulo: mesesAbreviados[cursor.getMonth()],
            mesIdx: cursor.getMonth(),
            ano: cursor.getFullYear()
        });
        cursor.setMonth(cursor.getMonth() + 1);
    }
    return lista;
}

// Um único redesenho do painel chamava esta função 8 vezes — cada card,
// cada gráfico e o alerta refaziam a projeção inteira do zero. O cache
// vale só até o fim do ciclo atual de execução e é descartado em
// qualquer gravação, então não há como servir número velho.
let _cacheProjecao = new Map();

let _limpezaAgendada = false;

export function invalidarProjecao() {
    _cacheProjecao.clear();
}

// Guarda um resultado no cache e garante que ele morra no fim deste ciclo de
// execução. Toda escrita no cache precisa passar por aqui: uma entrada gravada
// sem agendar a limpeza sobreviveria até a próxima gravação de dados, e um
// caminho que só lesse essa chave continuaria vendo o número velho.
function guardarNoCache(chave, resultado) {
    if (!_limpezaAgendada) {
        _limpezaAgendada = true;
        queueMicrotask(() => { _cacheProjecao.clear(); _limpezaAgendada = false; });
    }
    _cacheProjecao.set(chave, resultado);
    return resultado;
}

export function calcularProjecaoMensalTotal(opcoes) {
    const cobrirTudo = opcoes && opcoes.anoBase === null;
    const chave = cobrirTudo ? 'tudo' : `ano:${anoSelecionadoDashboard}`;

    if (_cacheProjecao.has(chave)) return _cacheProjecao.get(chave);
    return guardarNoCache(chave, calcularProjecaoMensalTotalSemCache(cobrirTudo));
}

// Projeção de um ano qualquer, para o comparativo. Chave de cache própria de
// propósito: calcularProjecaoMensalTotal, além de calcular, ATUALIZA
// listaProjecaoMesesGlobal como efeito colateral. Se as duas dividissem a mesma
// chave, uma chamada do comparativo esquentaria o cache e a chamada seguinte do
// painel devolveria o número certo sem nunca atualizar a global — os seletores
// de mês ficariam presos no ano anterior.
export function calcularProjecaoDoAno(ano) {
    const chave = `comparativo:${ano}`;
    if (_cacheProjecao.has(chave)) return _cacheProjecao.get(chave);
    return guardarNoCache(chave, projetarSobreMeses(listaMesesDoAno(ano)));
}

export function calcularProjecaoMensalTotalSemCache(cobrirTudo) {
    return projetarSobreMeses(cobrirTudo ? gerarListaProjecaoCompleta() : gerarListaProjecaoMeses(anoSelecionadoDashboard));
}

function projetarSobreMeses(meses) {
    let projDespesas = meses.map(m => ({ ...m, total: 0, itens: [] }));
    let projReceitas = meses.map(m => ({ ...m, total: 0, itens: [] }));

    /**
     * Lança uma linha num mês da projeção.
     *
     * Existe para concentrar a regra da transferência num lugar só. Passar
     * R$ 500 da conta corrente para a poupança move dinheiro de verdade — o
     * saldo das duas contas muda — mas não é despesa nem receita: se entrasse
     * nos totais, o ano fecharia com R$ 500 a mais gastos E R$ 500 a mais
     * ganhos, e todos os gráficos por categoria herdariam a distorção.
     *
     * Então a linha entra em `itens` (que é o que o saldo percorre) e fica fora
     * de `total` (que é o que os cards e os gráficos mostram).
     */
    const registrar = (mesProj, origem, linha) => {
        if (!mesProj) return;
        if (!origem.ehTransferencia) mesProj.total += linha.valor;
        mesProj.itens.push({ ...linha, conta: origem.conta, ehTransferencia: !!origem.ehTransferencia });
    };

    const mesLimite = meses.length ? meses[meses.length - 1].anoMes : '9999-12';
    expandirRecorrentes(lancamentos, mesLimite).forEach(item => {
        if (item.tipo === 'Receita') {
            if (item.prazoTipo === 'A Vista') {
                let dt = new Date(item.data + 'T00:00:00');
                let anoMes = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
                registrar(projReceitas.find(m => m.anoMes === anoMes), item,
                    { descricao: item.descricao, category: item.categoria, tipo: 'À Vista', valor: item.valor, forma: item.forma });
            } else if (item.prazoTipo === 'A Prazo') {
                let dtInicio = new Date(item.data + 'T00:00:00');
                const valoresParcelas = dividirEmParcelas(item.valor, item.parcelas);
                for (let p = 0; p < item.parcelas; p++) {
                    let dParcela = new Date(dtInicio.getFullYear(), dtInicio.getMonth() + p, 1);
                    let anoMesP = `${dParcela.getFullYear()}-${String(dParcela.getMonth() + 1).padStart(2, '0')}`;
                    registrar(projReceitas.find(m => m.anoMes === anoMesP), item,
                        { descricao: `${item.descricao} (${p+1}/${item.parcelas})`, category: item.categoria, tipo: 'Parcela', valor: valoresParcelas[p], forma: item.forma });
                }
            }
        } else if (item.tipo === 'Despesa') {
            // Qualquer cartão da lista, não mais um par fixo.
            const cardType = item.isPixCreditoDespesa ? item.cred_cartao : cartaoDaForma(item.forma);

            if (cardType) {
                let totalParcelas = item.parcelas || 1;
                const valoresParcelas = dividirEmParcelas(item.valor, totalParcelas);

                for (let p = 0; p < totalParcelas; p++) {
                    let rMes = obterMesCicloCartao(item.data, p, cardType);
                    registrar(projDespesas.find(m => m.anoMes === rMes), item, {
                        descricao: totalParcelas > 1 ? `${item.descricao} (${p+1}/${totalParcelas})` : item.descricao,
                        category: item.categoria, tipo: 'Fatura Cartão', valor: valoresParcelas[p], card: cardType,
                        isPixCreditoDespesa: item.isPixCreditoDespesa, forma: item.forma
                    });
                }
            } else {
                if (item.prazoTipo === 'A Vista') {
                    let dt = new Date(item.data + 'T00:00:00');
                    let anoMes = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
                    registrar(projDespesas.find(m => m.anoMes === anoMes), item,
                        { descricao: item.descricao, category: item.categoria, tipo: 'À Vista', valor: item.valor, forma: item.forma });
                } else if (item.prazoTipo === 'A Prazo') {
                    let dtInicio = new Date(item.data + 'T00:00:00');
                    const valoresParcelas = dividirEmParcelas(item.valor, item.parcelas);
                    for (let p = 0; p < item.parcelas; p++) {
                        let dParcela = new Date(dtInicio.getFullYear(), dtInicio.getMonth() + p, 1);
                        let d_anoMesP = `${dParcela.getFullYear()}-${String(dParcela.getMonth() + 1).padStart(2, '0')}`;
                        registrar(projDespesas.find(m => m.anoMes === d_anoMesP), item,
                            { descricao: `${item.descricao} (${p+1}/${item.parcelas})`, category: item.categoria, tipo: 'Parcela', valor: valoresParcelas[p], forma: item.forma });
                    }
                }
            }
        }
    });

    return { projDespesas, projReceitas };
}

// --- ATUALIZAR CARD DE CONTROLES DE CAIXA REATIVO ---
// Saldo em caixa até o fim do mês selecionado.
//
// O erro anterior: gasto no cartão e financiamento não estavam na lista
// de "saídas de caixa" e não saíam em mês nenhum, porque não existia o
// conceito de pagar a fatura. O saldo só crescia, e os próprios cards da
// tela não fechavam entre si (caixa 6.300 onde receitas menos despesas
// davam 5.820 — a diferença eram exatamente as parcelas de cartão).
//
// Agora: compra no cartão entra na fatura do ciclo e a fatura inteira
// debita o caixa no mês do vencimento. Financiamento debita na parcela.
/**
 * Saldo em caixa até o fim de um mês.
 *
 * Com `idConta`, devolve o saldo daquela conta; sem, o total somando todas.
 * O total é a soma exata das partes — o mesmo percurso, só sem o filtro — para
 * não haver como o "total" e as contas individuais discordarem na tela.
 *
 * Transferência entre contas próprias entra aqui, porque move dinheiro de
 * verdade de um lugar para outro. Ela NÃO entra nos totais de despesa e receita
 * (ver projetarSobreMeses): passar R$ 500 da corrente para a poupança não é
 * gasto nem ganho, e somá-la aos dois lados inflaria o ano inteiro.
 */
export function calcularSaldoEmCaixa(ateAnoMes, idConta) {
    const contas = listaContas();
    const filtrando = idConta !== undefined && idConta !== null;

    // Saldo inicial: o da conta pedida, ou a soma de todas. Contas sem saldo
    // inicial cadastrado entram como zero, não como o antigo campo único —
    // senão o mesmo dinheiro seria contado uma vez por conta.
    let saldo = filtrando
        ? Number((contas.find(c => c.id === idConta) || {}).saldoInicial) || 0
        : contas.reduce((s, c) => s + (Number(c.saldoInicial) || 0), 0);

    // Uma conta apagada da lista deixa lançamentos apontando para o vazio;
    // contaDoLancamento os devolve para a primeira conta, e é ela que precisa
    // reconhecê-los como seus na hora de filtrar.
    const daConta = (it) => !filtrando || (contaDoLancamento(it) || {}).id === idConta;

    const formasSaidaDireta = formasQueSaemDoCaixaNoAto();

    // O saldo inicial vale a partir da data de referência: lançamentos
    // anteriores a ela já estão embutidos nele e não devem contar de novo.
    // Antes esse campo era salvo, exibido e nunca usado em cálculo nenhum.
    const referencia = (configuracoes.dataInicial || '').substring(0, 7);

    // Tudo sai da projeção, que já expande parcelas e recorrências.
    // Antes as saídas diretas eram lidas direto de `lancamentos`, então
    // despesas fixas não entrariam no saldo.
    const { projDespesas, projReceitas } = calcularProjecaoMensalTotal({ anoBase: null });

    projReceitas.forEach(mes => {
        if (mes.anoMes > ateAnoMes) return;
        if (referencia && mes.anoMes < referencia) return;
        mes.itens.forEach(it => { if (daConta(it)) saldo += Number(it.valor) || 0; });
    });

    projDespesas.forEach(mes => {
        mes.itens.forEach(it => {
            if (!daConta(it)) return;
            if (it.tipo === 'Fatura Cartão') {
                // Compra no cartão sai no mês em que a fatura do ciclo vence.
                const mesPagamento = mesVencimentoFatura(mes.anoMes, it.card);
                if (!mesPagamento || mesPagamento > ateAnoMes) return;
                if (referencia && mesPagamento < referencia) return;
                saldo -= Number(it.valor) || 0;
            } else {
                if (mes.anoMes > ateAnoMes) return;
                if (referencia && mes.anoMes < referencia) return;
                // Financiamento sai na própria parcela; as demais formas,
                // no ato. Só o que é saída de dinheiro de verdade conta.
                if (it.forma === 'Financiamento' || formasSaidaDireta.includes(it.forma)) {
                    saldo -= Number(it.valor) || 0;
                }
            }
        });
    });

    return saldo;
}

// Total já gasto no cartão cuja fatura ainda não venceu no mês de
// referência — o compromisso que o saldo sozinho não mostra.
export function calcularComprometidoEmFaturas(aPartirDeAnoMes) {
    let total = 0;
    const { projDespesas } = calcularProjecaoMensalTotal({ anoBase: null });
    projDespesas.forEach(mes => {
        mes.itens.forEach(it => {
            if (it.tipo !== 'Fatura Cartão') return;
            const mesPagamento = mesVencimentoFatura(mes.anoMes, it.card);
            if (mesPagamento && mesPagamento > aPartirDeAnoMes) total += Number(it.valor) || 0;
        });
    });
    return total;
}

/**
 * Consumo do orçamento no mês selecionado.
 *
 * Usa a MESMA base do card "Despesas" do painel — a projeção, que aloca
 * parcela e fatura no ciclo certo. Se usasse o valor cheio na data da
 * compra, o orçamento discordaria do card logo ao lado.
 */
export function calcularConsumoDoOrcamento(anoMes) {
    const tetos = configuracoes.orcamentos || {};
    const nomes = Object.keys(tetos);
    if (!nomes.length) return [];

    const { projDespesas } = calcularProjecaoMensalTotal();
    const mes = projDespesas.find(m => m.anoMes === anoMes);
    const gastoPorCategoria = {};
    (mes ? mes.itens : []).forEach(it => {
        // Transferência entre contas próprias não consome orçamento: mandar
        // dinheiro para a poupança não é gastar com nada.
        if (it.ehTransferencia) return;
        const cat = it.category || 'Sem categoria';
        gastoPorCategoria[cat] = (gastoPorCategoria[cat] || 0) + (Number(it.valor) || 0);
    });

    return nomes.map(cat => {
        const teto = Number(tetos[cat]) || 0;
        const gasto = gastoPorCategoria[cat] || 0;
        return {
            categoria: cat,
            teto,
            gasto,
            restante: teto - gasto,
            percentual: teto > 0 ? (gasto / teto) * 100 : 0
        };
    }).sort((a, b) => b.percentual - a.percentual);
}

// O filtro "Situação" oferecia "Quitada", mas cred_status era gravado
// sempre como "Em Aberto" e nenhuma função o alterava: filtrar por
// "Quitada" devolvia zero resultados, sempre. Agora a situação é
// calculada — uma dívida de cartão está quitada quando a fatura da
// última parcela já venceu.
export function situacaoDoLancamento(item) {
    const cartao = item.cred_cartao || cartaoDaForma(item.forma);
    if (!cartao) return item.prazoTipo || 'A Vista';
    return Regras.situacaoDeCartao(item, configDoCartao(cartao));
}

export function obterValorGuardadoMeta(meta) {
    if (Array.isArray(meta.aportes)) return meta.aportes.reduce((total, aporte) => total + (Number(aporte.valor) || 0), 0);
    return Number(meta.guardado) || 0;
}

export function statusMeta(meta, guardado, alvo) {
    if (guardado >= alvo) return { rotulo: 'Concluída', classe: 'meta-concluida', icone: 'check-circle-2' };
    const hoje = hojeISOLocal();
    if (meta.prazo && meta.prazo < hoje) return { rotulo: 'Prazo vencido', classe: 'meta-atrasada', icone: 'alert-circle' };
    return { rotulo: 'Em andamento', classe: 'meta-andamento', icone: 'activity' };
}

// Quantos lançamentos existem em cada cartão. Usado para avisar antes de
// remover e para detectar lançamentos de cartões que já não existem.
/**
 * Quantos lançamentos apontam para cada conta.
 *
 * Conta pelo id CRU, não pelo resolvido: a tela de configuração precisa
 * justamente distinguir "10 lançamentos na conta X" de "10 lançamentos numa
 * conta que não existe mais". contaDoLancamento devolveria a primeira conta nos
 * dois casos e o aviso de órfãos nunca apareceria.
 */
export function contarLancamentosPorConta() {
    const contagem = {};
    lancamentos.forEach(item => {
        const id = item.conta || '(sem conta)';
        contagem[id] = (contagem[id] || 0) + 1;
    });
    return contagem;
}

export function contarLancamentosPorCartao() {
    const contagem = {};
    lancamentos.forEach(item => {
        const nome = item.cred_cartao || cartaoDaForma(item.forma);
        if (nome) contagem[nome] = (contagem[nome] || 0) + 1;
    });
    return contagem;
}

// ---------------------------------------------------------------------------
// Setters do estado mutável.
//
// Um módulo ES exporta binding de leitura: outro arquivo consegue LER o valor
// atualizado, mas não consegue atribuir. Estas funções são o único caminho de
// escrita, o que também deixa rastreável quem muda o quê.
// ---------------------------------------------------------------------------
