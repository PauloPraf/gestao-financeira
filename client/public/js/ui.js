/**
 * Peças de interface compartilhadas: avisos, modal de confirmação e as
 * faixas de alerta do topo. Não conhece nenhuma tela específica.
 */
import { configuracoes, falhaDePersistencia, lancamentos, safeLoad } from './estado.js';

// --- SISTEMA DE TOAST E CONTROLES DE SEGURANÇA ---
export function showToast(mensagem, tipo = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    
    let bg = 'bg-surface';
    let border = 'border-line';
    let text = 'text-ink';

    if (tipo === 'success') {
        bg = 'bg-positive-soft';
        border = 'border-positive/25';
        text = 'text-positive';
    } else if (tipo === 'error') {
        bg = 'bg-negative-soft';
        border = 'border-negative/30';
        text = 'text-negative';
    }

    toast.className = `flex items-center gap-3 p-4 rounded-card border ${bg} ${text} ${border} shadow-lg pointer-events-auto transition duration-300 transform translate-y-2 opacity-0 w-full max-w-sm mx-auto md:mx-0`;
    // textContent, não innerHTML: as mensagens carregam nome de conta, de
    // cartão e de categoria, todos digitados pelo usuário. Uma conta chamada
    // `<img src=x onerror=...>` executava o script ao ser salva.
    const caixa = document.createElement('div');
    caixa.className = 'flex items-center gap-3';
    const texto = document.createElement('span');
    texto.className = 'font-medium text-xs';
    texto.textContent = mensagem;
    caixa.appendChild(texto);
    toast.appendChild(caixa);
    
    container.appendChild(toast);
    setTimeout(() => { toast.classList.remove('translate-y-2', 'opacity-0'); }, 10);
    setTimeout(() => {
        toast.classList.add('translate-y-2', 'opacity-0');
        setTimeout(() => { toast.remove(); }, 300);
    }, 4000);
}

// Guarda quem tinha o foco antes do modal abrir, para devolver ao fechar.
let focoAnteriorModal = null;

let confirmCallback = null;

export function openConfirmModal(title, msg, onConfirm) {
    const titleEl = document.getElementById('confirm-title');
    const msgEl = document.getElementById('confirm-message');
    const modalEl = document.getElementById('custom-confirm-modal');

    if (titleEl) titleEl.innerText = title;
    if (msgEl) msgEl.innerText = msg;
    confirmCallback = onConfirm;
    if (modalEl) {
        focoAnteriorModal = document.activeElement;
        modalEl.classList.remove('hidden');
        // Sem isso, o Tab passeia pela página atrás do overlay.
        document.getElementById('confirm-ok')?.focus();
    }
}

export function closeConfirmModal(accepted) {
    const modalEl = document.getElementById('custom-confirm-modal');
    if (modalEl) modalEl.classList.add('hidden');
    if (focoAnteriorModal && typeof focoAnteriorModal.focus === 'function') focoAnteriorModal.focus();
    focoAnteriorModal = null;
    if (accepted && confirmCallback) confirmCallback();
    confirmCallback = null;
}

// Faixa fixa no topo quando os dados NÃO estão sendo gravados. É o único
// caso em que o app precisa interromper o usuário: tudo que ele digitar
// se perde ao recarregar, e antes disso não havia nenhum sinal na tela.
export function atualizarAvisoPersistencia() {
    const el = document.getElementById('aviso-persistencia');
    if (!el) return;
    if (!falhaDePersistencia) { el.classList.add('hidden'); return; }
    const texto = falhaDePersistencia === 'bloqueado'
        ? 'Este navegador está bloqueando o armazenamento local (aba anônima ou restrição do sistema). Você pode usar o sistema normalmente, mas os dados somem ao recarregar a página. Exporte um backup antes de sair.'
        : 'O armazenamento do navegador está cheio e os últimos lançamentos podem não ter sido gravados. Exporte um backup agora e apague registros antigos.';
    el.querySelector('[data-texto]').textContent = texto;
    el.classList.remove('hidden');
}

// Lembrete de backup: sem servidor, o backup manual é a única cópia que
// existe. Aparece depois de 14 dias sem exportar.
const DIAS_ENTRE_LEMBRETES_DE_BACKUP = 14;

export function atualizarLembreteBackup() {
    const el = document.getElementById('aviso-backup');
    if (!el) return;
    if (!lancamentos.length) { el.classList.add('hidden'); return; }
    const ultimo = safeLoad('fin_ultimo_backup', null);
    const dias = ultimo ? Math.floor((Date.now() - new Date(ultimo).getTime()) / 86400000) : null;
    if (dias !== null && dias < DIAS_ENTRE_LEMBRETES_DE_BACKUP) { el.classList.add('hidden'); return; }
    el.querySelector('[data-texto]').textContent = dias === null
        ? 'Você ainda não exportou nenhum backup. Os dados existem só neste navegador — limpar o cache apaga tudo.'
        : `Seu último backup foi há ${dias} dias. Os dados existem só neste navegador.`;
    el.classList.remove('hidden');
}

// O rodapé tinha o nome cravado no HTML, então configuracoes.proprietario
// existia mas não aparecia em lugar nenhum.
export function aplicarProprietarioNoRodape() {
    const el = document.getElementById('proprietario-rodape');
    if (el) el.textContent = configuracoes.proprietario || '—';
}

// ---------------------------------------------------------------------------
// Setters do estado mutável.
//
// Um módulo ES exporta binding de leitura: outro arquivo consegue LER o valor
// atualizado, mas não consegue atribuir. Estas funções são o único caminho de
// escrita, o que também deixa rastreável quem muda o quê.
// ---------------------------------------------------------------------------
