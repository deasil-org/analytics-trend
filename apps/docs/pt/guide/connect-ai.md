---
description: Como conectar um assistente de IA ao AnalyticsTrend por MCP, com um clique no Grok Build (antigo Cursor) e no VS Code, entrando pelo Claude, ChatGPT ou Gemini, ou com um token de acesso pessoal.
source: 878574684f6f0332
---

# Conectar um assistente de IA

O AnalyticsTrend tem um servidor MCP, então um assistente de IA que fala o Model Context Protocol
pode ler os seus relatórios e, se você deixar, criar projetos e configurar metas e funis.
Pergunte "quais origens converteram melhor no mês passado?" e ele lê os mesmos números que o painel
mostra.

Ele se conecta **entrando com a sua conta**, no Claude, ChatGPT, Gemini, Grok Build (antigo Cursor), VS Code e
outros clientes que oferecem isso, ou com um **token de acesso pessoal** nos clientes que leem um
arquivo de configuração. Nos dois casos ele é seu, em uma conta, e dura 6 meses no máximo.

## Antes de começar {#before-you-start}

**Um Admin permite.** Em **Conta → Membros**, um Admin ativa os tokens de acesso para você. Os
Admins sempre podem usá-los. Uma conexão feita ao entrar conta como um token de acesso, então vale
a mesma regra.

## Adicionar com um clique {#one-click}

