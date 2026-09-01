/**
 * Configuração do ESLint.
 *
 * O objetivo aqui é pegar ERRO, não impor estilo. Formatação fica com o
 * Prettier (`pnpm format`); regra que só discute aspas ou ponto e vírgula vira
 * ruído e ensina a ignorar o linter.
 *
 * Duas regras justificam sozinhas a existência deste arquivo:
 *
 * - `no-import-assign` — atribuir a um `import` é somente-leitura em módulo ES e
 *   lança em tempo de execução, mas só quando aquela linha roda. Três casos
 *   desses passaram por revisão manual e por 57 testes neste projeto; um deles
 *   derrubava o painel inteiro.
 * - `no-undef` — pega função usada sem o import correspondente, que é o erro
 *   mais provável ao mexer num sistema recém-dividido em módulos.
 */
import js from '@eslint/js';
import globals from 'globals';

export default [
  {
    ignores: [
      'node_modules/**',
      'dist/**',
      // Andaime React que veio do modelo e não executa lógica do sistema.
      'client/src/**',
      // Scripts do pacote original, guardados como referência.
      'ferramentas/legado/**'
    ]
  },

  // O sistema: módulos ES rodando no navegador.
  {
    files: ['client/public/js/**/*.js'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: {
        ...globals.browser,
        // Bibliotecas de CDN, carregadas como script clássico antes dos módulos.
        Chart: 'readonly',
        lucide: 'readonly'
      }
    },
    rules: {
      ...js.configs.recommended.rules,
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }]
    }
  },

  // Módulos puros: script clássico, para o navegador carregar por <script> e o
  // Node importar nos testes sem build.
  {
    files: ['client/public/regras-financeiras.js', 'client/public/importador-extrato.js'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'script',
      globals: { ...globals.browser, ...globals.node }
    },
    rules: js.configs.recommended.rules
  },

  // Service worker: escopo próprio, com `self` e `caches`.
  {
    files: ['client/public/sw.js'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'script',
      globals: { ...globals.serviceworker, ...globals.browser }
    },
    rules: js.configs.recommended.rules
  },

  // Testes e utilitários: Node.
  {
    files: ['testes/**/*.mjs', 'ferramentas/*.mjs'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: globals.node
    },
    rules: js.configs.recommended.rules
  },

  // Configuração do servidor e deste próprio arquivo.
  {
    files: ['*.js', '*.mjs', 'server/**/*.ts'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: globals.node
    },
    rules: js.configs.recommended.rules
  }
];
