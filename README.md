# Teams Sidebar para Omarchy

Plugin comunitário experimental para abrir várias contas do Microsoft Teams em uma janela. O botão na barra usa Quickshell. A janela usa Electron 43 e mantém uma sessão persistente por conta. Sem vínculo com a Microsoft.

## Instalação

Requer Omarchy com suporte a plugins e o executável `electron43`. Na raiz do código baixado, execute uma vez

```bash
omarchy plugin validate "$PWD"
dest="$HOME/.config/omarchy/plugins/rafaelduarteamaral.teams"
mkdir "$dest" && cp -r manifest.json BarWidget.qml i18n *.js sidebar.html "$dest/"
omarchy-shell shell rescanPlugins
omarchy plugin enable rafaelduarteamaral.teams --section right
```

Clique em **Teams** na barra. Na primeira abertura são criadas duas contas de exemplo. Feche a janela e edite `~/.config/omarchy-teams/accounts.json` para trocar os nomes ou adicionar outras contas.

```json
[
  {"id":"account-1","name":"Trabalho"},
  {"id":"account-2","name":"Projetos"}
]
```

Use de 1 a 12 contas. Cada id deve ser único, com até 40 letras minúsculas ASCII, números ou hífens. O nome pode ter até 60 caracteres. Para renomear uma conta, mantenha o id. Reutilizar um id recupera a sessão anterior. Remover uma linha mantém os dados locais. Saia da conta pelo Teams antes de removê-la.

## Uso e privacidade

Entre em cada conta pela lateral. As páginas continuam abertas até fechar a janela e consomem memória mesmo em segundo plano. Reabrir Teams volta à página inicial da conta selecionada. Links externos HTTPS abrem no navegador padrão.

O contador usa primeiro o número no título da página, que pode incluir chats. Na ausência dele, procura o indicador de Atividade a cada cinco segundos. Um ponto indica atividade sem número e um traço indica leitura indisponível. A contagem depende da interface web e do idioma. Não há integração com o Microsoft Graph.

As sessões ficam em `~/.config/omarchy-teams/`. Mantenha essa pasta privada. O aplicativo carrega o Teams diretamente e não envia contadores a terceiros. Não importa sessões de outros navegadores. A versão inicial não habilita câmera, microfone ou compartilhamento de tela. Login federado e políticas corporativas podem impedir o acesso.

## Verificação

```bash
node --test *.test.js
electron43 "$PWD/main.js" --smoke
omarchy agent look plugin "$PWD"
```

O teste Electron usa páginas locais, um perfil temporário e uma sessão gráfica. Para verificar com contas reais, abra duas sessões, deixe uma em segundo plano e confira a contagem ao receber e ler uma mensagem nela.

## Desativação

Feche a janela e execute `omarchy plugin disable rafaelduarteamaral.teams`. As sessões ficam preservadas.

## Aparência e atalhos

A barra lateral acompanha a paleta do Omarchy, a fonte monoespaçada e o tamanho de texto do shell. A seleção e os contadores usam a cor de destaque. A preferência clara ou escura é repassada ao Teams, que pode usar sua própria configuração de aparência. Use Alt+1 até Alt+9 para mudar de conta.

Para gerar prévias com contas fictícias, execute `PREVIEW_DIR=/tmp electron43 "$PWD/main.js" --smoke`. A prévia clara usa o tema Catppuccin Latte do Omarchy.
