/**
 * Aba de configurações: saldo inicial, cartões, categorias e orçamento.
 */
import { contarLancamentosPorCartao } from './calculo.js';
import { CORES_CARTAO, cartaoSelecionadoFiltro, configuracoes, formaDoCartao, formasDePagamento, lancamentos, listaCartoes, salvarLocalStorage, definirCartaoSelecionadoFiltro } from './estado.js';
import { MESES_POR_EXTENSO, escapeMetaTexto } from './formato.js';
import { atualizarControlesCaixa, reconstruirGraficos } from './painel.js';
import { lerContasDaTela, popularSelectsDeConta, renderizarContasConfig } from './tela-config-contas.js';
import { renderizarTabelas } from './tela-lancamentos.js';
import { aplicarProprietarioNoRodape, openConfirmModal, showToast } from './ui.js';

export function renderizarCartoesConfig() {
    const lista = document.getElementById('lista-cartoes');
    if (!lista) return;

    const cartoes = listaCartoes();
    const contagem = contarLancamentosPorCartao();

    if (!cartoes.length) {
        lista.innerHTML = `<p class="rounded-field bg-surface p-4 text-center text-xs text-muted shadow-border">Nenhum cartão cadastrado. Sem cartão, compras no crédito não podem ser lançadas.</p>`;
    } else {
        lista.innerHTML = cartoes.map((c, i) => {
            const usos = contagem[c.nome] || 0;
            return `
            <div class="rounded-field bg-surface p-3 shadow-border">
                <div class="flex items-center gap-2">
                    <span class="h-2.5 w-2.5 shrink-0 rounded-full" style="background-color:${escapeMetaTexto(c.cor)}"></span>
                    <label for="cfg-cartao-nome-${i}" class="sr-only">Nome do cartão ${i + 1}</label>
                    <input type="text" id="cfg-cartao-nome-${i}" value="${escapeMetaTexto(c.nome)}" data-campo="nome" data-indice="${i}"
                        class="min-h-[44px] flex-1 rounded-field bg-surface-sunken px-2 text-sm font-semibold text-ink shadow-border focus:shadow-border-hover">
                    <button data-acao="removerCartao" data-arg="${i}" aria-label="Remover cartão ${escapeMetaTexto(c.nome)}"
                        class="flex h-11 w-11 shrink-0 items-center justify-center rounded-field text-muted hover:bg-negative-soft hover:text-negative">
                        <i data-lucide="trash-2" class="h-4 w-4"></i>
                    </button>
                </div>
                <div class="mt-2 grid grid-cols-2 gap-2">
                    <div>
                        <label for="cfg-cartao-fim-${i}" class="mb-1 block text-[9px] font-bold uppercase tracking-wider text-muted">Fechamento</label>
                        <input type="number" id="cfg-cartao-fim-${i}" value="${Number(c.fim) || 1}" min="1" max="31" data-campo="fim" data-indice="${i}" data-acao-input="atualizarResumoCiclos"
                            class="min-h-[44px] w-full rounded-field bg-surface-sunken px-2 text-center text-ink shadow-border focus:shadow-border-hover">
                    </div>
                    <div>
                        <label for="cfg-cartao-venc-${i}" class="mb-1 block text-[9px] font-bold uppercase tracking-wider text-muted">Vencimento</label>
                        <input type="number" id="cfg-cartao-venc-${i}" value="${Number(c.vencimento) || 1}" min="1" max="31" data-campo="vencimento" data-indice="${i}" data-acao-input="atualizarResumoCiclos"
                            class="min-h-[44px] w-full rounded-field bg-surface-sunken px-2 text-center text-ink shadow-border focus:shadow-border-hover">
                    </div>
                </div>
                <p data-resumo="${i}" class="mt-2 text-[11px] leading-relaxed text-muted"></p>
                <p class="mt-1 text-[10px] text-muted">${usos} lançamento(s) neste cartão.</p>
            </div>`;
        }).join('');
    }

    atualizarResumoCiclos();

    // Lançamentos apontando para um cartão que não está mais na lista
    // continuam sendo calculados (caem no primeiro cartão), mas o usuário
    // precisa saber que isso está acontecendo.
    const nomes = new Set(cartoes.map(c => c.nome));
    const orfaos = Object.entries(contagem).filter(([nome]) => !nomes.has(nome));
    const aviso = document.getElementById('aviso-cartoes-orfaos');
    if (aviso) {
        if (orfaos.length) {
            aviso.textContent = `Existem lançamentos em cartões que não estão mais cadastrados: ${orfaos.map(([n, q]) => `${n} (${q})`).join(', ')}. Eles continuam sendo calculados pelo ciclo do primeiro cartão da lista. Recadastre o cartão com o mesmo nome para voltar ao ciclo correto.`;
            aviso.classList.remove('hidden');
        } else {
            aviso.classList.add('hidden');
        }
    }

    if (typeof lucide !== 'undefined') lucide.createIcons();
}

