/**
 * Saídas e entradas de arquivo: backup JSON, planilha CSV e extrato PDF.
 */
import { renderizarMetas } from './tela-metas.js';
import { reconstruirGraficos } from './painel.js';
import { atualizarControlesCaixa } from './painel-cards.js';
import { renderizarTabelas } from './tela-lancamentos.js';
import { atualizarCategoriasSelect, carregarConfiguracoesEmTela } from './tela-config.js';
import { calcularSaldoEmCaixa, situacaoDoLancamento } from './calculo.js';
import { configuracoes, contaDoLancamento, definirConfiguracoes, definirLancamentos, definirMetas, isLocalStorageAvailable, lancamentos, metas, safeLoad, safeSave, salvarLocalStorage } from './estado.js';
import { escapeMetaTexto, formatarDataBr, hojeISOLocal, paraISOLocal } from './formato.js';
import { atualizarLembreteBackup, openConfirmModal, showToast } from './ui.js';

// --- EXPORTAÇÃO DE BACKUPS ---
export function exportarBackupDados() {
    try {
        const dados = { configuracoes, lancamentos, metas, versao: "2.1", exportadoEm: new Date().toISOString() };
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(dados));
        const downloadAnchor = document.createElement('a');
        const dataAtual = hojeISOLocal();
        
        // O nome do arquivo carregava o nome da pessoa; agora sai neutro.
        downloadAnchor.setAttribute("href", dataStr);
        downloadAnchor.setAttribute("download", `backup-gestao-financeira-${dataAtual}.json`);
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();

        safeSave('fin_ultimo_backup', new Date().toISOString());
        atualizarLembreteBackup();
        showToast("Cópia de segurança exportada!", "success");
    } catch {
        showToast("Erro ao tentar gerar arquivo de backup.", "error");
    }
}

