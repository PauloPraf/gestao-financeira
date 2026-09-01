/**
 * Importação de extrato bancário: da leitura do arquivo à tela de conferência.
 *
 * A leitura em si (OFX e CSV) está em importador-extrato.js, que é testado.
 * Aqui fica só o fluxo de tela.
 */
import '../importador-extrato.js';
import { configuracoes, contaPadrao, formasDePagamento, lancamentos, listaContas, novoId, salvarLocalStorage } from './estado.js';
import { escapeMetaTexto, formatarDataBr } from './formato.js';
import { atualizarControlesCaixa, reconstruirGraficos } from './painel.js';
import { renderizarTabelas } from './tela-lancamentos.js';
import { openConfirmModal, showToast } from './ui.js';

let candidatosImportacao = [];

/**
 * Decide a codificação do arquivo em vez de assumir uma.
 *
 * Extrato de banco brasileiro costuma vir em latin-1, mas nem sempre —
 * e forçar latin-1 corrompe arquivo UTF-8: o cabeçalho "Descrição" vira
 * "DescriÃ§Ã£o", a coluna não é reconhecida e todas as descrições se
 * perdem. Aqui tenta-se UTF-8 primeiro; se aparecer o caractere de
 * substituição (sinal de bytes inválidos), relê como windows-1252.
 */
export function decodificarArquivo(buffer) {
    const bytes = new Uint8Array(buffer);
    const comoUtf8 = new TextDecoder('utf-8').decode(bytes);
    if (!comoUtf8.includes('�')) return comoUtf8;
    try {
        return new TextDecoder('windows-1252').decode(bytes);
    } catch {
        return comoUtf8;
    }
}

export function importarExtratoBancario(input) {
    const arquivo = input.files[0];
    input.value = '';
    if (!arquivo) return;

    const Importador = globalThis.ImportadorExtrato;
    if (!Importador) { showToast('O leitor de extrato não carregou. Recarregue a página.', 'error'); return; }

    const leitor = new FileReader();
    leitor.onload = (e) => {
        let linhas;
        try {
            linhas = Importador.lerExtrato(decodificarArquivo(e.target.result), arquivo.name);
        } catch (err) {
            console.error(err);
            showToast('Não consegui ler este arquivo.', 'error');
            return;
        }

        if (!linhas.length) {
            showToast('Nenhuma transação encontrada. O arquivo precisa ser um OFX do banco ou um CSV com colunas de data, descrição e valor.', 'error');
            return;
        }

        const indice = Importador.construirIndiceDeCategorias(lancamentos);
        candidatosImportacao = Importador.marcarDuplicados(linhas, lancamentos).map((c, i) => ({
            ...c,
            indice: i,
            categoria: Importador.sugerirCategoria(c.descricao, configuracoes.categorias, indice) || '',
            // Duplicata começa desmarcada: o padrão seguro é não repetir.
            selecionado: !c.duplicado
        }));

        abrirRevisaoImportacao(arquivo.name);
    };
    leitor.onerror = () => showToast('Falha ao abrir o arquivo.', 'error');
    leitor.readAsArrayBuffer(arquivo); // a codificação é detectada em decodificarArquivo()
}

// Duas operações distintas de propósito: abrir o modal precisa remover uma
// instância anterior SEM apagar a lista que acabou de ser montada.
export function removerModalImportacao() {
    document.getElementById('modal-importar-extrato')?.remove();
}

export function fecharRevisaoImportacao() {
    removerModalImportacao();
    candidatosImportacao = [];
}

export function alternarCandidato(i, marcado) {
    if (candidatosImportacao[i]) candidatosImportacao[i].selecionado = marcado;
    atualizarRodapeImportacao();
}

export function definirCategoriaCandidato(i, valor) {
    if (candidatosImportacao[i]) candidatosImportacao[i].categoria = valor;
}

export function marcarTodosCandidatos(marcado) {
    // "Marcar todos" não ressuscita duplicata: seria o caminho mais fácil
    // para o usuário duplicar o histórico inteiro sem perceber.
    candidatosImportacao.forEach(c => { if (!c.duplicado) c.selecionado = marcado; });
    document.querySelectorAll('[data-candidato]').forEach(cb => {
        const i = Number(cb.getAttribute('data-candidato'));
        if (!candidatosImportacao[i]?.duplicado) cb.checked = marcado;
    });
    atualizarRodapeImportacao();
}

