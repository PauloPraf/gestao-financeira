/**
 * Aba de lançamentos: formulário, filtros, tabela e edição.
 */
import { situacaoDoLancamento } from './calculo.js';
import { configuracoes, contaDoLancamento, contaPadrao, formasDePagamento, lancamentos, listaCartoes, listaContas, mesmoId, nomeDaConta, novoId, salvarLocalStorage, definirLancamentos } from './estado.js';
import { escapeMetaTexto, formatarDataBr } from './formato.js';
import { atualizarControlesCaixa, reconstruirGraficos } from './painel.js';
import { openConfirmModal, showToast } from './ui.js';

export function handleFormaPagamentoChange() {
    const formaSelect = document.getElementById('lan-forma');
    if (!formaSelect) return;
    const forma = formaSelect.value;

    const divCredito = document.getElementById('campos-credito');
    const wrapperValor = document.getElementById('wrapper-valor');
    const wrapperPrazoTipo = document.getElementById('wrapper-prazo-tipo');
    const wrapperPrazoParcelas = document.getElementById('wrapper-prazo-parcelas');
    const selectTipo = document.getElementById('lan-tipo');

    if (forma === 'PIX no Crédito') {
        if (divCredito) divCredito.classList.remove('hidden');
        if (wrapperValor) wrapperValor.classList.add('hidden');
        if (wrapperPrazoTipo) wrapperPrazoTipo.classList.add('hidden');
        if (wrapperPrazoParcelas) wrapperPrazoParcelas.classList.add('hidden');
        if (selectTipo) {
            selectTipo.value = 'Receita'; 
            selectTipo.disabled = true;
        }
    } else {
        if (divCredito) divCredito.classList.add('hidden');
        if (wrapperValor) wrapperValor.classList.remove('hidden');
        if (wrapperPrazoTipo) wrapperPrazoTipo.classList.remove('hidden');
        if (selectTipo) selectTipo.disabled = false;
        handlePrazoTipoChange(); 
    }
}

export function handlePrazoTipoChange() {
    const ptSelect = document.getElementById('lan-prazo-tipo');
    if (!ptSelect) return;
    const prazoTipo = ptSelect.value;
    document.getElementById('wrapper-prazo-parcelas')?.classList.toggle('hidden', prazoTipo !== 'A Prazo');
    document.getElementById('wrapper-recorrencia-fim')?.classList.toggle('hidden', prazoTipo !== 'Recorrente');
}

