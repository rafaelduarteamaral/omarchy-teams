# Teams Sidebar para Omarchy

Plugin comunitário experimental para abrir várias contas do Microsoft Teams em uma janela. O botão na barra usa Quickshell. A janela usa Electron 43 e mantém uma sessão persistente por conta. Sem vínculo com a Microsoft.

![Agenda com contas fictícias](preview.png)

## Instalação

Requer Omarchy com suporte a plugins e o executável `electron43`. Para instalar pelo GitHub, execute

```bash
omarchy plugin add https://github.com/rafaelduarteamaral/omarchy-teams.git --enable
```

Para atualizar uma instalação feita pelo GitHub, use `omarchy plugin update rafaelduarteamaral.teams`.

Clique no ícone de conversa com um **T** na barra. Na primeira abertura são criadas duas contas de exemplo. Use os botões na lateral para editar ou adicionar contas. Como alternativa, feche a janela e edite `~/.config/omarchy-teams/accounts.json` para trocar os nomes ou adicionar outras contas.

```json
[
  {"id":"account-1","name":"Trabalho"},
  {"id":"account-2","name":"Projetos"}
]
```

Use de 1 a 12 contas. Cada id deve ser único, com até 40 letras minúsculas ASCII, números ou hífens. O nome pode ter até 60 caracteres. Para renomear uma conta, mantenha o id. Reutilizar um id recupera a sessão anterior. Remover uma linha mantém os dados locais. Saia da conta pelo Teams antes de removê-la.

## Uso e privacidade

Entre em cada conta pela lateral. As páginas continuam abertas até fechar a janela e consomem memória mesmo em segundo plano. Reabrir Teams volta à página inicial da conta selecionada. Links externos HTTP e HTTPS abrem no navegador padrão do sistema. O Teams e as páginas de login da Microsoft continuam no aplicativo. A cada redirecionamento do servidor, o app verifica o destino da página principal. Destinos externos são bloqueados sem abrir o navegador, inclusive nas janelas secundárias e nas consultas da agenda.

O contador usa primeiro o número no título da página, que pode incluir chats. Na ausência dele, procura o indicador de Atividade a cada cinco segundos. Um ponto indica atividade sem número e um traço indica leitura indisponível. A contagem depende da interface web e do idioma. Não há integração com o Microsoft Graph.

As sessões ficam em `~/.config/omarchy-teams/`. Mantenha essa pasta privada. O aplicativo carrega o Teams diretamente e não envia contadores a terceiros. Não importa sessões de outros navegadores. Login federado e políticas corporativas podem impedir o acesso.

### Permissões

- Em todas as contas, o app permite câmera, microfone, notificações, tela cheia e escrita de conteúdo sanitizado na área de transferência para páginas HTTPS do Teams em `teams.microsoft.com`, `teams.cloud.microsoft`, `teams.live.com` e seus subdomínios. O Teams pode acessar câmera e microfone sem um aviso adicional do Electron.
- Para compartilhar, clique em **Compartilhar** na reunião e escolha uma janela ou monitor no seletor do Hyprland. Cancelar encerra o pedido. A captura usa o portal do Wayland e o PipeWire e envia apenas vídeo. O microfone da chamada funciona separadamente. Pare o compartilhamento no Teams antes de trocar de conta.
- O app recusa pedidos de leitura da área de transferência, localização e demais permissões fora dessa lista. Páginas de login e sites externos não recebem as permissões do Teams.

Feche e reabra o Teams Sidebar após atualizar para carregar as novas permissões.

## Verificação

```bash
node --test *.test.js
electron43 "$PWD/main.js" --smoke
omarchy agent look plugin "$PWD"
```

O teste Electron usa páginas locais, um perfil temporário, dispositivos simulados e uma sessão gráfica. Para testar o seletor real no Wayland, execute `electron43 "$PWD/main.js" --smoke --portal-test`. Selecione uma janela de teste ou cancele. O teste encerra a captura assim que obtém a faixa de vídeo, sem gravar ou transmitir seu conteúdo.

Para verificar com contas reais, abra duas sessões, deixe uma em segundo plano e confira a contagem ao receber e ler uma mensagem nela.

## Desativação e remoção

Feche a janela e execute `omarchy plugin disable rafaelduarteamaral.teams`. As sessões ficam preservadas.

Para remover o plugin instalado pelo GitHub, execute `omarchy plugin remove rafaelduarteamaral.teams`. A pasta de perfis fica separada do código.

## Licença

[MIT](LICENSE) © 2026 rafaelduarteamaral.

## Aparência e atalhos

A barra lateral acompanha a paleta do Omarchy, a fonte monoespaçada e o tamanho de texto do shell. A seleção e os contadores usam a cor de destaque. A preferência clara ou escura é repassada ao Teams, que pode usar sua própria configuração de aparência. Use Alt+1 até Alt+9 para mudar de conta.

Para gerar prévias com contas fictícias, execute `PREVIEW_DIR=/tmp electron43 "$PWD/main.js" --smoke`. A prévia clara usa o tema Catppuccin Latte do Omarchy.

## Menu da barra e agenda

- Clique esquerdo abre a conta atual. Clique direito mostra contas, atividade, calendário e edição. Clique do meio abre a agenda diretamente.
- O número na barra indica quantas contas têm novidades. Um número sozinho indica que há sinal de chat em pelo menos uma conta. Um ponto antes do número indica apenas atividade geral. A leitura depende dos indicadores que o Teams disponibiliza enquanto o aplicativo está aberto.
- Use **Editar contas** para alterar os nomes ou **Adicionar conta** para conectar outra sessão. Os nomes e indicadores ficam em arquivos locais de acesso restrito ao usuário.
- **Calendário** reúne os compromissos que a interface do Teams permite identificar. Ao abrir ou atualizar, o aplicativo consulta as sessões existentes e pode abrir até duas páginas temporárias por vez com os mesmos perfis. Isso pode afetar a presença no Teams. As páginas temporárias são encerradas após a consulta. A agenda é experimental, não exige chave de API e não grava títulos de eventos no arquivo da barra.
- Só aparecem itens renderizados pela interface. O intervalo pode variar por conta. Datas sem identificação ficam separadas. A ausência de itens visíveis não garante uma agenda livre. Use **Abrir** para conferir cada calendário. Se a organização ocultar o botão, abra o calendário manualmente dentro da conta e volte à agenda.