/**
 * Reescreve a frase que explica o ciclo de cada cartão, lendo os campos como
 * estão na tela — inclusive antes de salvar.
 *
 * Era uma função interna pendurada em `window` para o `oninput` do campo
 * conseguir chamá-la. Agora é uma função de módulo comum: lê o que precisa do
 * próprio DOM, sem depender do fechamento sobre a lista de cartões.
 */
export function atualizarResumoCiclos() {
    const lista = document.getElementById('lista-cartoes');
    if (!lista) return;

    const hoje = new Date();
    const mesExemplo = MESES_POR_EXTENSO[hoje.getMonth()];
    const mesSeguinte = MESES_POR_EXTENSO[(hoje.getMonth() + 1) % 12];

    listaCartoes().forEach((c, i) => {
        const el = lista.querySelector(`[data-resumo="${i}"]`);
        if (!el) return;
        // Mesma faixa da leitura definitiva: a frase que explica o ciclo tem de
        // descrever o que o cálculo vai fazer, não o que foi digitado.
        const fim = diaDoMesValido(document.getElementById(`cfg-cartao-fim-${i}`)?.value, Number(c.fim) || 1);
        const venc = diaDoMesValido(document.getElementById(`cfg-cartao-venc-${i}`)?.value, Number(c.vencimento) || 1);
        el.textContent = `Compras até o dia ${fim} de ${mesExemplo} entram na fatura que fecha no dia ${fim} e sai do caixa no dia ${venc} de ${mesSeguinte}.`;
    });
}

/**
 * Prende um dia do mês na faixa 1–31.
 *
 * O `min="1" max="31"` do campo é dica para o navegador, não garantia: o valor
 * chega aqui como texto e o `parseInt` aceita o que vier. Um vencimento
 * negativo produzia uma fatura vencendo no mês ANTERIOR ao ciclo — conferido:
 * com vencimento -3, a fatura do ciclo de junho vencia em 27/06, antes de o
 * ciclo fechar. O dinheiro saía do caixa antes das compras entrarem nele.
 */
function diaDoMesValido(valor, padrao) {
    const n = parseInt(valor, 10);
    if (!Number.isFinite(n)) return padrao;
    return Math.min(31, Math.max(1, n));
}

// Lê os campos da tela de volta para configuracoes.cartoes.
export function lerCartoesDaTela() {
    const lista = document.getElementById('lista-cartoes');
    if (!lista) return listaCartoes();
    const atuais = listaCartoes();
    return atuais.map((c, i) => {
        const nome = (document.getElementById(`cfg-cartao-nome-${i}`)?.value || '').trim() || c.nome;
        return {
            nome,
            fim: diaDoMesValido(document.getElementById(`cfg-cartao-fim-${i}`)?.value, Number(c.fim) || 1),
            vencimento: diaDoMesValido(document.getElementById(`cfg-cartao-venc-${i}`)?.value, Number(c.vencimento) || 1),
            cor: c.cor || CORES_CARTAO[i % CORES_CARTAO.length]
        };
    });
}

export function adicionarCartao() {
    const cartoes = lerCartoesDaTela();
    const usados = new Set(cartoes.map(c => c.nome.toLocaleLowerCase('pt-BR')));
    let nome = 'Novo cartão';
    let n = 2;
    while (usados.has(nome.toLocaleLowerCase('pt-BR'))) nome = `Novo cartão ${n++}`;

    cartoes.push({ nome, fim: 1, vencimento: 10, cor: CORES_CARTAO[cartoes.length % CORES_CARTAO.length] });
    configuracoes.cartoes = cartoes;
    salvarLocalStorage();
    renderizarCartoesConfig();
    popularFormasDePagamento();
    popularSelectCartoes();
    showToast('Cartão adicionado. Ajuste o nome e as datas.', 'success');
    document.getElementById(`cfg-cartao-nome-${cartoes.length - 1}`)?.focus();
}

