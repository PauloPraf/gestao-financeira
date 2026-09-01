/**
 * Dados, persistência e configuração.
 *
 * É a única fonte de verdade do sistema: lançamentos, metas, configurações,
 * cartões, formas de pagamento e o estado de seleção do painel (mês e ano
 * escolhidos). Nenhum outro módulo declara dado próprio.
 *
 * As variáveis mutáveis compartilhadas só podem ser trocadas pelos setters
 * daqui — módulo ES não deixa outro arquivo atribuir a um import.
 */
import { invalidarProjecao } from './calculo.js';
import { atualizarAvisoPersistencia } from './ui.js';
import '../regras-financeiras.js';

// --- MOTOR DE COMPATIBILIDADE E SEGURANÇA MÓVEL (FAIL-SAFE) ---
export let isLocalStorageAvailable = false;
try {
    const testKey = '__test_localstorage_safety__';
    localStorage.setItem(testKey, testKey);
    localStorage.removeItem(testKey);
    isLocalStorageAvailable = true;
} catch {
    console.warn("LocalStorage bloqueado no celular por restrições de sandbox. Ativando o Fail-Safe em memória temporária.");
}

// Estado da persistência, para a interface poder avisar em vez de fingir
// que salvou. Antes, quota estourada ou navegador restrito produziam a
// mesma experiência de sucesso: o toast verde aparecia igual e o erro ia
// só para o console, que ninguém abre.
export let falhaDePersistencia = null;

export function safeSave(key, value) {
    if (!isLocalStorageAvailable) {
        falhaDePersistencia = 'bloqueado';
        return false;
    }
    try {
        localStorage.setItem(key, JSON.stringify(value));
        if (falhaDePersistencia === 'quota') falhaDePersistencia = null;
        return true;
    } catch (e) {
        console.error("Erro ao salvar no LocalStorage", e);
        falhaDePersistencia = 'quota';
        return false;
    }
}

export function safeLoad(key, defaultValue) {
    if (isLocalStorageAvailable) {
        try {
            const localData = localStorage.getItem(key);
            return localData ? JSON.parse(localData) : defaultValue;
        } catch(e) {
            console.error("Erro ao ler do LocalStorage", e);
            return defaultValue;
        }
    }
    return defaultValue;
}

// Paleta dos cartões. Cada um recebe uma cor distinta ao ser criado, e ela
// vale para o gráfico de faturas, o alerta de vencimento e as etiquetas.
export const CORES_CARTAO = ['#a13030', '#1d4b54', '#a85f3d', '#34765d', '#5b4b8a', '#8f5d1f', '#2f6f7d', '#7a3f5d'];

export const CORES_CONTA = ['#1d4b54', '#34765d', '#8f5d1f', '#5b4b8a', '#a85f3d', '#2f6f7d'];

export const TIPOS_DE_CONTA = [
    { id: 'corrente', rotulo: 'Conta corrente' },
    { id: 'poupanca', rotulo: 'Poupança' },
    { id: 'carteira', rotulo: 'Dinheiro em espécie' },
    { id: 'investimento', rotulo: 'Investimento' }
];

export let configuracoes = safeLoad('fin_configuracoes_v2', {
    saldoInicial: 2000.00,
    dataInicial: "2026-06-01",
    proprietario: "Érin Almeida",
    categorias: ["Alimentação", "Transporte", "Moradia", "Saúde", "Educação", "Lazer", "Outros", "Salário", "Freelancer", "Investimento"],
    orcamentos: {},
    cartoes: [
        { nome: "Santander", fim: 6, vencimento: 12, cor: CORES_CARTAO[0] },
        { nome: "Bradesco", fim: 9, vencimento: 15, cor: CORES_CARTAO[1] }
    ]
});

/**
 * Migra a configuração antiga para a lista de cartões.
 *
 * Até aqui os cartões eram dois objetos irmãos fixos, `configuracoes.santander`
 * e `configuracoes.bradesco`, citados em 72 linhas do arquivo. Abrir um
 * Nubank não era preencher um campo: era caçar e replicar dezenas de trechos.
 *
 * A migração roda uma vez, no boot, sobre os dados já salvos no navegador.
 * Os lançamentos não mudam: a forma de pagamento continua sendo a string
 * "Cartão de Crédito - <nome>".
 */
