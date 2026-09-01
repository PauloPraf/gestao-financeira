import { readFileSync, readdirSync } from 'node:fs';

/**
 * Procura atribuição a binding importado.
 *
 * Em módulo ES o import é somente-leitura: `mesSelecionadoGeral = x` lança
 * TypeError em tempo de execução, e só quando aquela linha roda — por isso
 * passa despercebido em teste que não cobre o caminho.
 */
const D = 'client/public/js';
let problemas = 0;

for (const arquivo of readdirSync(D).filter((f) => f.endsWith('.js'))) {
  const texto = readFileSync(`${D}/${arquivo}`, 'utf8');

  const importados = new Set();
  for (const m of texto.matchAll(/import \{([^}]*)\} from/g)) {
    m[1].split(',').forEach((n) => {
      const nome = n.trim().split(/\s+as\s+/).pop().trim();
      if (nome) importados.add(nome);
    });
  }
  if (!importados.size) continue;

  const linhas = texto.split('\n');
  linhas.forEach((linha, i) => {
    // Ignora comentários e o próprio bloco de import.
    if (/^\s*(\/\/|\*|\/\*|import )/.test(linha)) return;

    for (const nome of importados) {
      // nome seguido de = (mas não ==, ===, =>) e não precedido de ponto ou letra
      const re = new RegExp(`(^|[^.\\w$])${nome}\\s*(=[^=>]|\\+=|-=|\\*=|/=)`);
      if (re.test(linha)) {
        console.log(`${arquivo}:${i + 1}`);
        console.log(`   ${linha.trim().slice(0, 120)}`);
        problemas++;
      }
    }
  });
}

console.log(problemas ? `\natribuições a import encontradas: ${problemas}` : '\nnenhuma atribuição a import');