export function removerCartao(indice) {
    const cartoes = lerCartoesDaTela();
    const alvo = cartoes[indice];
    if (!alvo) return;

    const usos = contarLancamentosPorCartao()[alvo.nome] || 0;
    const mensagem = usos
        ? `O cartão "${alvo.nome}" tem ${usos} lançamento(s). Eles não serão apagados, mas passarão a ser calculados pelo ciclo do primeiro cartão da lista até você recadastrá-lo com o mesmo nome.`
        : `Remover o cartão "${alvo.nome}"?`;

    openConfirmModal('Remover cartão', mensagem, () => {
        cartoes.splice(indice, 1);
        configuracoes.cartoes = cartoes;
        if (!cartoes.some(c => c.nome === cartaoSelecionadoFiltro)) {
            definirCartaoSelecionadoFiltro(cartoes[0]?.nome || '');
        }
        salvarLocalStorage();
        renderizarCartoesConfig();
        popularFormasDePagamento();
        popularSelectCartoes();
        renderizarTabelas();
        atualizarControlesCaixa();
        reconstruirGraficos();
        showToast('Cartão removido.', 'success');
    });
}

// Select de cartão do fluxo de PIX no crédito.
export function popularSelectCartoes() {
    const sel = document.getElementById('cre-cartao');
    if (!sel) return;
    const anterior = sel.value;
    sel.innerHTML = listaCartoes().map(c => `<option value="${escapeMetaTexto(c.nome)}">${escapeMetaTexto(c.nome)}</option>`).join('');
    if (anterior && listaCartoes().some(c => c.nome === anterior)) sel.value = anterior;
}

export function popularFormasDePagamento() {
    const opcoes = formasDePagamento().map(f => `<option value="${escapeMetaTexto(f.valor)}">${escapeMetaTexto(f.rotulo)}</option>`).join('');

    const doFormulario = document.getElementById('lan-forma');
    if (doFormulario) {
        const anterior = doFormulario.value;
        doFormulario.innerHTML = opcoes;
        if (anterior) doFormulario.value = anterior;
    }

    const doFiltro = document.getElementById('filtro-forma');
    if (doFiltro) {
        const anterior = doFiltro.value;
        doFiltro.innerHTML = '<option value="Todos">Todas as formas</option>' + opcoes;
        doFiltro.value = anterior || 'Todos';
    }
}

