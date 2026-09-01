/**
 * Tela de acesso.
 *
 * A senha é validada aqui, no navegador — é uma tranca de armário, não um cofre.
 * Quem tem acesso à máquina lê os dados sem passar por esta tela.
 */
import { fecharModalExportarPDF } from './arquivos.js';
import { fecharRevisaoImportacao } from './importacao.js';
import { reconstruirGraficos } from './painel.js';
import { fecharEdicaoLancamento } from './tela-lancamentos.js';
import { fecharEdicaoMeta, fecharExtratoAportesMeta } from './tela-metas.js';
import { closeConfirmModal, showToast } from './ui.js';

// --- SISTEMA DE ACESSO SEGURO COM SENHA FIXA E RECUPERAÇÃO ---
export const SENHA_CORRETA = "131208";

export function configurarTelaLogin() {
    if (sessionStorage.getItem('fin_logged_in') === 'true') {
        revelarAplicacao();
    } else {
        const loginScreen = document.getElementById('login-screen');
        const appWrapper = document.getElementById('app-wrapper');
        if (loginScreen) loginScreen.classList.remove('hidden');
        if (appWrapper) appWrapper.classList.add('hidden');
    }
    if (typeof lucide !== 'undefined') lucide.createIcons();
    
    setTimeout(() => {
        const pwdInput = document.getElementById('login-password');
        if (pwdInput) pwdInput.focus();
    }, 300);
}

export function toggleLoginPasswordVisibility() {
    const pwdInput = document.getElementById('login-password');
    const eyeIcon = document.getElementById('login-eye-icon');

    if (pwdInput && pwdInput.type === "password") {
        pwdInput.type = "text";
        if (eyeIcon) eyeIcon.setAttribute("data-lucide", "eye-off");
    } else if (pwdInput) {
        pwdInput.type = "password";
        if (eyeIcon) eyeIcon.setAttribute("data-lucide", "eye");
    }
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

export function tentarLogin() {
    const pwdInput = document.getElementById('login-password');
    const pwdValue = pwdInput ? pwdInput.value : '';

    if (pwdValue === SENHA_CORRETA) {
        showToast("Acesso autorizado! Bem-vindo.", "success");
        sessionStorage.setItem('fin_logged_in', 'true');
        revelarAplicacao();
    } else {
        showToast("Senha incorreta. Tente novamente.", "error");
        if (pwdInput) {
            pwdInput.value = '';
            pwdInput.focus();
        }
    }
}

export function toggleRecoveryForm(show) {
    const loginForm = document.getElementById('login-form-container');
    const recoveryForm = document.getElementById('recovery-form-container');
    const successForm = document.getElementById('recovery-success-container');
    const answerInput = document.getElementById('recovery-answer');

    if (show) {
        loginForm.classList.add('hidden');
        recoveryForm.classList.remove('hidden');
        successForm.classList.add('hidden');
        if (answerInput) {
            answerInput.value = '';
            answerInput.focus();
        }
    } else {
        loginForm.classList.remove('hidden');
        recoveryForm.classList.add('hidden');
        successForm.classList.add('hidden');
    }
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

export function verificarRecuperacao() {
    const answerInput = document.getElementById('recovery-answer');
    const answer = answerInput ? answerInput.value.trim() : '';

    if (answer === '2017') {
        document.getElementById('recovery-form-container').classList.add('hidden');
        document.getElementById('recovery-success-container').classList.remove('hidden');
        showToast("Identidade confirmada com sucesso!", "success");
    } else {
        showToast("Resposta incorreta! Tente novamente.", "error");
        if (answerInput) {
            answerInput.value = '';
            answerInput.focus();
        }
    }
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

export function voltarAoLoginComSenha() {
    const pwdInput = document.getElementById('login-password');
    if (pwdInput) {
        pwdInput.value = '131208';
    }
    toggleRecoveryForm(false);
    if (pwdInput) pwdInput.focus();
}

export function sairDoSistema() {
    sessionStorage.removeItem('fin_logged_in');
    window.location.reload();
}

export function revelarAplicacao() {
    const loginScreen = document.getElementById('login-screen');
    const appWrapper = document.getElementById('app-wrapper');
    
    if (loginScreen) loginScreen.classList.add('hidden');
    if (appWrapper) appWrapper.classList.remove('hidden');
    
    setTimeout(() => {
        reconstruirGraficos();
    }, 150);
}

// Permitir dar Enter na tela de login

// Esc fecha o modal aberto. Nenhum dos três fechava pelo teclado.

// --- SISTEMA E CONFIGURAÇÃO ---