(function migrarCartoesParaLista() {
    if (Array.isArray(configuracoes.cartoes) && configuracoes.cartoes.length) return;

    const migrados = [];
    [['Santander', configuracoes.santander], ['Bradesco', configuracoes.bradesco]].forEach(([nome, antigo], i) => {
        if (!antigo) return;
        migrados.push({
            nome,
            fim: Number(antigo.fim) || 1,
            vencimento: Number(antigo.vencimento) || 1,
            cor: CORES_CARTAO[i % CORES_CARTAO.length]
        });
    });

    configuracoes.cartoes = migrados.length ? migrados : [
        { nome: 'Santander', fim: 6, vencimento: 12, cor: CORES_CARTAO[0] }
    ];
    delete configuracoes.santander;
    delete configuracoes.bradesco;

    // Grava já: sem isto a migração roda de novo a cada abertura e as
    // chaves antigas ficam para trás no navegador.
    safeSave('fin_configuracoes_v2', configuracoes);
})();

/**
 * Migra o saldo único para uma lista de contas.
 *
 * Antes existia um número solto, `configuracoes.saldoInicial`, e o sistema
 * assumia que todo o dinheiro morava no mesmo lugar. Quem tem conta corrente,
 * poupança e dinheiro na carteira via os três somados num total só — e não
 * tinha como saber se a conta do aluguel ia virar antes do dia 5.
 *
 * A migração é conservadora de propósito: cria UMA conta com exatamente o saldo
 * que já estava lá. Nada muda de valor, ninguém perde dado, e quem não quiser
 * usar várias contas nem percebe a diferença. `saldoInicial` continua no objeto
 * como espelho da primeira conta, porque backups antigos o esperam.
 */
(function migrarSaldoParaContas() {
    if (Array.isArray(configuracoes.contas) && configuracoes.contas.length) return;

    configuracoes.contas = [{
        id: 'principal',
        nome: 'Conta principal',
        tipo: 'corrente',
        saldoInicial: Number(configuracoes.saldoInicial) || 0,
        cor: CORES_CONTA[0]
    }];

    safeSave('fin_configuracoes_v2', configuracoes);
})();

export function listaContas() {
    return Array.isArray(configuracoes.contas) ? configuracoes.contas : [];
}

export function contaPadrao() {
    return listaContas()[0] || null;
}

/**
 * A conta de um lançamento, sempre resolvida para uma que existe.
 *
 * Lançamento sem conta é o caso normal de todo dado anterior a esta versão, e
 * de tudo que vem de backup antigo. Lançamento apontando para uma conta que foi
 * excluída também acontece. Nos dois casos o dinheiro é real e precisa entrar em
 * algum saldo: cair na primeira conta é melhor que sumir da soma.
 */
export function contaDoLancamento(item) {
    const contas = listaContas();
    const achada = contas.find(c => c.id === (item && item.conta));
    return achada || contas[0] || null;
}

export function nomeDaConta(idConta) {
    const c = listaContas().find(x => x.id === idConta);
    return c ? c.nome : '';
}

export let lancamentos = safeLoad('fin_lancamentos_v2', [
    { id: 1, data: "2026-06-01", tipo: "Receita", categoria: "Salário", descricao: "Recebimento Salário Mensal", valor: 4500.00, forma: "Transferência", obs: "Pagamento integral", prazoTipo: "A Vista", parcelas: 1 },
    { id: 2, data: "2026-06-03", tipo: "Despesa", categoria: "Moradia", descricao: "Aluguel Apartamento", valor: 1200.00, forma: "PIX", obs: "Mês corrente", prazoTipo: "A Vista", parcelas: 1 },
    { id: 3, data: "2026-06-05", tipo: "Despesa", categoria: "Alimentação", descricao: "Supermercado Mensal", valor: 650.00, forma: "Cartão de Crédito - Santander", obs: "Estoque", prazoTipo: "A Vista", parcelas: 1 },
    { id: 4, data: "2026-06-10", tipo: "Receita", categoria: "Outros", descricao: "[Entrada PIX Crédito] Antecipação Capital de Giro", valor: 1000.00, forma: "PIX no Crédito", obs: "Recebimento bruto: R$ 1000.00", prazoTipo: "A Vista", parcelas: 1 },
    { id: 5, data: "2026-06-10", tipo: "Despesa", categoria: "Outros", descricao: "[Fatura PIX Crédito] Antecipação Capital de Giro", valor: 1120.00, forma: "Cartão de Crédito - Santander", obs: "Operação pelo App", prazoTipo: "A Prazo", parcelas: 4, isPixCreditoDespesa: true, cred_cartao: "Santander", cred_instituicao: "Banco Santander", cred_valor_recebido: 1000.00, cred_valor_pagar: 1120.00, cred_parcelas: 4, cred_status: "Em Aberto" },
    { id: 6, data: "2026-06-15", tipo: "Despesa", categoria: "Educação", descricao: "Compra de Livros Acadêmicos", valor: 600.00, forma: "Financiamento", obs: "Comprado parcelado", prazoTipo: "A Prazo", parcelas: 3 }
]);

