# Direção visual — Gestão Financeira & Crédito

## Abordagens consideradas

### Abordagem 1 — Ledger Editorial
**Very Brief Intro:** Um painel financeiro com linguagem editorial, inspirado em relatórios anuais e cadernos contábeis de alta qualidade. A interface combina marfim, azul-petróleo e acentos de cobre para transmitir clareza e confiança.
**Probability:** 0.07

### Abordagem 2 — Oficina de Fluxo
**Very Brief Intro:** Uma experiência operacional, modular e calorosa, inspirada em bancadas de trabalho e cartões de controle. A organização visual privilegia ritmo, leitura rápida e ações evidentes.
**Probability:** 0.04

### Abordagem 3 — Midnight Neon Finance
**Very Brief Intro:** Um painel escuro, tecnológico e energético, com gráficos luminosos e acentos neon para enfatizar projeções e movimento de caixa. É expressivo, mas reservado para não prejudicar a legibilidade.
**Probability:** 0.02

## Abordagem escolhida — Ledger Editorial

### Design Movement
Modernismo editorial suíço aplicado a ferramentas financeiras pessoais, com hierarquia tipográfica rigorosa, composição assimétrica e pequenos gestos de materialidade impressa.

### Core Principles
1. **Clareza antes de ornamentação:** cada número e ação deve ter uma função visual inequívoca.
2. **Ritmo editorial:** títulos, etiquetas, divisores e notas usam uma cadência de relatório, não um mosaico genérico de cards.
3. **Confiança tátil:** superfícies marfim, azul-petróleo profundo e cobre criam a sensação de um livro-caixa bem cuidado.
4. **Densidade controlada:** o sistema pode conter muitos dados sem parecer comprimido, usando grupos, margens e contrastes consistentes.

### Color Philosophy
O fundo marfim reduz a sensação de aplicativo frio e aproxima a leitura de um documento financeiro impresso. O azul-petróleo é a cor de confiança e estrutura; o cobre é usado com parcimônia para marcar decisões e valores importantes; verde e vermelho permanecem funcionais para receitas e despesas, nunca decorativos.

### Layout Paradigm
Composição de painel assimétrica: uma navegação lateral ou faixa estrutural fixa organiza o contexto, enquanto o conteúdo principal alterna entre uma coluna de resumo e blocos largos de análise. No mobile, a hierarquia se transforma em fluxo vertical com âncoras claras.

### Signature Elements
- Etiquetas editoriais em caixa alta com tracking amplo para indicar período, estado e tipo de métrica.
- Linhas finas e marcadores circulares em cobre para conectar resumo, gráfico e detalhe.
- Blocos de destaque com papel texturizado sutil e sombra suave, evitando o excesso de bordas arredondadas.

### Interaction Philosophy
As interações devem confirmar o trabalho do usuário: botões respondem com pressão breve, filtros atualizam o contexto sem saltos bruscos e ações destrutivas exigem uma confirmação clara. O sistema deve parecer um instrumento de controle, não uma sequência de surpresas.

### Animation
Entradas de painéis usam fade e deslocamento vertical curto, com escalonamento de 40 ms entre grupos. Modais surgem de 95% para 100% de escala em até 220 ms. Gráficos desenham suas linhas de forma discreta; hover e foco usam apenas transform e opacity. Toda animação não essencial é desativada para `prefers-reduced-motion: reduce`.

### Typography System
- **Display:** `DM Serif Display`, usada apenas em títulos de seção e números de destaque para criar caráter editorial.
- **Interface:** `Plus Jakarta Sans`, usada em navegação, formulários, tabelas e microcopy.
- Hierarquia: títulos em 600–700, rótulos em 700 com tracking de 0.08em, valores em 700–800, corpo em 400–500.

### Brand Essence
**Posicionamento:** Um livro-caixa digital para quem quer enxergar o presente e antecipar o próximo movimento financeiro sem depender de planilhas frágeis.

**Personalidade:** preciso, sereno, criterioso.

### Brand Voice
Headlines são diretas e específicas; CTAs descrevem a consequência da ação; microcopy orienta sem alarmismo.

- “Veja o que o seu caixa está dizendo.”
- “Registrar agora, decidir melhor depois.”

### Wordmark & Logo
Um símbolo sem texto formado por duas linhas verticais de alturas diferentes conectadas por um arco curto, sugerindo uma letra “G” abstrata e o movimento entre entrada e saída. O wordmark usa uma serifada editorial com espaçamento compacto, nunca o nome em fonte padrão.

### Signature Brand Color
**Cobre de Registro — `#B56A45`**. Um cobre sóbrio, usado em marcadores, estados selecionados e detalhes de ação para tornar a marca reconhecível sem competir com os dados.

## Style Decisions
- A direção Ledger Editorial é obrigatória em todos os componentes da primeira versão.
- O painel deve manter a paleta clara e a navegação estrutural, substituindo o aspecto genérico de dashboard por hierarquia de relatório.
- A senha fixa e a resposta fixa presentes no arquivo original serão preservadas apenas como comportamento provisório de demonstração; não devem ser tratados como segurança real.

### Ajustes incorporados após revisão
- As telas de entrada e autenticação usam o símbolo abstrato Ledger e o wordmark compacto “ledger / caixa”; ícones financeiros genéricos não são mais a marca principal.
- A tela de acesso recebeu rulework fino, referência de arquivo, status de acesso e código de período para reforçar a linguagem de relatório.
- O mesmo sistema de etiquetas, cobre de registro e metadados aparece no cabeçalho e nos títulos do painel.
- O cobre `#B56A45` permanece reservado para marca, ações primárias, marcadores e estados de decisão.
