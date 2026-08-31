# Diagnóstico da captura da demonstração

A captura via tela virtual exibiu uma janela branca, mas a captura headless do arquivo direto `/sistema-original.html` renderizou corretamente a tela de login. A primeira execução do roteiro produziu 12 frames; o frame `000-01-login.png` tem apenas 4.471 bytes e provavelmente foi capturado antes do carregamento completo. Os demais frames têm conteúdo consistente.

A análise do vídeo confirmou configurações de saldo/cartões, lançamentos, dashboard e interação com fatura, mas considerou ausentes o login e a confirmação explícita do parcelamento porque esses frames foram rápidos ou brancos. A próxima versão deve aguardar o elemento `login-screen`, manter a tela de login por mais tempo, incluir um frame com a despesa parcelada preenchida antes de salvar e outro depois da confirmação, e manter as mudanças do dashboard visíveis por mais tempo.
