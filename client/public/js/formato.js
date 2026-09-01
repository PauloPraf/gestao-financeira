/**
 * Formatação e escape de texto. Sem estado e sem DOM.
 */
import { cartaoDaForma } from './estado.js';

// Diferiam só no traço devolvido para valor vazio: um "-", outro "—". Uma
// função com o traço como parâmetro, em vez de duas cópias que podem divergir.
export function formatarDataBr(strData, vazio = '-') {
    if (!strData) return vazio;
    const pts = String(strData).split('-');
    return pts.length === 3 ? `${pts[2]}/${pts[1]}/${pts[0]}` : strData;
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

/**
 * Uma Date em "AAAA-MM-DD" no fuso LOCAL.
 *
 * O atalho tentador é `d.toISOString().substring(0, 10)`, e ele está errado:
 * toISOString converte para UTC antes de formatar. O primeiro dia do mês,
 * `new Date(ano, mes, 1)`, é meia-noite local — que em qualquer fuso a leste de
 * Greenwich já é o último dia do mês ANTERIOR em UTC. O relatório sairia com um
 * mês a mais no começo do intervalo.
 *
 * No Brasil (UTC-3) o erro acontece na outra ponta: entre 21h e meia-noite,
 * `new Date()` em UTC já é o dia seguinte, e a data padrão do formulário saía
 * com a data de amanhã.
 */
export function paraISOLocal(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function hojeISOLocal() {
    return paraISOLocal(new Date());
}

export function escapeMetaTexto(valor) {
    return String(valor ?? '').replace(/[&<>"']/g, caractere => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[caractere]));
}

export function formatarMoeda(valor) {
    return Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export const formatarDataAporteMeta = (data) => formatarDataBr(data, '—');

// Explica em português o que os dois números fazem, para o usuário não
// precisar deduzir o comportamento do ciclo a partir de dois campos soltos.
export const MESES_POR_EXTENSO = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
