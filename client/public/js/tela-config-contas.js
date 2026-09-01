/**
 * Cadastro de contas.
 *
 * Antes o sistema tinha um número solto — `configuracoes.saldoInicial` — e
 * assumia que todo o dinheiro morava no mesmo lugar. Quem tem conta corrente,
 * poupança e dinheiro na carteira via os três somados num total só, e não tinha
 * como saber se a conta do aluguel ia virar antes do dia 5.
 *
 * O saldo inicial passou a ser por conta. A migração em estado.js cria uma
 * "Conta principal" com exatamente o valor que já estava lá, então quem não
 * quiser usar várias contas não percebe diferença nenhuma.
 *
 * Segue o mesmo desenho do cadastro de cartões: a tela É a lista, os campos são
 * lidos de volta na hora de salvar, e renomear propaga para os lançamentos.
 */
import { contarLancamentosPorConta } from './calculo.js';
import { CORES_CONTA, TIPOS_DE_CONTA, configuracoes, listaContas, novoId, salvarLocalStorage } from './estado.js';
import { formatarMoeda, escapeMetaTexto } from './formato.js';
import { atualizarControlesCaixa, reconstruirGraficos } from './painel.js';
import { renderizarTabelas } from './tela-lancamentos.js';
import { openConfirmModal, showToast } from './ui.js';

/** Lê a lista de contas como está nos campos da tela, antes de salvar. */
export function lerContasDaTela() {
    return listaContas().map((conta, i) => {
        const campo = (nome) => document.querySelector(`[data-conta-campo="${nome}"][data-indice="${i}"]`);
        const nome = campo('nome');
        const tipo = campo('tipo');
        const saldo = campo('saldo');
        return {
            ...conta,
            nome: nome ? nome.value.trim() || conta.nome : conta.nome,
            tipo: tipo ? tipo.value : conta.tipo,
            saldoInicial: saldo ? (parseFloat(saldo.value) || 0) : (Number(conta.saldoInicial) || 0)
        };
    });
}

export function renderizarContasConfig() {
    const lista = document.getElementById('lista-contas');
    if (!lista) return;

    const contas = listaContas();
    const contagem = contarLancamentosPorConta();

    if (!contas.length) {
        lista.innerHTML = `<p class="rounded-field bg-surface p-4 text-center text-xs text-muted shadow-border">Nenhuma conta cadastrada. Sem conta, o saldo não tem onde ficar.</p>`;
    } else {
        const total = contas.reduce((s, c) => s + (Number(c.saldoInicial) || 0), 0);
        lista.innerHTML = contas.map((c, i) => {
            const usos = contagem[c.id] || 0;
            const opcoesTipo = TIPOS_DE_CONTA.map(t =>
                `<option value="${t.id}" ${t.id === c.tipo ? 'selected' : ''}>${t.rotulo}</option>`).join('');
            return `
            <div class="rounded-field bg-surface p-3 shadow-border">
                <div class="flex items-center gap-2">
                    <span class="h-2.5 w-2.5 shrink-0 rounded-full" style="background-color:${escapeMetaTexto(c.cor)}"></span>
                    <label for="cfg-conta-nome-${i}" class="sr-only">Nome da conta ${i + 1}</label>
                    <input type="text" id="cfg-conta-nome-${i}" value="${escapeMetaTexto(c.nome)}" data-conta-campo="nome" data-indice="${i}"
                        class="min-h-[44px] flex-1 rounded-field bg-surface-sunken px-2 text-sm font-semibold text-ink shadow-border focus:shadow-border-hover">
                    <button data-acao="removerConta" data-arg="${i}" aria-label="Remover conta ${escapeMetaTexto(c.nome)}"
                        class="flex h-11 w-11 shrink-0 items-center justify-center rounded-field text-muted hover:bg-negative-soft hover:text-negative">
                        <i data-lucide="trash-2" class="h-4 w-4"></i>
                    </button>
                </div>
                <div class="mt-2 grid grid-cols-2 gap-2">
                    <div>
                        <label for="cfg-conta-tipo-${i}" class="mb-1 block text-[9px] font-bold uppercase tracking-wider text-muted">Tipo</label>
                        <select id="cfg-conta-tipo-${i}" data-conta-campo="tipo" data-indice="${i}"
                            class="min-h-[44px] w-full rounded-field bg-surface-sunken px-2 text-xs text-ink shadow-border focus:shadow-border-hover">${opcoesTipo}</select>
                    </div>
                    <div>
                        <label for="cfg-conta-saldo-${i}" class="mb-1 block text-[9px] font-bold uppercase tracking-wider text-muted">Saldo inicial (R$)</label>
                        <input type="number" id="cfg-conta-saldo-${i}" value="${Number(c.saldoInicial) || 0}" step="0.01" inputmode="decimal" data-conta-campo="saldo" data-indice="${i}"
                            class="min-h-[44px] w-full rounded-field bg-surface-sunken px-2 text-right text-ink shadow-border focus:shadow-border-hover">
                    </div>
                </div>
                <p class="mt-1 text-[10px] text-muted">${usos} lançamento(s) nesta conta.</p>
            </div>`;
        }).join('');

        lista.innerHTML += `<p class="px-1 text-[11px] text-muted">Soma dos saldos iniciais: <strong class="text-ink tabular-nums">${formatarMoeda(total)}</strong>, válida a partir da data de referência.</p>`;
    }

    // Lançamento apontando para uma conta que não existe mais continua sendo
    // contado — cai na primeira conta, para o dinheiro não sumir do saldo. Mas
    // o usuário precisa saber que está acontecendo.
    const ids = new Set(contas.map(c => c.id));
    const orfaos = Object.entries(contagem).filter(([id]) => !ids.has(id));
    const aviso = document.getElementById('aviso-contas-orfas');
    if (aviso) {
        if (orfaos.length) {
            const quantos = orfaos.reduce((s, [, q]) => s + q, 0);
            aviso.textContent = `${quantos} lançamento(s) apontam para uma conta que não está mais cadastrada. Eles continuam somando no saldo da primeira conta da lista. Edite-os para escolher a conta certa.`;
            aviso.classList.remove('hidden');
        } else {
            aviso.classList.add('hidden');
        }
    }

    if (typeof lucide !== 'undefined') lucide.createIcons();
}