export function carregarConfiguracoesEmTela() {
    const propInput = document.getElementById('cfg-proprietario');
    if (propInput) propInput.value = configuracoes.proprietario || '';

    const dataIniInput = document.getElementById('cfg-data-inicial');
    if (dataIniInput) dataIniInput.value = configuracoes.dataInicial;

    renderizarContasConfig();
    popularSelectsDeConta();

    // Os cartões são uma lista: a tela é montada a partir dela.
    // "Dia Início" deixou de ser campo — o ciclo abre no dia seguinte ao
    // fechamento, então era um segundo valor que podia contradizer o primeiro.
    renderizarCartoesConfig();

    const divLista = document.getElementById('lista-categorias');
    if (divLista) {
        // Cada categoria carrega, opcionalmente, um teto mensal de gasto.
        // Em branco = sem limite, que é o comportamento de antes.
        divLista.innerHTML = configuracoes.categorias.map((cat, index) => `
            <div class="mb-1 flex items-center gap-2 rounded-field bg-surface-sunken px-2 py-1.5">
                <span class="min-w-0 flex-1 truncate text-sm text-ink">${escapeMetaTexto(cat)}</span>
                <div class="flex shrink-0 items-center gap-1">
                    <span class="text-[10px] font-semibold text-muted">R$</span>
                    <label for="orc-${index}" class="sr-only">Teto mensal para ${escapeMetaTexto(cat)}</label>
                    <input type="number" id="orc-${index}" min="0" step="0.01" inputmode="decimal"
                        value="${Number(configuracoes.orcamentos?.[cat]) || ''}" placeholder="sem teto"
                        data-orcamento-categoria="${escapeMetaTexto(cat)}"
                        class="min-h-[36px] w-24 rounded-field bg-surface px-2 text-right text-xs text-ink shadow-border focus:shadow-border-hover">
                </div>
                <button data-acao="removerCategoria" data-arg="${index}" aria-label="Remover categoria ${escapeMetaTexto(cat)}"
                    class="flex h-11 w-11 shrink-0 items-center justify-center rounded-field text-muted hover:bg-negative-soft hover:text-negative">
                    <i data-lucide="trash-2" class="h-3.5 w-3.5"></i>
                </button>
            </div>
        `).join('');
    }
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

export function salvarConfiguracoes() {
    const dIniInput = document.getElementById('cfg-data-inicial');
    configuracoes.dataInicial = dIniInput ? dIniInput.value : "2026-06-01";
    const propIn = document.getElementById('cfg-proprietario');
    if (propIn) configuracoes.proprietario = propIn.value.trim();

    // Nome, tipo e saldo inicial de cada conta vêm dos campos da tela. Os
    // lançamentos guardam o ID da conta, não o nome, então renomear não
    // precisa de propagação — ao contrário do que acontece com os cartões.
    configuracoes.contas = lerContasDaTela();

    // Tetos por categoria. Campo vazio remove o teto em vez de gravar zero,
    // senão "sem limite" viraria "limite de R$ 0,00".
    const orcamentos = {};
    document.querySelectorAll('[data-orcamento-categoria]').forEach(campo => {
        const categoria = campo.getAttribute('data-orcamento-categoria');
        const valor = parseFloat(campo.value);
        if (Number.isFinite(valor) && valor > 0) orcamentos[categoria] = valor;
    });
    configuracoes.orcamentos = orcamentos;

    // Renomear um cartão precisa acompanhar os lançamentos, senão eles
    // ficam órfãos: a forma de pagamento guarda o nome dentro da string.
    const antes = listaCartoes().map(c => c.nome);
    const depois = lerCartoesDaTela();
    depois.forEach((c, i) => {
        const nomeAntigo = antes[i];
        if (!nomeAntigo || nomeAntigo === c.nome) return;
        lancamentos.forEach(item => {
            if (item.forma === formaDoCartao(nomeAntigo)) item.forma = formaDoCartao(c.nome);
            if (item.cred_cartao === nomeAntigo) {
                item.cred_cartao = c.nome;
                item.cred_instituicao = `Banco ${c.nome}`;
            }
        });
        // Pelo setter: atribuir direto a um import lança em módulo ES.
        if (cartaoSelecionadoFiltro === nomeAntigo) definirCartaoSelecionadoFiltro(c.nome);
    });
    configuracoes.cartoes = depois;

    salvarLocalStorage();
    popularFormasDePagamento();
    popularSelectCartoes();
    renderizarCartoesConfig();
    // Sem estas duas, renomear uma conta atualizava só o cadastro: os seletores
    // do formulário e o filtro da tabela continuavam mostrando o nome antigo.
    renderizarContasConfig();
    popularSelectsDeConta();
    atualizarControlesCaixa();
    renderizarTabelas();
    // Faltava reconstruir os gráficos: mudar o ciclo do cartão recalculava
    // os cards mas deixava os gráficos com a distribuição antiga, ou seja,
    // dois números diferentes para o mesmo mês na mesma tela.
    reconstruirGraficos();
    aplicarProprietarioNoRodape();
    showToast("Configurações aplicadas!", "success");
}

export function adicionarCategoria() {
    const input = document.getElementById('nova-categoria');
    if (!input) return;
    const nome = input.value.trim();
    if (nome && !configuracoes.categorias.includes(nome)) {
        configuracoes.categorias.push(nome);
        input.value = '';
        salvarLocalStorage();
        carregarConfiguracoesEmTela();
        atualizarCategoriasSelect();
        showToast(`Categoria adicionada!`, "success");
    }
}

export function removerCategoria(index) {
    configuracoes.categorias.splice(index, 1);
    salvarLocalStorage();
    carregarConfiguracoesEmTela();
    atualizarCategoriasSelect();
    showToast(`Categoria removida!`, "success");
}

export function atualizarCategoriasSelect() {
    const select = document.getElementById('lan-categoria');
    if (!select) return;
    // Escapado: o nome da categoria é digitado pelo usuário. Uma categoria
    // chamada  x"><script>  fechava o <option> e injetava markup na página.
    select.innerHTML = configuracoes.categorias
        .map(cat => `<option value="${escapeMetaTexto(cat)}">${escapeMetaTexto(cat)}</option>`).join('');
}