/**
 * Carimba a conta padrão em quem não tem.
 *
 * Todo lançamento anterior a esta versão — e tudo que vier de backup antigo —
 * chega sem o campo `conta`. Sem carimbo eles apareceriam como "conta que não
 * existe mais" na tela de configuração, o que seria um susto por nada: a
 * verdade é que eles são de antes de existirem contas.
 *
 * O carimbo é gravado, não só assumido em memória, para o backup exportado
 * daqui em diante já sair completo.
 */
(function adotarLancamentosSemConta() {
    const padrao = configuracoes.contas && configuracoes.contas[0];
    if (!padrao) return;

    let mudou = false;
    lancamentos.forEach(item => {
        if (!item.conta) { item.conta = padrao.id; mudou = true; }
    });

    if (mudou) safeSave('fin_lancamentos_v2', lancamentos);
})();

export let metas = safeLoad('fin_metas_v1', []);

// Date.now() colide: duas operações no mesmo milissegundo geram o mesmo
// id, e no PIX no crédito o par (timestamp, timestamp+1) sobrepõe o par
// seguinte. Como o id é usado para excluir, a colisão apagava dois itens.
// randomUUID exige contexto seguro (https ou localhost); daí o fallback.
export function novoId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

// Dados antigos têm id numérico e os novos são string; comparar sempre
// como texto mantém os dois funcionando.
export function mesmoId(a, b) { return String(a) === String(b); }

export function salvarLocalStorage() {
    invalidarProjecao();
    const ok = [
        safeSave('fin_configuracoes_v2', configuracoes),
        safeSave('fin_lancamentos_v2', lancamentos),
        safeSave('fin_metas_v1', metas)
    ].every(Boolean);
    atualizarAvisoPersistencia();
    return ok;
}

// Se o arquivo de regras não carregar, o app não deve fingir que as
// contas estão certas — melhor falhar visivelmente do que somar errado.
// Os dois módulos puros são scripts clássicos, para o Node poder carregá-los nos
// testes sem build. Importar aqui é pelo efeito colateral: eles se publicam em
// globalThis, e a partir daí o resto do sistema usa por este nome.

export const Regras = globalThis.RegrasFinanceiras;
if (!Regras) {
    document.addEventListener('DOMContentLoaded', () => {
        document.body.innerHTML = '<div style="font-family:system-ui;max-width:32rem;margin:20vh auto;padding:2rem;text-align:center;line-height:1.6"><h1>Não foi possível carregar as regras financeiras</h1><p>O arquivo <code>regras-financeiras.js</code> não foi encontrado. Recarregue a página; se persistir, verifique se ele está na mesma pasta do sistema.</p></div>';
    });
    throw new Error('regras-financeiras.js não carregou');
}

/**
 * Fonte única das formas de pagamento.
 *
 * Antes esta lista estava escrita à mão em três lugares independentes:
 * o select do formulário, o select do filtro e o array
 * formasSaidaCaixaReal do cálculo de saldo. Acrescentar "Vale Refeição"
 * só no primeiro fazia a despesa existir, sumir do filtro e — pior —
 * nunca sair do caixa. Falha silenciosa, sem erro nenhum.
 *
 * `saiDoCaixaNoAto` é a propriedade que o cálculo consulta:
 *  - true  -> o dinheiro sai na hora
 *  - false -> entra em fatura de cartão, sai no vencimento
 *  - 'parcela' -> financiamento: sai na própria parcela
 */
// Formas que não dependem de cartão. As de cartão são geradas a partir
// de configuracoes.cartoes, que é uma lista editável pelo usuário.
const FORMAS_FIXAS = [
    { valor: 'PIX', rotulo: 'PIX', saiDoCaixaNoAto: true },
    { valor: 'Cartão de Débito', rotulo: 'Cartão de Débito', saiDoCaixaNoAto: true },
    { valor: 'Financiamento', rotulo: 'Financiamento', saiDoCaixaNoAto: 'parcela' },
    { valor: 'Dinheiro', rotulo: 'Dinheiro', saiDoCaixaNoAto: true },
    { valor: 'Transferência', rotulo: 'Transferência', saiDoCaixaNoAto: true },
    { valor: 'Boleto', rotulo: 'Boleto', saiDoCaixaNoAto: true },
    { valor: 'PIX no Crédito', rotulo: 'PIX no Crédito / Antecipação', saiDoCaixaNoAto: true }
];