export function atualizarRodapeImportacao() {
    const n = candidatosImportacao.filter(c => c.selecionado).length;
    const botao = document.getElementById('btn-confirmar-importacao');
    if (botao) {
        botao.textContent = n ? `Importar ${n} lançamento(s)` : 'Nenhum selecionado';
        botao.disabled = n === 0;
    }
}

export function abrirRevisaoImportacao(nomeArquivo) {
    removerModalImportacao();

    const total = candidatosImportacao.length;
    const duplicados = candidatosImportacao.filter(c => c.duplicado).length;
    const moeda = v => `R$ ${(Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

    const opcoesCategoria = (selecionada) => '<option value="">— escolher —</option>' +
        [...new Set(configuracoes.categorias)].map(c =>
            `<option value="${escapeMetaTexto(c)}"${c === selecionada ? ' selected' : ''}>${escapeMetaTexto(c)}</option>`).join('');
    // Um extrato vem de uma conta só: importar sem escolher qual jogaria tudo
    // na primeira, que é errado para quem tem conta em dois bancos.
    const opcoesConta = listaContas()
        .map(c => `<option value="${escapeMetaTexto(c.id)}">${escapeMetaTexto(c.nome)}</option>`).join('');


    const opcoesForma = formasDePagamento()
        .filter(f => f.saiDoCaixaNoAto === true)
        .map(f => `<option value="${escapeMetaTexto(f.valor)}"${f.valor === 'PIX' ? ' selected' : ''}>${escapeMetaTexto(f.rotulo)}</option>`).join('');

    const linhas = candidatosImportacao.map((c) => `
        <tr class="border-b border-line ${c.duplicado ? 'opacity-60' : ''}">
            <td class="p-2 text-center">
                <input type="checkbox" data-candidato="${c.indice}" ${c.selecionado ? 'checked' : ''}
                    data-acao-change="alternarCandidato" data-arg="${c.indice}"
                    aria-label="Importar ${escapeMetaTexto(c.descricao)}" class="h-4 w-4 accent-[#a85f3d]">
            </td>
            <td class="tabular whitespace-nowrap p-2 font-mono text-[11px]">${formatarDataBr(c.data)}</td>
            <td class="p-2">
                <span class="block max-w-[22ch] truncate text-xs text-ink sm:max-w-none" title="${escapeMetaTexto(c.descricao)}">${escapeMetaTexto(c.descricao)}</span>
                ${c.duplicado ? '<span class="mt-0.5 inline-block rounded-full bg-warning-soft px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-warning">já existe</span>' : ''}
            </td>
            <td class="p-2">
                <label class="sr-only" for="cat-imp-${c.indice}">Categoria</label>
                <select id="cat-imp-${c.indice}" data-acao-change="definirCategoriaCandidato" data-arg="${c.indice}"
                    class="min-h-[36px] w-full rounded-field bg-surface px-2 text-xs shadow-border">${opcoesCategoria(c.categoria)}</select>
            </td>
            <td class="tabular whitespace-nowrap p-2 text-right text-xs font-bold ${c.tipo === 'Despesa' ? 'text-negative' : 'text-positive'}">
                ${c.tipo === 'Despesa' ? '−' : '+'} ${moeda(c.valor)}
            </td>
        </tr>`).join('');

    document.body.insertAdjacentHTML('beforeend', `
        <div id="modal-importar-extrato" class="fixed inset-0 z-[100] flex items-center justify-center bg-ink/55 p-3 backdrop-blur-sm" data-acao="fecharRevisaoImportacao" data-fundo="1">
            <section class="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-section bg-surface shadow-raised" role="dialog" aria-modal="true" aria-labelledby="titulo-importar-extrato">
                <header class="shrink-0 border-b border-line bg-ink px-5 py-4 text-white">
                    <p class="text-[10px] font-bold uppercase tracking-[.18em] text-copper-mark">Extrato bancário</p>
                    <h2 id="titulo-importar-extrato" class="mt-1 font-display text-xl">Conferir antes de importar</h2>
                    <p class="mt-1 text-xs text-white/60">
                        ${total} transação(ões) em ${escapeMetaTexto(nomeArquivo)}${duplicados ? ` · ${duplicados} já existe(m) e vem(êm) desmarcada(s)` : ''}
                    </p>
                </header>

                <div class="shrink-0 border-b border-line bg-surface-sunken px-5 py-3">
                    <div class="flex flex-wrap items-end gap-3">
                        <div class="min-w-[12rem] flex-1">
                            <label for="imp-conta" class="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted">Conta deste extrato</label>
                            <select id="imp-conta" class="min-h-[44px] w-full rounded-field bg-surface px-2 text-xs shadow-border">${opcoesConta}</select>
                        </div>
                        <div class="min-w-[12rem] flex-1">
                            <label for="imp-forma" class="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted">Forma de pagamento</label>
                            <select id="imp-forma" class="min-h-[44px] w-full rounded-field bg-surface px-2 text-xs shadow-border">${opcoesForma}</select>
                        </div>
                        <button data-acao="marcarTodosCandidatos" data-arg="true" class="min-h-[44px] rounded-field bg-surface px-3 text-xs font-semibold text-ink shadow-border hover:bg-line">Marcar todos</button>
                        <button data-acao="marcarTodosCandidatos" data-arg="false" class="min-h-[44px] rounded-field bg-surface px-3 text-xs font-semibold text-ink shadow-border hover:bg-line">Desmarcar todos</button>
                    </div>
                    <p class="mt-2 text-[11px] leading-relaxed text-muted">
                        Deixe de fora transferências entre contas suas e o <strong>pagamento da fatura do cartão</strong> —
                        a fatura já é calculada a partir das compras, e importá-la contaria o gasto duas vezes.
                    </p>
                </div>

                <div class="min-h-0 flex-1 overflow-y-auto">
                    <table class="w-full text-left">
                        <thead class="sticky top-0 bg-surface-sunken text-[10px] uppercase tracking-wider text-muted">
                            <tr>
                                <th scope="col" class="p-2 text-center">Incluir</th>
                                <th scope="col" class="p-2">Data</th>
                                <th scope="col" class="p-2">Descrição</th>
                                <th scope="col" class="p-2">Categoria</th>
                                <th scope="col" class="p-2 text-right">Valor</th>
                            </tr>
                        </thead>
                        <tbody>${linhas}</tbody>
                    </table>
                </div>

                <footer class="flex shrink-0 justify-end gap-2 border-t border-line px-5 py-4">
                    <button type="button" data-acao="fecharRevisaoImportacao" class="min-h-[44px] rounded-field bg-surface-sunken px-4 text-xs font-semibold text-ink-soft hover:bg-line">Cancelar</button>
                    <button type="button" id="btn-confirmar-importacao" data-acao="confirmarImportacaoExtrato" class="min-h-[44px] rounded-field bg-copper px-4 text-xs font-semibold text-white hover:bg-copper-mark disabled:cursor-not-allowed disabled:opacity-45"></button>
                </footer>
            </section>
        </div>`);

    atualizarRodapeImportacao();
}

export function confirmarImportacaoExtrato() {
    const escolhidos = candidatosImportacao.filter(c => c.selecionado);
    if (!escolhidos.length) return;

    const semCategoria = escolhidos.filter(c => !c.categoria).length;
    const forma = document.getElementById('imp-forma')?.value || 'PIX';
    const conta = document.getElementById('imp-conta')?.value || contaPadrao()?.id;

    const gravar = () => {
        escolhidos.forEach(c => {
            lancamentos.push({
                id: novoId(),
                conta,
                // Guarda o identificador do banco: é o que permite reconhecer
                // esta mesma transação numa importação futura.
                fitid: c.fitid || undefined,
                data: c.data,
                tipo: c.tipo,
                categoria: c.categoria || 'Outros',
                descricao: c.descricao,
                valor: c.valor,
                forma,
                obs: 'Importado do extrato bancário',
                prazoTipo: 'A Vista',
                parcelas: 1
            });
        });

        lancamentos.sort((a, b) => new Date(a.data) - new Date(b.data));
        salvarLocalStorage();
        fecharRevisaoImportacao();
        atualizarControlesCaixa();
        renderizarTabelas();
        reconstruirGraficos();
        showToast(`${escolhidos.length} lançamento(s) importado(s).`, 'success');
    };

    if (semCategoria) {
        openConfirmModal(
            'Importar sem categoria?',
            `${semCategoria} lançamento(s) estão sem categoria e vão entrar como "Outros". Você pode ajustar depois pelo botão de editar.`,
            gravar
        );
    } else gravar();
}

// ---------------------------------------------------------------------------
// Setters do estado mutável.
//
// Um módulo ES exporta binding de leitura: outro arquivo consegue LER o valor
// atualizado, mas não consegue atribuir. Estas funções são o único caminho de
// escrita, o que também deixa rastreável quem muda o quê.
// ---------------------------------------------------------------------------
export function definirCandidatosImportacao(valor) { candidatosImportacao = valor; }
