/**
 * Aba de metas: cadastro, aportes, progresso e extrato.
 */
import { obterValorGuardadoMeta, statusMeta } from './calculo.js';
import { mesmoId, metas, novoId, salvarLocalStorage, definirMetas } from './estado.js';
import { escapeMetaTexto, formatarDataAporteMeta, formatarDataBr, formatarMoedaMeta, hojeISOLocal } from './formato.js';
import { openConfirmModal, showToast } from './ui.js';

export function renderizarMetas() {
    const lista = document.getElementById('lista-metas');
    const resumo = document.getElementById('metas-resumo');
    if (!lista || !resumo) return;
    const totalAlvo = metas.reduce((soma, meta) => soma + (Number(meta.alvo) || 0), 0);
    const totalGuardado = metas.reduce((soma, meta) => soma + obterValorGuardadoMeta(meta), 0);
    const concluidas = metas.filter(meta => obterValorGuardadoMeta(meta) >= (Number(meta.alvo) || 0)).length;
    resumo.innerHTML = `
        <div class="bg-surface border border-line rounded-card p-4 shadow-border"><span class="block text-[10px] font-semibold uppercase tracking-wider text-muted">Metas ativas</span><strong class="block mt-1 text-xl text-ink">${metas.length}</strong></div>
        <div class="bg-surface border border-line rounded-card p-4 shadow-border"><span class="block text-[10px] font-semibold uppercase tracking-wider text-muted">Total planejado</span><strong class="block mt-1 text-lg text-ink">${formatarMoedaMeta(totalAlvo)}</strong></div>
        <div class="bg-surface border border-line rounded-card p-4 shadow-border"><span class="block text-[10px] font-semibold uppercase tracking-wider text-muted">Total guardado</span><strong class="block mt-1 text-lg text-positive">${formatarMoedaMeta(totalGuardado)}</strong></div>
        <div class="bg-warning-soft border border-warning/25 rounded-card p-4 shadow-border"><span class="block text-[10px] font-semibold uppercase tracking-wider text-warning">Concluídas</span><strong class="block mt-1 text-xl text-warning">${concluidas}</strong></div>`;
    if (!metas.length) {
        lista.innerHTML = `<div class="lg:col-span-2 border border-dashed border-line rounded-card p-8 text-center bg-surface"><i data-lucide="target" class="w-8 h-8 text-muted mx-auto mb-3"></i><h3 class="font-bold text-ink">Nenhuma meta cadastrada</h3><p class="text-xs text-muted mt-1">Crie sua primeira meta acima para começar a acompanhar seu progresso.</p></div>`;
        if (typeof lucide !== 'undefined') lucide.createIcons();
        return;
    }
    lista.innerHTML = metas.map(meta => {
        const alvo = Number(meta.alvo) || 0;
        const guardado = obterValorGuardadoMeta(meta);
        const restante = Math.max(alvo - guardado, 0);
        const percentual = alvo > 0 ? Math.min((guardado / alvo) * 100, 100) : 0;
        const status = statusMeta(meta, guardado, alvo);
        const prazo = meta.prazo ? formatarDataBr(meta.prazo) : 'Sem prazo definido';
        return `<article class="meta-card bg-surface rounded-card shadow-border overflow-hidden">
            <div class="p-4 md:p-5 border-b border-line">
                <div class="flex items-start justify-between gap-3"><div class="min-w-0"><div class="flex items-center gap-2"><i data-lucide="target" class="w-4 h-4 text-warning shrink-0"></i><h3 class="font-bold text-ink truncate">${escapeMetaTexto(meta.nome)}</h3></div><p class="text-[11px] text-muted mt-1">Prazo: ${prazo}</p></div><span class="${status.classe} inline-flex items-center gap-1 shrink-0 text-[10px] font-bold px-2 py-1 rounded-full"><i data-lucide="${status.icone}" class="w-3 h-3"></i>${status.rotulo}</span></div>
                <div class="mt-5 flex items-end justify-between gap-3"><div><span class="block text-[10px] uppercase tracking-wider text-muted font-semibold">Progresso</span><strong class="text-2xl text-ink">${percentual.toFixed(0)}%</strong></div><div class="text-right"><span class="block text-[10px] uppercase tracking-wider text-muted font-semibold">Guardado</span><strong class="text-sm text-positive">${formatarMoedaMeta(guardado)}</strong><span class="block text-[10px] text-muted">de ${formatarMoedaMeta(alvo)}</span></div></div>
                <div class="mt-3 h-3 rounded-full bg-surface-sunken overflow-hidden"><div class="meta-progress h-full rounded-full" style="width: ${percentual}%"></div></div>
                <div class="flex justify-between gap-3 mt-2 text-[10px] text-muted"><span>Faltam ${formatarMoedaMeta(restante)}</span><span>${Array.isArray(meta.aportes) ? meta.aportes.length : 0} aporte(s)</span></div>
                ${meta.observacao ? `<p class="mt-4 pt-3 border-t border-line text-xs text-muted">${escapeMetaTexto(meta.observacao)}</p>` : ''}
            </div>
            <div class="p-4 bg-surface-sunken flex flex-col sm:flex-row gap-2"><div class="flex flex-1 gap-2"><input type="number" id="aporte-${meta.id}" min="0.01" step="0.01" placeholder="Valor do aporte" class="w-full min-h-[44px] bg-surface border border-line rounded-field px-3 text-xs"><button onclick="adicionarAporteMeta(&quot;${meta.id}&quot;)" class="bg-positive hover:bg-positive/90 text-white rounded-field px-3 text-xs font-semibold min-h-[44px] whitespace-nowrap">Adicionar aporte</button></div><button onclick="abrirExtratoAportesMeta(&quot;${meta.id}&quot;)" class="border border-[#cbb9a5] bg-[#fffaf3] hover:bg-[#f4eadf] text-[#8f5d3d] rounded-field px-3 text-xs font-semibold min-h-[44px] whitespace-nowrap"><i data-lucide="receipt-text" class="w-3.5 h-3.5 inline-block mr-1 align-[-2px]"></i>Extrato de aportes</button><button onclick="editarMeta(&quot;${meta.id}&quot;)" class="border border-line bg-surface hover:bg-surface-sunken text-ink-soft rounded-field px-3 text-xs font-semibold min-h-[44px]">Editar</button><button onclick="excluirMeta(&quot;${meta.id}&quot;)" class="border border-negative/30 bg-surface hover:bg-negative-soft text-negative rounded-field px-3 text-xs font-semibold min-h-[44px]">Excluir</button></div>
        </article>`;
    }).join('');
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

export function adicionarMeta() {
    const nome = document.getElementById('meta-nome')?.value.trim();
    const alvo = parseFloat(document.getElementById('meta-alvo')?.value);
    const guardado = parseFloat(document.getElementById('meta-guardado')?.value) || 0;
    const prazo = document.getElementById('meta-prazo')?.value || '';
    const observacao = document.getElementById('meta-observacao')?.value.trim() || '';
    if (!nome || !alvo || alvo <= 0) { showToast('Informe o nome e um valor-alvo válido.', 'error'); return; }
    metas.push({ id: novoId(), nome, alvo, prazo, observacao, aportes: guardado > 0 ? [{ id: novoId(), data: hojeISOLocal(), valor: guardado }] : [] });
    salvarLocalStorage();
    ['meta-nome', 'meta-alvo', 'meta-guardado', 'meta-prazo', 'meta-observacao'].forEach(id => { const el = document.getElementById(id); if (el) el.value = id === 'meta-guardado' ? '0' : ''; });
    renderizarMetas();
    showToast('Meta criada com sucesso!', 'success');
}

export function adicionarAporteMeta(id) {
    const input = document.getElementById(`aporte-${id}`);
    const valor = parseFloat(input?.value);
    const meta = metas.find(item => mesmoId(item.id, id));
    if (!meta || !valor || valor <= 0) { showToast('Informe um valor de aporte válido.', 'error'); return; }
    if (!Array.isArray(meta.aportes)) meta.aportes = meta.guardado > 0 ? [{ id: novoId(), data: hojeISOLocal(), valor: Number(meta.guardado) }] : [];
    meta.aportes.push({ id: novoId(), data: hojeISOLocal(), valor });
    meta.guardado = obterValorGuardadoMeta(meta);
    salvarLocalStorage();
    renderizarMetas();
    showToast('Aporte registrado na meta!', 'success');
}

export function fecharExtratoAportesMeta() {
    document.getElementById('modal-extrato-aportes')?.remove();
}

export function abrirExtratoAportesMeta(id) {
    const meta = metas.find(item => mesmoId(item.id, id));
    if (!meta) return;
    const aportes = Array.isArray(meta.aportes) ? [...meta.aportes].sort((a, b) => String(b.data || '').localeCompare(String(a.data || ''))) : [];
    const total = aportes.reduce((soma, aporte) => soma + (Number(aporte.valor) || 0), 0);
    const linhas = aportes.length ? aportes.map((aporte, indice) => `
        <tr class="border-b border-[#eee9e0] last:border-0">
            <td class="px-4 py-3 text-xs text-muted">${String(aportes.length - indice).padStart(2, '0')}</td>
            <td class="px-4 py-3 text-sm text-ink">${formatarDataAporteMeta(aporte.data)}</td>
            <td class="px-4 py-3 text-right text-sm font-bold text-[#34765d]">${formatarMoedaMeta(Number(aporte.valor) || 0)}</td>
        </tr>`).join('') : `
        <tr><td colspan="3" class="px-4 py-10 text-center text-sm text-muted">Nenhum aporte registrado nesta meta.</td></tr>`;
    fecharExtratoAportesMeta();
    document.body.insertAdjacentHTML('beforeend', `
        <div id="modal-extrato-aportes" class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#18343b]/55 backdrop-blur-sm" onclick="if(event.target===this) fecharExtratoAportesMeta()">
            <section class="w-full max-w-lg overflow-hidden rounded-2xl bg-[#fbfaf7] border border-[#e6e0d6] shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="titulo-extrato-aportes">
                <header class="flex items-start justify-between gap-4 border-b border-[#e6e0d6] bg-[#18343b] px-5 py-4 text-white">
                    <div><p class="text-[10px] font-bold uppercase tracking-[.18em] text-[#e8b18c]">Histórico financeiro</p><h2 id="titulo-extrato-aportes" class="mt-1 text-lg font-bold">Extrato de aportes · ${escapeMetaTexto(meta.nome)}</h2></div>
                    <button type="button" onclick="fecharExtratoAportesMeta()" class="min-h-[44px] min-w-[44px] rounded-full text-white/80 hover:bg-white/10 hover:text-white" aria-label="Fechar extrato">&times;</button>
                </header>
                <div class="grid grid-cols-2 gap-3 border-b border-[#e6e0d6] bg-[#f4f1eb] px-5 py-4">
                    <div><span class="block text-[10px] font-bold uppercase tracking-wider text-muted">Aportes</span><strong class="mt-1 block text-lg text-[#26363a]">${aportes.length}</strong></div>
                    <div class="text-right"><span class="block text-[10px] font-bold uppercase tracking-wider text-muted">Total acumulado</span><strong class="mt-1 block text-lg text-[#34765d]">${formatarMoedaMeta(total)}</strong></div>
                </div>
                <div class="max-h-[55vh] overflow-y-auto">
                    <table class="w-full text-left"><thead class="bg-[#eeebe4] text-[10px] uppercase tracking-wider text-muted"><tr><th scope="col" class="px-4 py-3 font-bold">Nº</th><th scope="col" class="px-4 py-3 font-bold">Data</th><th scope="col" class="px-4 py-3 text-right font-bold">Valor</th></tr></thead><tbody>${linhas}</tbody></table>
                </div>
                <footer class="flex justify-end border-t border-[#e6e0d6] px-5 py-4"><button type="button" onclick="fecharExtratoAportesMeta()" class="min-h-[44px] rounded-field bg-[#b56a45] px-4 text-xs font-bold text-white hover:bg-[#9d5737]">Fechar</button></footer>
            </section>
        </div>`);
}

export function fecharEdicaoMeta() {
    document.getElementById('modal-editar-meta')?.remove();
}

export function salvarEdicaoMeta(id) {
    const meta = metas.find(item => mesmoId(item.id, id));
    if (!meta) return;
    const nome = document.getElementById('edit-meta-nome').value.trim();
    const alvo = parseFloat(document.getElementById('edit-meta-alvo').value);
    if (!nome || !alvo || alvo <= 0) { showToast('Informe o nome e um valor-alvo válido.', 'error'); return; }
    meta.nome = nome;
    meta.alvo = alvo;
    meta.prazo = document.getElementById('edit-meta-prazo').value || '';
    meta.observacao = document.getElementById('edit-meta-observacao').value.trim();
    salvarLocalStorage();
    fecharEdicaoMeta();
    renderizarMetas();
    showToast('Meta atualizada!', 'success');
}

export function editarMeta(id) {
    const meta = metas.find(item => mesmoId(item.id, id));
    if (!meta) return;
    // Eram dois prompt() nativos em sequência, um por campo, com a aparência
    // do sistema operacional — e prazo e observação nem dava para editar.
    fecharEdicaoMeta();
    const campo = 'w-full min-h-[44px] rounded-field bg-surface px-3 shadow-border focus:shadow-border-hover';
    const rotulo = 'block text-[10px] font-bold uppercase tracking-wider text-muted mb-1';
    document.body.insertAdjacentHTML('beforeend', `
        <div id="modal-editar-meta" class="fixed inset-0 z-[100] flex items-center justify-center bg-ink/55 p-4 backdrop-blur-sm" onclick="if(event.target===this) fecharEdicaoMeta()">
            <section class="w-full max-w-md overflow-hidden rounded-section bg-surface shadow-raised" role="dialog" aria-modal="true" aria-labelledby="titulo-editar-meta">
                <header class="border-b border-line bg-ink px-5 py-4 text-white">
                    <p class="text-[10px] font-bold uppercase tracking-[.18em] text-copper-mark">Metas financeiras</p>
                    <h2 id="titulo-editar-meta" class="mt-1 font-display text-xl">Editar meta</h2>
                </header>
                <div class="space-y-4 p-5">
                    <div><label for="edit-meta-nome" class="${rotulo}">Nome da meta</label><input type="text" id="edit-meta-nome" class="${campo}" value="${escapeMetaTexto(meta.nome)}"></div>
                    <div class="grid grid-cols-2 gap-3">
                        <div><label for="edit-meta-alvo" class="${rotulo}">Valor-alvo (R$)</label><input type="number" id="edit-meta-alvo" min="0.01" step="0.01" class="${campo}" value="${Number(meta.alvo) || ''}"></div>
                        <div><label for="edit-meta-prazo" class="${rotulo}">Prazo</label><input type="date" id="edit-meta-prazo" class="${campo}" value="${escapeMetaTexto(meta.prazo || '')}"></div>
                    </div>
                    <div><label for="edit-meta-observacao" class="${rotulo}">Observação</label><input type="text" id="edit-meta-observacao" class="${campo}" value="${escapeMetaTexto(meta.observacao || '')}"></div>
                </div>
                <footer class="flex justify-end gap-2 border-t border-line px-5 py-4">
                    <button type="button" onclick="fecharEdicaoMeta()" class="min-h-[44px] rounded-field bg-surface-sunken px-4 text-xs font-semibold text-ink-soft hover:bg-line">Cancelar</button>
                    <button type="button" onclick="salvarEdicaoMeta(&quot;${meta.id}&quot;)" class="min-h-[44px] rounded-field bg-copper px-4 text-xs font-semibold text-white hover:bg-copper-mark">Salvar alterações</button>
                </footer>
            </section>
        </div>`);
    document.getElementById('edit-meta-nome')?.focus();
}

export function excluirMeta(id) {
    const meta = metas.find(item => mesmoId(item.id, id));
    if (!meta) return;
    // Era confirm() nativo: caixa do sistema operacional no meio de uma
    // interface com linguagem própria, e alguns navegadores móveis a
    // suprimem. Passa a usar o modal do próprio sistema.
    openConfirmModal(
        'Excluir meta',
        `Excluir a meta "${meta.nome}"? O histórico de aportes será perdido.`,
        () => {
            definirMetas(metas.filter(item => !mesmoId(item.id, id)));
            salvarLocalStorage(); renderizarMetas(); showToast('Meta excluída.', 'success');
        }
    );
}