export function adicionarConta() {
    const contas = lerContasDaTela();
    const usados = new Set(contas.map(c => c.nome.toLocaleLowerCase('pt-BR')));
    let nome = 'Nova conta';
    let n = 2;
    while (usados.has(nome.toLocaleLowerCase('pt-BR'))) nome = `Nova conta ${n++}`;

    contas.push({
        id: novoId(),
        nome,
        tipo: 'corrente',
        saldoInicial: 0,
        cor: CORES_CONTA[contas.length % CORES_CONTA.length]
    });
    configuracoes.contas = contas;
    salvarLocalStorage();
    renderizarContasConfig();
    popularSelectsDeConta();
    showToast('Conta adicionada. Ajuste o nome e o saldo inicial.', 'success');
    document.getElementById(`cfg-conta-nome-${contas.length - 1}`)?.focus();
}

export function removerConta(indice) {
    const contas = lerContasDaTela();
    const alvo = contas[indice];
    if (!alvo) return;

    // A última conta não pode sair: sem nenhuma conta não existe onde o saldo
    // inicial mora, e todo lançamento ficaria órfão de uma vez.
    if (contas.length === 1) {
        showToast('Esta é a única conta. Renomeie-a em vez de removê-la.', 'error');
        return;
    }

    const usos = contarLancamentosPorConta()[alvo.id] || 0;
    const mensagem = usos
        ? `A conta "${alvo.nome}" tem ${usos} lançamento(s). Eles não serão apagados, mas passarão a somar no saldo da primeira conta da lista até você editá-los.`
        : `Remover a conta "${alvo.nome}"?`;

    openConfirmModal('Remover conta', mensagem, () => {
        contas.splice(indice, 1);
        configuracoes.contas = contas;
        salvarLocalStorage();
        renderizarContasConfig();
        popularSelectsDeConta();
        renderizarTabelas();
        atualizarControlesCaixa();
        reconstruirGraficos();
        showToast('Conta removida.', 'success');
    });
}

/**
 * Preenche todos os campos de escolha de conta do sistema.
 *
 * São quatro: o do formulário de lançamento, os dois da transferência (origem e
 * destino) e o filtro da tabela. Concentrar aqui evita que adicionar uma conta
 * atualize três deles e esqueça o quarto.
 */
export function popularSelectsDeConta() {
    const contas = listaContas();
    const opcoes = contas.map(c => `<option value="${escapeMetaTexto(c.id)}">${escapeMetaTexto(c.nome)}</option>`).join('');

    ['lan-conta', 'transf-origem', 'transf-destino', 'edit-lan-conta'].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        const anterior = el.value;
        el.innerHTML = opcoes;
        if (contas.some(c => c.id === anterior)) el.value = anterior;
    });

    // O destino da transferência começa na segunda conta, quando existe: é o
    // único par que faz sentido de saída, já que origem e destino iguais é erro.
    const destino = document.getElementById('transf-destino');
    if (destino && contas.length > 1 && destino.value === document.getElementById('transf-origem')?.value) {
        destino.value = contas[1].id;
    }

    const filtro = document.getElementById('filtro-conta');
    if (filtro) {
        const anterior = filtro.value;
        filtro.innerHTML = '<option value="Todas">Todas as contas</option>' + opcoes;
        filtro.value = contas.some(c => c.id === anterior) ? anterior : 'Todas';
    }
}
