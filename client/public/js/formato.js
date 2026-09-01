/**
 * Formatação e escape de texto. Sem estado e sem DOM.
 */
import { cartaoDaForma } from './estado.js';

export function formatarDataBr(strData) {
    if(!strData) return "-";
    const pts = strData.split('-');
    if(pts.length === 3) return `${pts[2]}/${pts[1]}/${pts[0]}`;
    return strData;
}

export function abreviarTexto(texto) {
    if (!texto) return "";
    const nomeCartao = cartaoDaForma(texto);
    if (nomeCartao) return "C. " + (nomeCartao.length > 10 ? nomeCartao.slice(0, 9) + "." : nomeCartao);
    if (texto.includes("Cartão de Crédito")) return "C. Crédito";
    if (texto.includes("Cartão de Débito")) return "C. Débito";
    if (texto.includes("PIX no Crédito")) return "PIX Créd.";
    if (texto === "Alimentação") return "Alim.";
    if (texto === "Transporte") return "Transp.";
    if (texto === "Moradia") return "Morad.";
    if (texto === "Financiamento") return "Financ.";
    if (texto.length > 12) return texto.substring(0, 10) + "..";
    return texto;
}

// Data de hoje em "AAAA-MM-DD" no fuso LOCAL.
// Era new Date().toISOString().substring(0,10), que devolve a data em UTC:
// no Brasil, entre 21h e meia-noite, a data padrão do lançamento e a data
// do aporte saíam com o dia de amanhã.
export function hojeISOLocal() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function escapeMetaTexto(valor) {
    return String(valor ?? '').replace(/[&<>\"']/g, caractere => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', "'": '&#039;' }[caractere]));
}

export function formatarMoedaMeta(valor) {
    return Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function formatarDataAporteMeta(data) {
    if (!data) return '—';
    const partes = String(data).split('-');
    return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : data;
}

// Explica em português o que os dois números fazem, para o usuário não
// precisar deduzir o comportamento do ciclo a partir de dois campos soltos.
export const MESES_POR_EXTENSO = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