- [Adicionar ao Grok Build](cursor://anysphere.cursor-deeplink/mcp/install?name=analyticstrend&config=eyJ1cmwiOiJodHRwczovL2FuYWx5dGljc3RyZW5kLmNvbS9tY3AifQ%3D%3D) (antigo Cursor)
- [Adicionar ao VS Code](https://insiders.vscode.dev/redirect/mcp/install?name=analyticstrend&config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fanalyticstrend.com%2Fmcp%22%7D)

O link abre o app, que mostra o servidor que vai adicionar: `https://analyticstrend.com/mcp`, e nada mais.
Confirme, e o app leva você ao AnalyticsTrend para entrar e escolher a conta, o acesso e a
duração, como [abaixo](#sign-in). Não há token para copiar.

## Entrar pelo Claude, pelo ChatGPT ou pelo Gemini {#sign-in}

Adicione o AnalyticsTrend como conector personalizado, com este endereço:

```text
https://analyticstrend.com/mcp
```

O assistente abre o AnalyticsTrend no seu navegador. Entre como de costume e escolha:

- **A conta** que ele pode ler, se você pertence a mais de uma.
- **O acesso:** "Ler relatórios" ou, para membros com papel de Escrita e Admin, "Ler relatórios,
  criar projetos, e criar e alterar metas e funis".
- **Por quanto tempo fica conectado:** 1 semana, 2 semanas, 1 mês (já escolhido) ou 6 meses.

A página mostra o nome do aplicativo e o endereço para o qual ele vai levar você de volta.
Confira os dois antes de clicar em **Permitir**: um aplicativo que roda no seu próprio computador pode
usar qualquer nome. Depois de **Permitir**, o assistente está conectado. Não há token para copiar.

### Claude {#claude}

Conferido na documentação do Claude em 9 de dezembro de 2026. Todos os planos podem adicionar um,
inclusive o Free (um conector personalizado no Free).

1. Abra **Customize → Connectors**.
2. Clique em **+ Add** e depois em **Add custom connector**.
3. Digite `https://analyticstrend.com/mcp` como URL do servidor e clique em **Continue**. Mantenha o login
   que o Claude detecta, OAuth.
4. Clique em **Connect**, entre no AnalyticsTrend, escolha a conta, o acesso e a duração, e clique
   em **Permitir**.

Em um plano Team ou Enterprise, um Owner adiciona antes o conector em **Organization settings →
Connectors**, e depois cada membro se conecta com o próprio login. Em uma conversa, o botão **+** e
**Connectors** ativam ou desativam o conector.

### ChatGPT {#chatgpt}

Conferido na documentação da OpenAI em 9 de dezembro de 2026. A OpenAI oferece servidores MCP
personalizados no ChatGPT na web, não nos apps móveis, e a ajuda dela cita os espaços de trabalho
Business, Enterprise e Edu; em um espaço Business, só administradores e proprietários podem
adicionar um.

1. Abra **Plugins** (chatgpt.com/plugins) e clique no botão de mais.
2. Escolha **Add custom MCP server**.
3. Dê um nome a ele e digite `https://analyticstrend.com/mcp` como **Server URL**.
4. Escolha **OAuth** como autenticação e aceite o aviso com **I understand and want to continue**.
5. Selecione **Create as a plugin**, instale-o e entre no AnalyticsTrend quando for pedido:
   escolha a conta, o acesso e a duração, e clique em **Permitir**.

Os menus da OpenAI e os planos que oferecem servidores personalizados mudam com frequência. Se um
nome não for o que você vê, procure o mesmo passo no
[guia de servidores MCP personalizados](https://developers.openai.com/api/docs/guides/custom-mcp-server) deles.

### Gemini {#gemini}

Conferido na ajuda do Google em 9 de dezembro de 2026. O Google permite adicionar um app
personalizado no app web do Gemini se você tem 18 anos ou mais e está nos EUA, com uma Conta do
Google pessoal (não de trabalho nem de escola) e o histórico ativado; ele só é oferecido em inglês.
Depois de adicionado, também funciona no app móvel do Gemini.

1. No [gemini.google.com](https://gemini.google.com), abra **Settings → Connected Apps** (ou
   **Personal Intelligence → Connected Apps**).
2. Em **Custom apps**, clique em **Add a custom app**.
3. Digite `https://analyticstrend.com/mcp` e clique em **Next**.
4. Entre no AnalyticsTrend, escolha a conta, o acesso e a duração, e clique em **Permitir**.

O Gemini pede que você confirme cada ação que grava algo, como criar uma meta.

### Sua conexão {#your-connection}

Ela aparece em **Conta → Tokens de acesso** como **App conectado**, junto com os outros tokens da
conta, e conta entre os dez que uma pessoa pode ter em uma conta. Conectar o mesmo aplicativo à
mesma conta de novo substitui a conexão anterior dele. Revogue-a ali a qualquer momento, ou peça a
um Admin: ela deixa de funcionar na hora.

## Com um token, para outros clientes {#with-a-token}

Um cliente que não consegue entrar, ou ao qual você prefere dar uma chave, pode usar um **token de
acesso pessoal**.

1. **Crie um token.** Em **Conta → Tokens de acesso**, escolha **Novo token**, dê um nome a ele, como "Notebook", e
   escolha:
   - **O que ele pode fazer:** "Ler relatórios" ou, para membros de Escrita e Admin, "Ler
     relatórios, criar projetos, e criar e alterar metas e funis".
   - **Expira depois de:** 1 semana, 2 semanas, 1 mês ou 6 meses.
2. **Copie-o.** O token, que começa com `at_pat_`, aparece uma única vez. Cole-o agora no seu
   cliente.

Todo cliente precisa das mesmas três coisas:

| | |
| --- | --- |
| Endereço | `https://analyticstrend.com/mcp` |
| Transporte | Streamable HTTP |
| Cabeçalho | `Authorization: Bearer at_pat_…` |

## Passos para cada cliente {#steps-for-each-client}

### Claude Code {#claude-code}

Um único comando, depois entre: rode `/mcp` no Claude Code, escolha `analyticstrend` e
**Authenticate**.

```sh
claude mcp add --transport http analyticstrend https://analyticstrend.com/mcp
```

Ou, com o seu token no lugar de `at_pat_…`:

```sh
claude mcp add --transport http analyticstrend https://analyticstrend.com/mcp --header "Authorization: Bearer at_pat_…"
```

Adicione `--scope user` para tê-lo em todo projeto, e não só no atual.

### Claude Desktop {#claude-desktop}

Siga os passos do conector em [Claude](#claude): o Claude Desktop os compartilha com o claude.ai,
então basta entrar, sem token para colar.

### Grok Build (antigo Cursor) {#cursor}

Conferido na documentação do Grok Build em 9 de dezembro de 2026. Use
[Adicionar ao Grok Build](#one-click), ou adicione você mesmo em `.cursor/mcp.json` no seu projeto,
ou `~/.cursor/mcp.json` para todos os projetos (o Grok Build manteve a pasta do Cursor), e entre
quando ele pedir:

```json
{
  "mcpServers": {
    "analyticstrend": {
      "url": "https://analyticstrend.com/mcp"
    }
  }
}
```

Ou, com um token:

```json
{
  "mcpServers": {
    "analyticstrend": {
      "url": "https://analyticstrend.com/mcp",
      "headers": { "Authorization": "Bearer ${env:ANALYTICSTREND_TOKEN}" }
    }
  }
}
```

Defina `ANALYTICSTREND_TOKEN` com o seu token no seu ambiente, para que ele nunca fique escrito em
um arquivo que você possa commitar.

### VS Code {#vs-code}

Conferido na documentação do VS Code em 9 de dezembro de 2026. Use
[Adicionar ao VS Code](#one-click), ou adicione você mesmo em `.mcp.json` no seu projeto, ou
`~/.copilot/mcp-config.json` para todos os projetos:

```json
{
  "mcpServers": {
    "analyticstrend": {
      "type": "http",
      "url": "https://analyticstrend.com/mcp"
    }
  }
}
```

Na primeira vez, escolha **Authenticate** nas ações do servidor e entre. O VS Code está deixando o
`.vscode/mcp.json` e o formato `servers`, que ele planeja parar de ler em fevereiro de 2027; para
uma configuração nova, use os arquivos acima.

### GitHub Copilot {#copilot}

Conferido na documentação do GitHub em 9 de dezembro de 2026.

- **No VS Code,** o Copilot usa o servidor adicionado [acima](#vs-code).
- **Copilot CLI** o adiciona com um comando, com o seu token no lugar de `at_pat_…`:

  ```sh
  copilot mcp add --transport http --header "Authorization: Bearer at_pat_…" analyticstrend https://analyticstrend.com/mcp
  ```

- **Visual Studio, IDEs da JetBrains, Xcode e Eclipse** usam o endereço e o cabeçalho da
  [tabela acima](#with-a-token) no próprio `mcp.json`. O Visual Studio pode entrar com a sua conta
  em vez disso: deixe o cabeçalho de fora e clique em **Auth** acima do servidor no arquivo.
- **Copilot Chat no github.com** só oferece as ferramentas do próprio GitHub, então não consegue
  se conectar.

### Outros clientes {#other-clients}

Qualquer cliente que se conecte a um servidor MCP remoto por Streamable HTTP e consiga enviar um
cabeçalho funciona com os três valores acima.

### A partir de um diretório MCP {#mcp-directory}

O AnalyticsTrend está no [registro oficial de MCP](https://registry.modelcontextprotocol.io/v0/servers?search=com.analyticstrend) como
`com.analyticstrend/analytics-trend`. Um cliente ou diretório que lê o registro pode mostrá-lo na
lista dele, então você pode adicioná-lo por lá em vez de digitar o endereço. É o mesmo servidor, e
você se conecta entrando na conta ou com um token, como acima. Uma cópia auto-hospedada não está
listada: adicione-a pelo [próprio endereço dela](#own-copy).

## O que perguntar {#what-to-ask}

- "Quais origens converteram melhor em Inscrição na newsletter no mês passado?"
- "Quantos visitantes vieram do Canadá esta semana, por navegador?"
- "Crie uma meta para /thank-you."
- "Monte um funil de Preços vistos até Cadastro concluído em até um dia."
- "Me dê o link da página com esses números." Toda resposta traz um `link` para a página do painel
  que mostra os mesmos números, para você conferi-los. O link de uma meta abre a página Metas, não
  uma meta específica.
- "Quais eventos e propriedades este projeto envia?" O `describe_project` responde com os nomes dos
  eventos, as chaves de propriedades, os valores enviados por pelo menos 5 visitantes, e as metas e
  os funis do projeto.
- "Como instalo o rastreamento no meu framework?" O `search_docs` encontra as 5 melhores seções
  destes guias e da referência, em qualquer um dos cinco idiomas, cada uma com um link.
- "Meu novo rastreamento chegou?" O `check_install` diz se chegaram eventos nos últimos minutos
  (5 por padrão, 60 no máximo), com o nome e a contagem de cada evento, e nada mais.

As ferramentas que ele usa, e o que cada uma responde, estão na referência de
[ferramentas MCP](/pt/reference/mcp-tools).

## O que ele pode acessar {#what-it-can-reach}

- **Os seus relatórios,** de todo projeto que você vê na conta do token: os totais que o painel
  mostra, para qualquer período e filtros. O token de um membro com Leitura ou Escrita só alcança
  os projetos da lista dele.
- **Metas e funis,** criados e alterados, com um token que possa alterá-los e enquanto você for
  membro de Escrita ou Admin. Nada é excluído por MCP, nunca.
- **Projetos novos,** com o mesmo token e papel. A resposta traz a chave de escrita do projeto
  novo, que é [pública por design](/pt/guide/projects#the-write-key), para a instalação dele.
- **Nunca:** eventos brutos, identificadores de visitantes, exportações, membros, configurações nem
  as chaves de escrita dos projetos existentes. Uma etapa de funil alcançada por menos de 5
  visitantes continua oculta, como na tela.

O seu papel é verificado a cada chamada: se um Admin tornar você membro de Leitura, a sua conexão
para de alterar metas na hora.

**O que uma conexão guarda.** Para um aplicativo que você conectou entrando com a sua conta, o
AnalyticsTrend guarda o nome do aplicativo e o host para o qual ele retorna, os hashes dos tokens de
acesso e de renovação dele (nunca os tokens), o acesso que você escolheu, quando expira e quando foi
usada pela última vez. Ela fica guardada até você ou um Admin revogar, o mesmo aplicativo se conectar
de novo, os tokens de acesso serem desativados para você ou você sair da conta; uma conexão expirada
continua na lista como expirada até ser removida.

**Para onde vão as respostas.** Tudo o que você pergunta ao seu assistente, e o que o
AnalyticsTrend responde, vai para o provedor de IA por trás dele, sob os termos desse provedor. A
escolha é sua: as respostas são totais, nunca algo que identifique um visitante. Um valor de propriedade só aparece se pelo menos 5 visitantes o enviaram, e o `check_install`
responde apenas com nomes de eventos e contagens.

## Expiração e revogação {#expiry-and-revoking}

Uma conexão ou um token para de funcionar na data de expiração, e **Conta → Tokens de acesso** o
marca como expirado até ser removido; um aplicativo conectado passa de novo por **Permitir**. Revogue
um ali a qualquer momento; um Admin pode revogar o de qualquer pessoa. Se um Admin desativar os
tokens de acesso para você, ou se você sair da conta, as suas conexões e tokens nela são excluídos.

Cada conexão ou token pode fazer 60 chamadas por minuto. Acima disso, a resposta é uma breve espera.

## Na sua própria cópia {#own-copy}

Uma [cópia auto-hospedada](/pt/guide/self-hosting) tem o próprio servidor MCP: use o endereço da
sua cópia seguido de `/mcp`, como `https://analytics.example.org/mcp`, onde esta página diz
`https://analyticstrend.com/mcp`. Todo o resto funciona do mesmo jeito.