// Exportação para planilha. O JSON de backup é formato de máquina e não
// abre no Excel; o PDF não é editável. Faltava a válvula de escape para
// quando ele quiser fazer uma conta que o sistema não faz.
export function exportarCSV() {
    if (!lancamentos.length) { showToast('Não há lançamentos para exportar.', 'error'); return; }

    const escapar = (v) => {
        const texto = String(v ?? '');
        // Ponto e vírgula como separador e vírgula decimal: é o que o
        // Excel em português espera. Aspas duplas viram duplicadas.
        return /[";\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
    };
    const moeda = (v) => String((Number(v) || 0).toFixed(2)).replace('.', ',');

    // Conta e Transferência são colunas, não filtro: numa planilha a pessoa vai
    // somar a coluna Valor. Sem a marca, uma transferência de R$ 500 entraria
    // como despesa E como receita e o total sairia inflado dos dois lados —
    // exatamente o erro que o painel evita ao excluí-la dos cards.
    const cabecalho = ['Data', 'Tipo', 'Conta', 'Categoria', 'Descrição', 'Forma de pagamento', 'Termo', 'Parcelas', 'Valor total', 'Situação', 'Transferência', 'Observação'];
    const linhas = [...lancamentos]
        .sort((a, b) => String(a.data).localeCompare(String(b.data)))
        .map(i => [
            formatarDataBr(i.data), i.tipo, (contaDoLancamento(i) || {}).nome || '',
            i.categoria, i.descricao, i.forma,
            i.recorrente ? 'Todo mês' : i.prazoTipo,
            Number(i.parcelas) || 1, moeda(i.valor), situacaoDoLancamento(i),
            i.ehTransferencia ? 'Sim' : 'Não', i.obs || ''
        ].map(escapar).join(';'));

    // BOM explícito por escape: sem ele o Excel abre acentuação quebrada,
    // e o caractere literal não sobrevive a toda ferramenta de edição.
    const conteudo = '﻿' + [cabecalho.map(escapar).join(';'), ...linhas].join('\r\n');
    const url = URL.createObjectURL(new Blob([conteudo], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `lancamentos-${hojeISOLocal()}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    showToast(`${lancamentos.length} lançamento(s) exportado(s) para planilha.`, 'success');
}

// ===================================================================
// IMPORTAÇÃO DE EXTRATO BANCÁRIO
//
// Nada entra automaticamente. Um extrato traz transferência entre contas
// próprias, estorno e o pagamento da fatura do cartão — este último NÃO
// pode virar despesa nova, porque a fatura já é calculada a partir das
// compras. Por isso existe a tela de conferência.
// ===================================================================

// A validação anterior era só "as duas chaves existem e são truthy".
// Um arquivo com configuracoes: {} passava, era GRAVADO no localStorage
// antes de renderizar, e então a tela quebrava — sem caminho de volta
// pela interface, porque o dado corrompido já estava salvo.
export function validarBackup(dados) {
    const problemas = [];
    if (!dados || typeof dados !== 'object') return ['O arquivo não contém um backup válido.'];

    if (!Array.isArray(dados.lancamentos)) {
        problemas.push('A lista de lançamentos está ausente ou não é uma lista.');
    } else {
        const invalidos = dados.lancamentos.filter(i =>
            !i || typeof i !== 'object' ||
            typeof i.data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(i.data) ||
            !Number.isFinite(Number(i.valor)) ||
            (i.tipo !== 'Receita' && i.tipo !== 'Despesa')
        );
        if (invalidos.length) problemas.push(`${invalidos.length} de ${dados.lancamentos.length} lançamentos têm data, valor ou tipo inválidos.`);
    }

    const c = dados.configuracoes;
    if (!c || typeof c !== 'object') problemas.push('As configurações estão ausentes.');
    else {
        // Contas: a lista nova, ou o campo único antigo. Backup gerado antes
        // desta versão traz só `saldoInicial`, e a migração no boot o converte
        // em uma conta — recusar o arquivo aqui seria recusar dado bom.
        const temContas = Array.isArray(c.contas) && c.contas.length;
        if (!temContas && !Number.isFinite(Number(c.saldoInicial))) {
            problemas.push('Faltam as contas e também o saldo inicial antigo.');
        }
        if (temContas) {
            const invalidas = c.contas.filter(x => !x || typeof x !== 'object' || !x.id || !x.nome || !Number.isFinite(Number(x.saldoInicial)));
            if (invalidas.length) problemas.push(`${invalidas.length} conta(s) sem identificador, nome ou saldo inicial válidos.`);

            // Id repetido é pior que id ausente: dois "principal" fariam o
            // mesmo lançamento contar em duas contas ao mesmo tempo.
            const ids = c.contas.map(x => x && x.id).filter(Boolean);
            if (new Set(ids).size !== ids.length) problemas.push('Há contas com o mesmo identificador.');
        }

        if (!Array.isArray(c.categorias) || !c.categorias.length) problemas.push('A lista de categorias está ausente ou vazia.');
        // Aceita tanto a lista nova quanto o par antigo: backups gerados
        // antes da migração continuam válidos.
        const temLista = Array.isArray(c.cartoes) && c.cartoes.length;
        const temParAntigo = c.santander && c.bradesco;
        if (!temLista && !temParAntigo) problemas.push('Faltam os parâmetros dos cartões.');
        if (temLista) {
            const invalidos = c.cartoes.filter(x => !x || typeof x !== 'object' || !x.nome || !Number.isFinite(Number(x.fim)) || !Number.isFinite(Number(x.vencimento)));
            if (invalidos.length) problemas.push(`${invalidos.length} cartão(ões) sem nome, fechamento ou vencimento válidos.`);
        }
    }

    if (dados.metas !== undefined && !Array.isArray(dados.metas)) problemas.push('As metas não estão em formato de lista.');
    return problemas;
}

export function importarBackupDados(input) {
    const file = input.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        let dadosImportados;
        try {
            dadosImportados = JSON.parse(e.target.result);
        } catch {
            showToast("O arquivo não é um JSON válido.", "error");
            return;
        }

        const problemas = validarBackup(dadosImportados);
        if (problemas.length) {
            showToast(`Backup recusado: ${problemas[0]}`, "error");
            console.warn('Problemas encontrados no backup:', problemas);
            return;
        }

        const qtd = dadosImportados.lancamentos.length;
        const emitido = dadosImportados.exportadoEm ? formatarDataBr(String(dadosImportados.exportadoEm).substring(0, 10)) : 'data desconhecida';

        openConfirmModal(
            "Substituir todos os dados?",
            `Este backup tem ${qtd} lançamento(s) e foi gerado em ${emitido}. Ele substitui os ${lancamentos.length} lançamento(s) atuais. Guardo uma cópia do estado anterior para você poder desfazer.`,
            () => {
                // Cópia do estado anterior antes de tocar em qualquer coisa:
                // um clique errado apagava o histórico inteiro sem volta.
                safeSave('fin_backup_antes_da_importacao', { configuracoes, lancamentos, metas, salvoEm: new Date().toISOString() });

                definirConfiguracoes(dadosImportados.configuracoes);
                definirLancamentos(dadosImportados.lancamentos);
                definirMetas(Array.isArray(dadosImportados.metas) ? dadosImportados.metas : []);

                salvarLocalStorage();
                carregarConfiguracoesEmTela();
                atualizarCategoriasSelect();
                renderizarTabelas();
                atualizarControlesCaixa();
                reconstruirGraficos();
                renderizarMetas();
                atualizarLembreteBackup();
                atualizarBotaoDesfazerImportacao();

                showToast(`Backup restaurado: ${qtd} lançamento(s).`, "success");
            }
        );
    };
    reader.readAsText(file);
    input.value = "";
}

export function atualizarBotaoDesfazerImportacao() {
    const btn = document.getElementById('btn-desfazer-importacao');
    if (!btn) return;
    btn.classList.toggle('hidden', !safeLoad('fin_backup_antes_da_importacao', null));
}

export function desfazerImportacao() {
    const anterior = safeLoad('fin_backup_antes_da_importacao', null);
    if (!anterior) { showToast('Não há importação para desfazer.', 'error'); return; }
    openConfirmModal(
        'Desfazer importação',
        `Voltar ao estado de antes da importação, com ${(anterior.lancamentos || []).length} lançamento(s)?`,
        () => {
            definirConfiguracoes(anterior.configuracoes);
            definirLancamentos(anterior.lancamentos);
            definirMetas(Array.isArray(anterior.metas) ? anterior.metas : []);
            if (isLocalStorageAvailable) localStorage.removeItem('fin_backup_antes_da_importacao');
            salvarLocalStorage();
            carregarConfiguracoesEmTela();
            atualizarCategoriasSelect();
            renderizarTabelas();
            atualizarControlesCaixa();
            reconstruirGraficos();
            renderizarMetas();
            atualizarBotaoDesfazerImportacao();
            showToast('Estado anterior restaurado.', 'success');
        }
    );
}

export function abrirModalExportarPDF() {
    const modal = document.getElementById('export-pdf-modal');
    if (modal) {
        modal.classList.remove('hidden');
        // paraISOLocal, não toISOString: este último converte para UTC, e o
        // primeiro dia do mês em fuso a leste de Greenwich viraria o último dia
        // do mês anterior. O intervalo padrão do relatório sairia errado.
        const hoje = new Date();
        const primeiroDia = paraISOLocal(new Date(hoje.getFullYear(), hoje.getMonth(), 1));
        const ultimoDia = paraISOLocal(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0));

        const campoInicio = document.getElementById('exp-data-inicio');
        if (campoInicio) campoInicio.value = primeiroDia;
        const campoFim = document.getElementById('exp-data-fim');
        if (campoFim) campoFim.value = ultimoDia;
    }
}

export function fecharModalExportarPDF() {
    const modal = document.getElementById('export-pdf-modal');
    if (modal) modal.classList.add('hidden');
}

export function gerarPDFRelatorio() {
    const dataInicio = document.getElementById('exp-data-inicio')?.value || '';
    const dataFim = document.getElementById('exp-data-fim')?.value || '';
    const tipoFiltro = document.getElementById('exp-tipo')?.value || 'Todos';

    if (!dataInicio || !dataFim) {
        showToast("Preencha ambas as datas para exportar.", "error");
        return;
    }
    // Intervalo invertido devolvia "nenhum lançamento no período", que manda a
    // pessoa procurar um problema nos dados em vez de nas duas datas.
    if (dataInicio > dataFim) {
        showToast("A data inicial é posterior à final.", "error");
        return;
    }

    const noPeriodo = lancamentos.filter(item => {
        const dataItem = item.data;
        const matchesData = dataItem >= dataInicio && dataItem <= dataFim;
        const matchesTipo = tipoFiltro === 'Todos' || item.tipo === tipoFiltro;
        return matchesData && matchesTipo;
    });

    // Transferência entre contas próprias fica fora do relatório inteiro, não
    // só dos totais. Ela aparece como uma despesa E uma receita do mesmo valor:
    // deixá-la na lista inflaria os dois totais e o "resumo do período" não
    // bateria com o painel. Como não é gasto nem ganho, não pertence a um
    // relatório de receitas e despesas — e a contagem embaixo diz que existiram.
    const transferenciasOcultas = noPeriodo.filter(i => i.ehTransferencia).length;
    const itensFiltrados = noPeriodo.filter(i => !i.ehTransferencia);

    if (itensFiltrados.length === 0) {
        showToast(transferenciasOcultas
            ? "O período só tem transferências entre contas, que não entram no relatório."
            : "Nenhum lançamento encontrado para o período.", "error");
        return;
    }

    let totalReceitas = 0;
    let totalDespesas = 0;
    itensFiltrados.forEach(item => {
        if (item.tipo === 'Receita') totalReceitas += item.valor;
        else totalDespesas += item.valor;
    });
    const saldoPeriodo = totalReceitas - totalDespesas;

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
        showToast("Por favor, permita popups para gerar o relatório.", "error");
        return;
    }

    let rowsHtml = '';
    itensFiltrados.forEach(item => {
        rowsHtml += `
            <tr class="${item.tipo === 'Receita' ? 'row-receita' : 'row-despesa'}">
                <td class="col-data">${formatarDataBr(item.data)}</td>
                <td><span class="tipo-badge ${item.tipo === 'Receita' ? 'tipo-receita' : 'tipo-despesa'}">${item.tipo}</span></td>
                <td class="col-categoria">${escapeMetaTexto(item.categoria)}</td>
                <td class="col-descricao">${escapeMetaTexto(item.descricao)}</td>
                <td class="col-valor ${item.tipo === 'Receita' ? 'valor-receita' : 'valor-despesa'}">R$ ${item.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                <td class="col-forma">${escapeMetaTexto(item.forma)}</td>
                <td class="col-conta">${escapeMetaTexto((contaDoLancamento(item) || {}).nome || '—')}</td>
            </tr>
        `;
    });

    printWindow.document.write(`
        <html>
        <head>
            <title>Relatório Financeiro</title>
            <style>
                :root { color-scheme: light; }
                @page { size: A4; margin: 16mm 14mm 18mm; }
                * { box-sizing: border-box; }
                body { margin: 0; font-family: 'Arial', 'Helvetica Neue', sans-serif; color: #18343b; background: #fff; line-height: 1.45; font-size: 10.5px; }
                .report-header { display: flex; justify-content: space-between; align-items: flex-start; padding-bottom: 16px; border-bottom: 2px solid #18343b; margin-bottom: 18px; }
                .brand-lockup { display: flex; align-items: center; gap: 10px; }
                .brand-mark { width: 32px; height: 32px; border-radius: 8px; object-fit: contain; background: #18343b; padding: 3px; }
                .brand-name { font-size: 11px; font-weight: 800; letter-spacing: .16em; text-transform: uppercase; color: #18343b; }
                .brand-subtitle { margin-top: 3px; color: #7a8581; font-size: 9px; }
                .report-meta { text-align: right; color: #6b7774; font-size: 9px; line-height: 1.55; }
                .report-kicker { margin: 0 0 5px; color: #b56a45; font-size: 9px; font-weight: 800; letter-spacing: .18em; text-transform: uppercase; }
                h1 { margin: 0; font-family: Georgia, 'Times New Roman', serif; font-size: 25px; line-height: 1.1; color: #18343b; letter-spacing: -.02em; }
                h2 { margin: 6px 0 0; color: #65736f; font-size: 11px; font-weight: 400; }
                .resumo-container { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin: 0 0 20px; }
                .resumo-card { padding: 12px 14px; border: 1px solid #dfe7e2; border-top: 3px solid #b56a45; border-radius: 6px; background: #f7f8f4; min-height: 62px; }
                .resumo-card .label { color: #71807a; font-size: 8.5px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; }
                .resumo-card .val { margin-top: 4px; color: #18343b; font-size: 17px; font-weight: 800; letter-spacing: -.02em; }
                .resumo-card:nth-child(2) { border-top-color: #34765d; }
                .resumo-card:nth-child(3) { background: #18343b !important; border-color: #18343b !important; }
                .resumo-card:nth-child(3) .label { color: #b8c7c0 !important; }
                .section-label { margin: 0 0 8px; color: #b56a45; font-size: 9px; font-weight: 800; letter-spacing: .16em; text-transform: uppercase; }
                table { width: 100%; border-collapse: separate; border-spacing: 0; margin-top: 0; page-break-inside: auto; }
                thead { display: table-header-group; }
                tr { page-break-inside: avoid; page-break-after: auto; }
                th { background: #18343b; color: #fff; padding: 9px 8px; text-align: left; font-size: 8.5px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; }
                th:first-child { border-radius: 5px 0 0 0; }
                th:last-child { border-radius: 0 5px 0 0; }
                td { padding: 8px; border-bottom: 1px solid #e6ece8; vertical-align: middle; font-size: 9.5px; }
                tbody tr:nth-child(even) { background: #f7f8f4; }
                tbody tr:hover { background: #eef3ef; }
                .col-data { color: #65736f; font-variant-numeric: tabular-nums; white-space: nowrap; }
                .col-categoria { color: #314d4f; font-weight: 700; }
                .col-descricao { color: #263f43; }
                .col-valor { text-align: right; font-weight: 800; white-space: nowrap; font-variant-numeric: tabular-nums; }
                .valor-receita { color: #34765d; }
                .valor-despesa { color: #b56a45; }
                .col-forma { color: #65736f; max-width: 145px; }
                .col-conta { color: #65736f; max-width: 120px; }
                .tipo-badge { display: inline-block; padding: 3px 6px; border-radius: 999px; font-size: 8px; font-weight: 800; letter-spacing: .04em; text-transform: uppercase; }
                .tipo-receita { color: #286149; background: #e4f0e8; }
                .tipo-despesa { color: #8f4f35; background: #f6e6dc; }
                .report-footer { display: flex; justify-content: space-between; gap: 12px; margin-top: 18px; padding-top: 9px; border-top: 1px solid #dfe7e2; color: #7a8581; font-size: 8px; }
                .report-footer strong { color: #18343b; }
                @media print {
                    .report-footer { position: fixed; bottom: 0; left: 0; right: 0; }
                    .resumo-container { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-bottom: 16px; }
                    .resumo-card { min-width: 0; padding: 10px 11px; }
                    .resumo-card .val { font-size: 15px; }
                }
                @media screen and (max-width: 700px) { .report-header { display: block; } .report-meta { text-align: left; margin-top: 10px; } .resumo-container { grid-template-columns: 1fr; } }
            </style>
        </head>
        <body>
            <header class="report-header">
                <div>
                    <div class="brand-lockup"><img class="brand-mark" src="/monograma-ea.svg" alt="Monograma E.A." /><div><div class="brand-name">Gestão Financeira</div><div class="brand-subtitle">Extrato de movimentações</div></div></div>
                    <p class="report-kicker" style="margin-top: 20px;">Relatório financeiro</p>
                    <h1>Registros do período</h1>
                    <h2>${formatarDataBr(dataInicio)} a ${formatarDataBr(dataFim)}</h2>
                </div>
                <div class="report-meta"><strong>Documento emitido em</strong><br>${formatarDataBr(hojeISOLocal())}<br><span>Proprietário: ${escapeMetaTexto(configuracoes.proprietario || "—")}</span></div>
            </header>
            <div class="resumo-container">
                <div class="resumo-card">
                    <div class="label" style="color: #34765d;">Receitas lançadas</div>
                    <div class="val" style="color: #34765d;">R$ ${totalReceitas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
                </div>
                <div class="resumo-card">
                    <div class="label" style="color: #a13030;">Despesas lançadas</div>
                    <div class="val" style="color: #a13030;">R$ ${totalDespesas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
                </div>
                <div class="resumo-card" style="background-color: #12343b; border-color: #12343b;">
                    <div class="label" style="color: #b56a45;">Resultado lançado</div>
                    <div class="val" style="color: ${saldoPeriodo >= 0 ? '#7cc6a5' : '#e88b8b'};">R$ ${saldoPeriodo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
                </div>
            </div>
            <!-- O extrato lista compras pela DATA e pelo VALOR TOTAL, enquanto o
                 painel distribui por parcela e ciclo de fatura. Sem esta nota, uma
                 compra de R$ 3.600 em 12x aparecia como R$ 3.600 aqui e R$ 300 lá,
                 e os dois números pareciam contraditórios. -->
            <p style="margin: 0 0 16px; padding: 8px 10px; border-left: 3px solid #b56a45; background: #f7f3ec; font-size: 9.5px; line-height: 1.5; color: #4a5a5e;">
                <strong>Como ler:</strong> este extrato lista cada lançamento pela data em que foi feito e pelo valor total.
                Compras parceladas aparecem com o valor cheio na data da compra. O painel do sistema mostra o valor
                distribuído por parcela e por ciclo de fatura — por isso os dois totais podem não coincidir.
                Saldo em caixa em ${formatarDataBr(dataFim)}: <strong>R$ ${calcularSaldoEmCaixa(String(dataFim).substring(0, 7)).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>.
            </p>
            <p class="section-label">Movimentações registradas · ${itensFiltrados.length} lançamento(s)</p>
            <table>
                <thead>
                    <tr>
                        <th scope="col">Data</th>
                        <th scope="col">Tipo</th>
                        <th scope="col">Categoria</th>
                        <th scope="col">Descrição</th>
                        <th scope="col" style="text-align: right;">Valor</th>
                        <th scope="col">Forma Pag.</th>
                        <th scope="col">Conta</th>
                    </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>
            <footer class="report-footer"><span>Documento gerado pelo <strong>Gestão Financeira</strong></span><span>Valores em reais (R$) · Relatório para conferência${transferenciasOcultas ? ` · ${transferenciasOcultas} transferência(s) entre contas próprias não entram nos totais` : ''}</span></footer>
            <script>
                window.onload = function() { setTimeout(function() { window.print(); }, 500); }
            </script>
        </body>
        </html>
    `);
    printWindow.document.close();
    fecharModalExportarPDF();
}