export function calcularJurosAutomatico() {
    const vRecInput = document.getElementById('cre-valor-recebido');
    const vPagInput = document.getElementById('cre-valor-pagar');
    const jurosInput = document.getElementById('cre-juros');

    const recebido = vRecInput ? (parseFloat(vRecInput.value) || 0) : 0;
    const pagar = vPagInput ? (parseFloat(vPagInput.value) || 0) : 0;
    const juros = pagar - recebido;
    if (jurosInput) {
        jurosInput.value = `R$ ${Math.max(0, juros).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
    }
}

export function limparFormularioLancamento() {
    const lVal = document.getElementById('lan-valor'); if (lVal) lVal.value = '';
    const lDes = document.getElementById('lan-descricao'); if (lDes) lDes.value = '';
    const lObs = document.getElementById('lan-obs'); if (lObs) lObs.value = '';
    const cRec = document.getElementById('cre-valor-recebido'); if (cRec) cRec.value = '';
    const cPag = document.getElementById('cre-valor-pagar'); if (cPag) cPag.value = '';
    const cJur = document.getElementById('cre-juros'); if (cJur) cJur.value = 'R$ 0,00';
    const lPtz = document.getElementById('lan-prazo-tipo'); if (lPtz) lPtz.value = 'A Vista';
    const lPcl = document.getElementById('lan-parcelas'); if (lPcl) lPcl.value = '2';
    const lTrf = document.getElementById('lan-eh-transferencia');
    if (lTrf && lTrf.checked) { lTrf.checked = false; alternarModoTransferencia(); }
    handlePrazoTipoChange();
}

/**
 * Liga e desliga o modo transferência.
 *
 * No modo transferência quase nada do formulário comum se aplica: não há tipo
 * (não é receita nem despesa), não há categoria (não é gasto com nada), não há
 * forma de pagamento nem parcelamento. Esconder esses campos é mais honesto que
 * deixá-los preenchíveis e depois ignorar o que a pessoa digitou.
 */
export function alternarModoTransferencia() {
    const marcado = !!document.getElementById('lan-eh-transferencia')?.checked;

    document.getElementById('campos-transferencia')?.classList.toggle('hidden', !marcado);
    document.getElementById('campos-transferencia')?.classList.toggle('grid', marcado);

    ['wrapper-conta', 'wrapper-prazo-tipo', 'wrapper-prazo-parcelas', 'wrapper-recorrencia-fim', 'campos-credito']
        .forEach(id => { if (marcado) document.getElementById(id)?.classList.add('hidden'); });

    ['lan-tipo', 'lan-categoria', 'lan-forma'].forEach(id => {
        const campo = document.getElementById(id);
        if (campo) campo.closest('div')?.classList.toggle('hidden', marcado);
    });

    if (!marcado) {
        document.getElementById('wrapper-conta')?.classList.remove('hidden');
        handleFormaPagamentoChange();
    }

    const rotulo = document.querySelector('label[for="lan-descricao"]');
    if (rotulo) rotulo.textContent = marcado ? 'Descrição da transferência' : 'Descrição';
    const desc = document.getElementById('lan-descricao');
    if (desc) desc.placeholder = marcado ? 'Ex: Reserva do mês, Guardar para viagem...' : 'Ex: Salário, Supermercado...';
}

/**
 * Grava uma transferência como DOIS lançamentos ligados.
 *
 * Poderia ser um registro só com origem e destino, mas isso obrigaria todo
 * lugar que soma dinheiro — saldo, tabela, filtro, importação — a conhecer um
 * terceiro tipo de lançamento. Como par despesa+receita, tudo que já existe
 * continua valendo: cada metade pertence a uma conta e mexe no saldo dela.
 *
 * As duas metades carregam `ehTransferencia`, que é o que as mantém fora dos
 * totais de despesa e receita (ver projetarSobreMeses em calculo.js), e
 * `operacaoId`, o mesmo vínculo já usado pelo par do PIX no crédito — apagar
 * uma metade apaga a outra, senão sobraria dinheiro entrando sem sair.
 */
function salvarTransferencia({ data, descricao, obs, valor }) {
    const origem = document.getElementById('transf-origem')?.value;
    const destino = document.getElementById('transf-destino')?.value;

    if (!origem || !destino) {
        showToast('Cadastre pelo menos duas contas para transferir.', 'error');
        return false;
    }
    if (origem === destino) {
        showToast('Origem e destino precisam ser contas diferentes.', 'error');
        return false;
    }

    const operacaoId = novoId();
    const comum = {
        operacaoId,
        data,
        categoria: 'Transferência',
        obs,
        prazoTipo: 'A Vista',
        parcelas: 1,
        valor,
        forma: 'Transferência',
        ehTransferencia: true
    };

    lancamentos.push({
        ...comum,
        id: novoId(),
        tipo: 'Despesa',
        conta: origem,
        descricao: `[Saiu] ${descricao}`
    });
    lancamentos.push({
        ...comum,
        id: novoId(),
        tipo: 'Receita',
        conta: destino,
        descricao: `[Entrou] ${descricao}`
    });

    showToast(`Transferência de ${nomeDaConta(origem)} para ${nomeDaConta(destino)} registrada.`, 'success');
    return true;
}

export function salvarLancamento() {
    const dataIn = document.getElementById('lan-data');
    const tipoIn = document.getElementById('lan-tipo');
    const catIn = document.getElementById('lan-categoria');
    const descIn = document.getElementById('lan-descricao');
    const formIn = document.getElementById('lan-forma');
    const obsIn = document.getElementById('lan-obs');
    const pzIn = document.getElementById('lan-prazo-tipo');
    const parcIn = document.getElementById('lan-parcelas');

    const data = dataIn ? dataIn.value : "";
    const tipo = tipoIn ? tipoIn.value : "Receita";
    const categoria = catIn ? catIn.value : "Outros";
    const descricao = descIn ? descIn.value : "";
    const forma = formIn ? formIn.value : "PIX";
    const obs = obsIn ? obsIn.value : "";
    const prazoTipo = pzIn ? pzIn.value : "A Vista";
    const parcelas = parcIn ? (parseInt(parcIn.value) || 1) : 1;

    if (!data || !descricao) {
        showToast("Preencha a Data e a Descrição.", "error");
        return;
    }

    if (document.getElementById('lan-eh-transferencia')?.checked) {
        const vIn = document.getElementById('lan-valor');
        const valor = vIn ? (parseFloat(vIn.value) || 0) : 0;
        if (valor <= 0) {
            showToast("Insira um valor maior que zero.", "error");
            return;
        }
        if (!salvarTransferencia({ data, descricao, obs, valor })) return;
    } else if (forma === 'PIX no Crédito') {
        const cCartao = document.getElementById('cre-cartao');
        const cRec = document.getElementById('cre-valor-recebido');
        const cPag = document.getElementById('cre-valor-pagar');
        const cPcl = document.getElementById('cre-parcelas');

        const cred_cartao = (cCartao && cCartao.value) || listaCartoes()[0]?.nome || '';
        const cred_valor_recebido = cRec ? (parseFloat(cRec.value) || 0) : 0;
        const cred_valor_pagar = cPag ? (parseFloat(cPag.value) || 0) : 0;
        const cred_parcelas = cPcl ? (parseInt(cPcl.value) || 1) : 1;

        if (cred_valor_recebido <= 0 || cred_valor_pagar <= 0) {
            showToast("Valores precisam ser maiores que zero.", "error");
            return;
        }

        // Os dois registros representam UMA operação. Sem um vínculo, apagar
        // a entrada deixava a dívida de R$ 1.120 órfã no cartão — o app
        // passava a mostrar uma fatura sem origem.
        const operacaoId = novoId();

        // O dinheiro do PIX no crédito cai numa conta de verdade; a fatura,
        // não — ela sai pelo cartão e só debita a conta no vencimento.
        const contaDaEntrada = document.getElementById('lan-conta')?.value || contaPadrao()?.id;

        let receitaItem = {
            id: novoId(),
            operacaoId,
            conta: contaDaEntrada,
            data,
            tipo: "Receita",
            categoria: "Outros",
            descricao: `[Entrada PIX Crédito] ${descricao}`,
            forma: "PIX no Crédito",
            obs: `Recebimento: R$ ${cred_valor_recebido.toFixed(2)}. ${obs}`,
            prazoTipo: "A Vista",
            parcelas: 1,
            valor: cred_valor_recebido
        };

        let despesaItem = {
            id: novoId(),
            operacaoId,
            conta: contaDaEntrada,
            data,
            tipo: "Despesa",
            categoria,
            descricao: `[Fatura PIX Crédito] ${descricao}`,
            forma: `Cartão de Crédito - ${cred_cartao}`,
            obs: `Financiado com juros: R$ ${cred_valor_pagar.toFixed(2)}. ${obs}`,
            prazoTipo: cred_parcelas > 1 ? "A Prazo" : "A Vista",
            parcelas: cred_parcelas,
            valor: cred_valor_pagar,
            isPixCreditoDespesa: true,
            cred_cartao,
            cred_instituicao: `Banco ${cred_cartao}`,
            cred_valor_recebido,
            cred_valor_pagar,
            cred_parcelas
        };

        lancamentos.push(receitaItem);
        lancamentos.push(despesaItem);
        showToast(`PIX no Crédito associado ao ${cred_cartao} gerado!`, "success");
    } else {
        const vIn = document.getElementById('lan-valor');
        const valor = vIn ? (parseFloat(vIn.value) || 0) : 0;
        if (valor <= 0) {
            showToast("Insira um valor maior que zero.", "error");
            return;
        }

        const ehRecorrente = prazoTipo === 'Recorrente';
        let novoItem = {
            id: novoId(),
            conta: document.getElementById('lan-conta')?.value || contaPadrao()?.id,
            data, tipo, categoria, descricao, forma, obs,
            // "Recorrente" é uma marca, não um termo de pagamento: para
            // efeito de parcela a despesa fixa é sempre à vista.
            prazoTipo: ehRecorrente ? 'A Vista' : prazoTipo,
            parcelas: prazoTipo === 'A Prazo' ? parcelas : 1,
            valor,
            recorrente: ehRecorrente || undefined,
            recorrenciaFim: ehRecorrente ? (document.getElementById('lan-recorrencia-fim')?.value || '') : undefined
        };

        lancamentos.push(novoItem);
        showToast("Lançamento adicionado!", "success");
    }

    limparFormularioLancamento();
    const fSel = document.getElementById('lan-forma');
    if (fSel) fSel.value = "PIX";
    handleFormaPagamentoChange(); 

    lancamentos.sort((a, b) => new Date(a.data) - new Date(b.data));
    salvarLocalStorage();
    atualizarControlesCaixa();
    renderizarTabelas();
    reconstruirGraficos();
}

export function alternarFiltrosAvancados() {
    const painel = document.getElementById('painel-filtros-avancados');
    const botao = document.getElementById('btn-filtros-avancados');
    if (!painel) return;
    painel.classList.toggle('hidden');
    if (botao) botao.setAttribute('aria-expanded', String(!painel.classList.contains('hidden')));
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

export function atualizarFiltroCategorias() {
    const select = document.getElementById('filtro-categoria');
    if (!select) return;
    const valorAtual = select.value;
    select.innerHTML = '<option value="Todos">Todas as categorias</option>' +
        [...new Set(configuracoes.categorias)]
            .sort((a, b) => a.localeCompare(b, 'pt-BR'))
            .map(cat => `<option value="${escapeMetaTexto(cat)}">${escapeMetaTexto(cat)}</option>`).join('');
    if ([...select.options].some(option => option.value === valorAtual)) select.value = valorAtual;
}

export function limparFiltrosLancamentos() {
    ['filtro-busca-livre', 'filtro-data-inicio', 'filtro-data-fim', 'filtro-valor-min', 'filtro-valor-max'].forEach(id => {
        const campo = document.getElementById(id);
        if (campo) campo.value = '';
    });
    ['filtro-tipo', 'filtro-categoria', 'filtro-forma', 'filtro-situacao'].forEach(id => {
        const campo = document.getElementById(id);
        if (campo) campo.value = 'Todos';
    });
    const fConta = document.getElementById('filtro-conta');
    if (fConta) fConta.value = 'Todas';
    renderizarTabelas();
}

export function renderizarTabelas() {
    atualizarFiltroCategorias();
    const filtroSelect = document.getElementById('filtro-tipo');
    const filtroTipo = filtroSelect ? filtroSelect.value : 'Todos';
    const filtroCategoria = document.getElementById('filtro-categoria')?.value || 'Todos';
    const filtroForma = document.getElementById('filtro-forma')?.value || 'Todos';
    const filtroConta = document.getElementById('filtro-conta')?.value || 'Todas';
    const filtroSituacao = document.getElementById('filtro-situacao')?.value || 'Todos';
    const buscaLivre = (document.getElementById('filtro-busca-livre')?.value || '').trim().toLocaleLowerCase('pt-BR');
    const dataInicio = document.getElementById('filtro-data-inicio')?.value || '';
    const dataFim = document.getElementById('filtro-data-fim')?.value || '';
    const valorMin = parseFloat(document.getElementById('filtro-valor-min')?.value) || null;
    const valorMax = parseFloat(document.getElementById('filtro-valor-max')?.value) || null;
    const corpoLancamentos = document.getElementById('tabela-lancamentos-corpo');
    if (!corpoLancamentos) return;
    
    let registrosEncontrados = 0;
    const linhas = []; // acumula e escreve uma vez: innerHTML += no laço
                       // reprocessava o tbody inteiro a cada linha

    lancamentos.forEach(item => {
        const textoBusca = `${item.descricao || ''} ${item.obs || ''} ${item.forma || ''} ${item.categoria || ''}`.toLocaleLowerCase('pt-BR');
        const situacao = situacaoDoLancamento(item);
        if (filtroTipo !== 'Todos' && item.tipo !== filtroTipo) return;
        if (filtroCategoria !== 'Todos' && item.categoria !== filtroCategoria) return;
        if (filtroForma !== 'Todos' && item.forma !== filtroForma) return;
        // Pela conta RESOLVIDA: quem aponta para uma conta apagada aparece na
        // primeira, que é onde o saldo dele está sendo somado. Filtrar pelo id
        // cru esconderia da tela um lançamento que continua contando.
        if (filtroConta !== 'Todas' && (contaDoLancamento(item) || {}).id !== filtroConta) return;
        if (filtroSituacao !== 'Todos' && situacao !== filtroSituacao) return;
        if (buscaLivre && !textoBusca.includes(buscaLivre)) return;
        if (dataInicio && item.data < dataInicio) return;
        if (dataFim && item.data > dataFim) return;
        if (valorMin !== null && Number(item.valor) < valorMin) return;
        if (valorMax !== null && Number(item.valor) > valorMax) return;
        registrosEncontrados++;

        const badgeColor = item.tipo === "Receita"
            ? "bg-positive-soft text-positive"
            : item.tipo === "Despesa" ? "bg-negative-soft text-negative" : "bg-surface-sunken text-ink";

        let termoVisual = escapeMetaTexto(item.prazoTipo);
        if (item.prazoTipo === "A Prazo") {
            termoVisual = `<span class="font-semibold text-copper">${Number(item.parcelas) || 1}x</span>`;
        }
        if (item.recorrente) {
            const ate = item.recorrenciaFim ? ` até ${formatarDataBr(item.recorrenciaFim)}` : '';
            termoVisual = `<span class="inline-flex items-center gap-1 rounded-full bg-teal/10 px-2 py-0.5 text-[10px] font-bold text-teal"><i data-lucide="repeat" class="h-3 w-3"></i>Todo mês${ate}</span>`;
        }
        if (item.isPixCreditoDespesa) {
            termoVisual = `<span class="text-xs font-bold text-teal">${Number(item.cred_parcelas) || 1}x (${escapeMetaTexto(item.cred_cartao)})</span>`;
        }

        const corSituacao = situacao === 'Quitada' ? 'bg-positive-soft text-positive' : 'bg-surface-sunken text-muted';

        const contaDoItem = contaDoLancamento(item) || {};

        // A etiqueta é o que impede a leitura errada da tabela: sem ela, uma
        // transferência de R$ 500 parece uma despesa de R$ 500 que some dos
        // totais sem explicação.
        const etiquetaTransferencia = item.ehTransferencia
            ? '<span class="mr-1.5 inline-flex items-center gap-1 rounded-full bg-teal/10 px-2 py-0.5 align-middle text-[10px] font-bold text-teal"><i data-lucide="arrow-left-right" class="h-3 w-3"></i>Transferência</span>'
            : '';

        // Escapado: descrição, categoria e forma vêm do usuário e entravam
        // cruas no innerHTML. "Reforma <cozinha>" quebrava a célula.
        linhas.push(`
            <tr class="border-b border-line transition-colors hover:bg-surface-sunken">
                <td class="p-4 font-mono text-xs">${formatarDataBr(item.data)}</td>
                <td class="p-4">
                    <span class="rounded-full px-2 py-1 text-xs font-semibold ${badgeColor}">${escapeMetaTexto(item.tipo)}</span>
                </td>
                <td class="p-4 font-medium">${item.ehTransferencia ? '<span class="text-muted">—</span>' : escapeMetaTexto(item.categoria)}</td>
                <td class="p-4 text-xs">
                    <span class="inline-flex items-center gap-1.5 whitespace-nowrap">
                        <span class="h-2 w-2 shrink-0 rounded-full" style="background-color:${escapeMetaTexto(contaDoItem.cor || '#76817d')}"></span>${escapeMetaTexto(contaDoItem.nome || '—')}
                    </span>
                </td>
                <td class="p-4">${etiquetaTransferencia}${escapeMetaTexto(item.descricao)}</td>
                <td class="p-4 text-xs">${termoVisual}</td>
                <td class="p-4 text-xs"><span class="rounded-full px-2 py-0.5 text-[10px] font-semibold ${corSituacao}">${escapeMetaTexto(situacao)}</span></td>
                <td class="p-4 text-right font-bold ${item.tipo === 'Despesa' ? 'text-negative' : 'text-positive'}">
                    R$ ${(Number(item.valor) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </td>
                <td class="p-4 text-xs">${escapeMetaTexto(item.forma)}</td>
                <td class="p-4">
                    <div class="flex items-center justify-center gap-1">
                        <button data-acao="editarLancamento" data-arg="${item.id}" aria-label="Editar lançamento" class="flex h-11 w-11 items-center justify-center rounded-field text-muted hover:bg-surface-sunken hover:text-ink">
                            <i data-lucide="pencil" class="h-4 w-4"></i>
                        </button>
                        <button data-acao="deletarLancamento" data-arg="${item.id}" aria-label="Excluir lançamento" class="flex h-11 w-11 items-center justify-center rounded-field text-muted hover:bg-negative-soft hover:text-negative">
                            <i data-lucide="trash-2" class="h-4 w-4"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `);
    });
    // Sem estado vazio, zero registros virava uma tabela com cabeçalho e nada
    // embaixo — que é justamente a primeira tela de quem acabou de instalar.
    // As duas situações pedem ações diferentes: não ter lançamento nenhum se
    // resolve lançando; não achar nada se resolve limpando o filtro.
    if (!linhas.length) {
        const semNenhum = lancamentos.length === 0;
        corpoLancamentos.innerHTML = `
            <tr><td colspan="10" class="px-4 py-12 text-center">
                <p class="text-sm font-semibold text-ink">${semNenhum ? 'Nenhum lançamento ainda' : 'Nenhum lançamento com esses filtros'}</p>
                <p class="mt-1 text-xs text-muted">${semNenhum
                    ? 'Use o formulário acima para registrar a primeira receita ou despesa, ou importe o extrato do seu banco.'
                    : 'Ajuste os campos de busca ou use "Limpar filtros" para ver tudo de novo.'}</p>
            </td></tr>`;
    } else {
        corpoLancamentos.innerHTML = linhas.join('');
    }
    if (typeof lucide !== 'undefined') lucide.createIcons();
    const contador = document.getElementById('contador-registros-filtro');
    if (contador) contador.textContent = `${registrosEncontrados} ${registrosEncontrados === 1 ? 'registro encontrado' : 'registros encontrados'}`;
}

export function fecharEdicaoLancamento() {
    document.getElementById('modal-editar-lancamento')?.remove();
}

export function salvarEdicaoLancamento(id) {
    const item = lancamentos.find(i => mesmoId(i.id, id));
    if (!item) return;
    const data = document.getElementById('edit-lan-data').value;
    const descricao = document.getElementById('edit-lan-descricao').value.trim();
    const valor = parseFloat(document.getElementById('edit-lan-valor').value);
    if (!data || !descricao) { showToast('Preencha a data e a descrição.', 'error'); return; }
    if (!valor || valor <= 0) { showToast('Informe um valor maior que zero.', 'error'); return; }

    item.data = data;
    item.descricao = descricao;
    item.valor = valor;
    item.categoria = document.getElementById('edit-lan-categoria').value;
    item.obs = document.getElementById('edit-lan-obs').value.trim();

    // Trocar a conta é permitido até nos pares travados: mudar de qual conta o
    // dinheiro saiu não desmonta o vínculo, que é pelo operacaoId.
    const campoConta = document.getElementById('edit-lan-conta');
    if (campoConta && campoConta.value) item.conta = campoConta.value;

    // Nos pares de PIX no crédito, forma/parcelas ficam travados para não
    // desmontar a operação; nos demais, são editáveis.
    const campoForma = document.getElementById('edit-lan-forma');
    const campoParcelas = document.getElementById('edit-lan-parcelas');
    if (campoForma && !item.isPixCreditoDespesa && !item.operacaoId) {
        item.forma = campoForma.value;
        const n = parseInt(campoParcelas?.value) || 1;
        item.parcelas = n > 1 ? n : 1;
        item.prazoTipo = n > 1 ? 'A Prazo' : 'A Vista';
    }

    lancamentos.sort((a, b) => new Date(a.data) - new Date(b.data));
    salvarLocalStorage();
    fecharEdicaoLancamento();
    atualizarControlesCaixa();
    renderizarTabelas();
    reconstruirGraficos();
    showToast('Lançamento atualizado.', 'success');
}

// Não existia edição: errar R$ 65 no lugar de R$ 650 obrigava a apagar e
// redigitar os nove campos. Era o item mais citado no laudo.
export function editarLancamento(id) {
    const item = lancamentos.find(i => mesmoId(i.id, id));
    if (!item) return;
    fecharEdicaoLancamento();

    const campo = 'w-full min-h-[44px] rounded-field bg-surface px-3 shadow-border focus:shadow-border-hover';
    const rotulo = 'mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted';
    const travado = item.isPixCreditoDespesa || item.operacaoId;

    const opcoesCategoria = [...new Set(configuracoes.categorias)]
        .map(c => `<option value="${escapeMetaTexto(c)}"${c === item.categoria ? ' selected' : ''}>${escapeMetaTexto(c)}</option>`).join('');
    const opcoesConta = listaContas()
        .map(c => `<option value="${escapeMetaTexto(c.id)}"${c.id === (contaDoLancamento(item) || {}).id ? ' selected' : ''}>${escapeMetaTexto(c.nome)}</option>`).join('');
    const opcoesForma = formasDePagamento()
        .filter(f => f.valor !== 'PIX no Crédito')
        .map(f => `<option value="${escapeMetaTexto(f.valor)}"${f.valor === item.forma ? ' selected' : ''}>${escapeMetaTexto(f.rotulo)}</option>`).join('');

    document.body.insertAdjacentHTML('beforeend', `
        <div id="modal-editar-lancamento" class="fixed inset-0 z-[100] flex items-center justify-center bg-ink/55 p-4 backdrop-blur-sm" data-acao="fecharEdicaoLancamento" data-fundo="1">
            <section class="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-section bg-surface shadow-raised" role="dialog" aria-modal="true" aria-labelledby="titulo-editar-lancamento">
                <header class="border-b border-line bg-ink px-5 py-4 text-white">
                    <p class="text-[10px] font-bold uppercase tracking-[.18em] text-copper-mark">Registros financeiros</p>
                    <h2 id="titulo-editar-lancamento" class="mt-1 font-display text-xl">Editar lançamento</h2>
                </header>
                <div class="space-y-4 p-5">
                    ${travado ? `<p class="rounded-card bg-warning-soft p-3 text-[11px] leading-relaxed text-warning">Faz parte de uma operação de PIX no crédito. Data, descrição, categoria, valor e observação são editáveis; forma de pagamento e parcelas ficam travadas para não desmontar o par entrada/dívida.</p>` : ''}
                    <div class="grid grid-cols-2 gap-3">
                        <div><label for="edit-lan-data" class="${rotulo}">Data</label><input type="date" id="edit-lan-data" class="${campo}" value="${escapeMetaTexto(item.data || '')}"></div>
                        <div><label for="edit-lan-valor" class="${rotulo}">Valor total (R$)</label><input type="number" id="edit-lan-valor" min="0.01" step="0.01" class="${campo}" value="${Number(item.valor) || ''}"></div>
                    </div>
                    <div><label for="edit-lan-descricao" class="${rotulo}">Descrição</label><input type="text" id="edit-lan-descricao" class="${campo}" value="${escapeMetaTexto(item.descricao || '')}"></div>
                    <div class="grid grid-cols-2 gap-3">
                        <div><label for="edit-lan-categoria" class="${rotulo}">Categoria</label><select id="edit-lan-categoria" class="${campo}">${opcoesCategoria}</select></div>
                        <div><label for="edit-lan-conta" class="${rotulo}">Conta</label><select id="edit-lan-conta" class="${campo}">${opcoesConta}</select></div>
                    </div>
                    ${travado ? '' : `
                    <div class="grid grid-cols-2 gap-3">
                        <div><label for="edit-lan-forma" class="${rotulo}">Forma de pagamento</label><select id="edit-lan-forma" class="${campo}">${opcoesForma}</select></div>
                        <div><label for="edit-lan-parcelas" class="${rotulo}">Parcelas</label><input type="number" id="edit-lan-parcelas" min="1" max="60" class="${campo}" value="${Number(item.parcelas) || 1}"></div>
                    </div>`}
                    <div><label for="edit-lan-obs" class="${rotulo}">Observações</label><input type="text" id="edit-lan-obs" class="${campo}" value="${escapeMetaTexto(item.obs || '')}"></div>
                </div>
                <footer class="flex justify-end gap-2 border-t border-line px-5 py-4">
                    <button type="button" data-acao="fecharEdicaoLancamento" class="min-h-[44px] rounded-field bg-surface-sunken px-4 text-xs font-semibold text-ink-soft hover:bg-line">Cancelar</button>
                    <button type="button" data-acao="salvarEdicaoLancamento" data-arg="${item.id}" class="min-h-[44px] rounded-field bg-copper px-4 text-xs font-semibold text-white hover:bg-copper-mark">Salvar alterações</button>
                </footer>
            </section>
        </div>`);
    document.getElementById('edit-lan-descricao')?.focus();
}

export function deletarLancamento(id) {
    // Antes o clique no "x" apagava na hora e gravava, sem confirmar e sem
    // desfazer — num alvo pequeno, colado na borda de uma tabela que rola
    // na horizontal. "Limpar tudo" já confirmava; excluir um item, não.
    const item = lancamentos.find(item => mesmoId(item.id, id));
    if (!item) return;

    // Duas operações geram registros em par, ligados por operacaoId: o PIX no
    // crédito (entrada + dívida no cartão) e a transferência entre contas
    // (saída de uma + entrada na outra). Apagar só uma metade deixava a outra
    // órfã — no caso da transferência, dinheiro entrando sem sair de lugar
    // nenhum, e o saldo total do sistema mudava sozinho.
    const irmaos = item.operacaoId
        ? lancamentos.filter(i => i.operacaoId && mesmoId(i.operacaoId, item.operacaoId))
        : [item];

    const descricao = item.descricao ? `"${item.descricao}"` : 'este lançamento';
    const valor = `R$ ${Number(item.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
    const mensagem = irmaos.length > 1
        ? (item.ehTransferencia
            ? `Esta é uma transferência entre contas. Excluir remove as duas pontas — a saída e a entrada —, senão o dinheiro apareceria entrando sem sair de lugar nenhum. Esta ação não pode ser desfeita.`
            : `Este lançamento faz parte de uma operação de PIX no crédito. Excluir remove os ${irmaos.length} registros da operação — a entrada e a dívida no cartão. Esta ação não pode ser desfeita.`)
        : `Excluir ${descricao} de ${valor}? Esta ação não pode ser desfeita.`;

    openConfirmModal(
        irmaos.length > 1 ? (item.ehTransferencia ? "Excluir transferência" : "Excluir operação completa") : "Excluir lançamento",
        mensagem,
        () => {
            const idsParaRemover = new Set(irmaos.map(i => String(i.id)));
            definirLancamentos(lancamentos.filter(i => !idsParaRemover.has(String(i.id))));
            salvarLocalStorage();
            atualizarControlesCaixa();
            renderizarTabelas();
            reconstruirGraficos();
            showToast(irmaos.length > 1 ? "Operação removida por completo." : "Lançamento removido.", "success");
        }
    );
}

export function confirmarLimparLancamentos() {
    openConfirmModal(
        "Apagar Todos os Lançamentos", 
        "Deseja realmente excluir permanentemente todos os registros?",
        () => {
            definirLancamentos([]);
            salvarLocalStorage();
            atualizarControlesCaixa();
            renderizarTabelas();
            reconstruirGraficos();
            showToast("Todos os registros limpos!", "success");
        }
    );
}