// A forma de pagamento grava o nome do cartão dentro da string, e os
// lançamentos já salvos usam esse formato. Manter o padrão preserva os
// dados existentes sem precisar de migração dos lançamentos.
const PREFIXO_CARTAO = 'Cartão de Crédito - ';

export const formaDoCartao = (nome) => PREFIXO_CARTAO + nome;

export const cartaoDaForma = (forma) => {
    const texto = String(forma || '');
    return texto.startsWith(PREFIXO_CARTAO) ? texto.slice(PREFIXO_CARTAO.length) : null;
};

export function listaCartoes() {
    return Array.isArray(configuracoes.cartoes) ? configuracoes.cartoes : [];
}

export function formasDePagamento() {
    const doCartao = listaCartoes().map(c => ({
        valor: formaDoCartao(c.nome),
        rotulo: `Cartão de Crédito — ${c.nome}`,
        saiDoCaixaNoAto: false,
        cartao: c.nome
    }));
    // Cartões logo depois do PIX, que é a forma mais usada.
    return [FORMAS_FIXAS[0], ...doCartao, ...FORMAS_FIXAS.slice(1)];
}

export const formasQueSaemDoCaixaNoAto = () => formasDePagamento().filter(f => f.saiDoCaixaNoAto === true).map(f => f.valor);

export function configDoCartao(cardType) {
    const cartoes = listaCartoes();
    return cartoes.find(c => c.nome === cardType)
        // Lançamento de um cartão que foi removido continua precisando de
        // um ciclo para ser calculado: cai no primeiro cartão, e a tela de
        // configurações avisa que existem lançamentos órfãos.
        || cartoes[0]
        || { nome: cardType || '—', fim: 1, vencimento: 1, cor: '#6f7c7e' };
}

// --- PARÂMETROS E CONTROLES ---
// Mês corrente no fuso local. Antes eram três literais cravados em
// "2026-06", então o painel sempre abria em junho de 2026.
const _hojeLocal = new Date();

const _mesAtual = `${_hojeLocal.getFullYear()}-${String(_hojeLocal.getMonth() + 1).padStart(2, '0')}`;

export let anoSelecionadoDashboard = String(_hojeLocal.getFullYear());

export let mesSelecionadoGeral = _mesAtual;

export let mesSelecionadoCartao = _mesAtual;

export let cartaoSelecionadoFiltro = ""; // definido no boot, a partir do primeiro cartão

export let mesFiltroDespesas = "Todos";

export let mesFiltroFormas = "Todos";

export let listaProjecaoMesesGlobal = [];

// Qual número o comparativo ano a ano mostra: 'despesas', 'receitas' ou 'saldo'.
export let metricaComparativo = "despesas";

// ---------------------------------------------------------------------------
// Setters do estado mutável.
//
// Um módulo ES exporta binding de leitura: outro arquivo consegue LER o valor
// atualizado, mas não consegue atribuir. Estas funções são o único caminho de
// escrita, o que também deixa rastreável quem muda o quê.
// ---------------------------------------------------------------------------
export function definirLancamentos(valor) { lancamentos = valor; }
export function definirMetas(valor) { metas = valor; }
export function definirConfiguracoes(valor) { configuracoes = valor; }
export function definirAnoSelecionadoDashboard(valor) { anoSelecionadoDashboard = valor; }
export function definirMesSelecionadoGeral(valor) { mesSelecionadoGeral = valor; }
export function definirMesSelecionadoCartao(valor) { mesSelecionadoCartao = valor; }
export function definirCartaoSelecionadoFiltro(valor) { cartaoSelecionadoFiltro = valor; }
export function definirMesFiltroDespesas(valor) { mesFiltroDespesas = valor; }
export function definirMesFiltroFormas(valor) { mesFiltroFormas = valor; }
export function definirListaProjecaoMesesGlobal(valor) { listaProjecaoMesesGlobal = valor; }
export function definirMetricaComparativo(valor) { metricaComparativo = valor; }
