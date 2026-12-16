---
description: Cada ferramenta que o servidor MCP do AnalyticsTrend oferece, as entradas que cada uma aceita e o que cada uma devolve.
source: 4944c754e6f891f3
---

# Ferramentas MCP

As ferramentas que um cliente de IA encontra em `https://analyticstrend.com/mcp`. Como configurar
um está em [Conectar um assistente de IA](/pt/guide/connect-ai).

Cada ferramenta responde com o mesmo JSON que o relatório do painel lê, como conteúdo estruturado e
como texto. Um erro responde com a própria mensagem do painel, como "Um projeto pode ter no máximo
10 funis.". Todo token lista todas as ferramentas; as que fazem alterações recusam um token que só
pode ler. Nenhuma ferramenta exclui nada.

## O link de cada resposta {#link}

Cada resposta tem um `link`, o endereço da página do painel que mostra os mesmos números, aberta
no mesmo estado: o mesmo período, os mesmos filtros, a mesma meta e o mesmo detalhamento. No
conteúdo estruturado é um campo `link`, e o texto termina com "Open in the dashboard:" e o
endereço. `list_projects` leva à página Projetos, e cada projeto dela à sua visão geral. Um
projeto que você cria leva à sua página de instalação, uma meta que você cria ou altera à página
Metas, e um funil ao seu funil. `search_docs` responde com a documentação, e não com números, por
isso cada um dos seus resultados traz o seu próprio `link`, para a seção que cita. Seu assistente
pode oferecer o link junto com os números, para que você possa conferi-los.

## Entradas comuns {#common-inputs}

| Entrada | Significado |
| --- | --- |
| `projectId` | Um projeto que você vê na conta do token, de `list_projects` |
| `range` | `"7"`, `"30"`, `"90"`, `"365"` ou `"all"` dias; `"30"` quando omitido |
| `from`, `to` | Um período pelo primeiro e pelo último dia, `YYYY-MM-DD`, usado no lugar de `range` |
| `filters` | Uma lista de `dimension:value`, como `country:CA`. Dimensões: `country`, `region`, `browser`, `os`, `device`, `language`, `channel`, `source`, `medium`, `campaign`, `content`, `term`, `entry`, `referrer` |

## `list_projects` {#list-projects}

Não aceita nada. Devolve o seu papel na conta do token e os projetos que você vê nela, cada um com `id`, `name`
e `kind` (`web`, `extension` ou `app`).

## `get_overview` {#get-overview}

Aceita `projectId`, `range` ou `from` e `to`, e `filters`. Devolve os números principais:
visitantes ou usuários, eventos, novos visitantes (instalações, para uma extensão),
desinstalações, visitantes por dia, os eventos mais frequentes, países e dispositivos. Para um
site, `visits` tem `current` e `previous` (visits, bounces, bounceRate, averageSeconds, null onde
nada pôde ser contado) e `from`, o dia a partir do qual as visitas são contadas quando ele corta o
período.

## `get_breakdown` {#get-breakdown}

Aceita as entradas comuns, `by` e, opcionalmente, `goalId`.

- `by`: `pages`, `entry_pages`, `channel`, `source`, `medium`, `campaign`, `content`, `term`,
  `referrer`, `screens`,
  `first_screens`, `country`, `region`, `browser`, `os`, `device`, `language` ou `version`.
  `region` precisa de um filtro `country:`. Os seis primeiros são só para sites, e `screens` e
  `first_screens` só para aplicativos. Por `version`, a resposta também nomeia a `newest`: a
  versão vista pela primeira vez mais tarde.
- `goalId`: uma meta de `list_goals`, que acrescenta a cada linha as conversões e a taxa de
  conversão dela.

Devolve cada linha com os visitantes e os visitantes anteriores dela, e o resto agrupado. Para um
site por `channel`, `source`, `medium`, `campaign`, `content`, `term`, `referrer` ou `entry_pages`,
cada linha também tem
`visits` (visits, bounces, bounceRate, averageSeconds; os três últimos null abaixo de 5 visitas),
com `visitsFrom` ao lado das linhas.

## `get_events` {#get-events}

Aceita as entradas comuns. Devolve cada nome de evento recebido no período, com a contagem, a
participação e a contagem anterior dele.

## `get_goals` {#get-goals}

Aceita as entradas comuns. Devolve cada meta com as conversões, as conclusões, a taxa de conversão
e as conversões anteriores dela. Uma meta ainda sendo contada a partir dos últimos 90 dias avisa
isso.

## `list_goals` {#list-goals}

Aceita `projectId`. Devolve o `id`, o `name` e a regra de cada meta: `kind` (`event` ou `page`),
`eventName`, `propertyKey`, `propertyValue` ou `path`.

## `list_funnels` {#list-funnels}

Aceita `projectId`. Devolve o `id`, o `name`, os `goalIds` em ordem e a `window` de cada funil.

## `get_funnel` {#get-funnel}

Aceita as entradas comuns e `funnelId`. Devolve os visitantes de cada etapa: os que a alcançaram
depois da etapa anterior, dentro da janela da primeira. Uma etapa alcançada por menos de 5
visitantes é `withheld`, sem contagem. Os funis cobrem no máximo os últimos 90 dias, e a resposta
diz a partir de quando.

## `get_journeys` {#get-journeys}

Aceita as entradas comuns, `mode` (`entry`, `after` ou `before`, padrão `entry`) e, para `after` e
`before`, um `step` (um caminho de página ou um nome de evento) ou um `goalId`. Opcionalmente,
`through`, as etapas escolhidas coluna a coluna para restringir as seguintes (uma string vazia pula
uma coluna), `pagesOnly` para um site, `screensOnly` para um aplicativo, `depth` (de 3 a 8 colunas,
padrão 5), `rows` (de 3 a 10 etapas por coluna antes de Outros, padrão 6) e `hide` (até 20 etapas a
tirar de cada visita, para que a etapa seguinte suba). Devolve as colunas, cada uma com as
principais etapas, Outros e quantas visitas terminaram ali, e as passagens entre colunas. Uma
visita termina depois de 30 minutos sem nada; tudo o que é alcançado por menos de 5 visitas é
`withheld`. As jornadas cobrem no máximo os últimos 90 dias, e a resposta diz a partir de quando.

## `get_retention` {#get-retention}

Aceita `projectId` e `filters`. Devolve as coortes semanais: dos visitantes vistos pela primeira vez
em cada semana, quantos voltaram em cada semana seguinte.

## `create_project` {#create-project}

Precisa de um token que possa fazer alterações, e de um membro de Escrita ou Admin. Aceita `name`
(de 1 a 80 caracteres) e `kind` (`web`, `extension` ou `app`). Devolve o `id`, o `name`, o `kind`,
a `writeKey` e o `createdAt` do projeto novo, na conta do token. A chave de escrita é
[pública por design](/pt/guide/projects#the-write-key): ela só pode enviar eventos. Veja
[os projetos](/pt/guide/projects).

## `create_goal` {#create-goal}

Precisa de um token que possa fazer alterações, e de um membro de Escrita ou Admin. Aceita
`projectId`, `name`, `kind` e a regra:

- um evento: `eventName`, e opcionalmente `propertyKey` e `propertyValue`, e para receita
  `revenueKey` e `revenueCurrency`, como `amount` e `USD`;
- uma página: `path`, como `/thank-you`, ou `/recipes/*` para cada página abaixo dele.
- uma tela, para um aplicativo: `screen`, como `Settings`, ou `Settings*` para cada tela cujo nome
  comece assim.

Devolve a meta nova. Ela é contada a partir dos últimos 90 dias de eventos. Veja
[as metas](/pt/guide/goals) para exemplos.

## `update_goal` {#update-goal}

Como `create_goal`, com o `goalId` da meta. Uma regra nova reinicia o histórico da meta a partir
dos últimos 90 dias; só um nome novo o mantém.

## `create_funnel` {#create-funnel}

Precisa de um token que possa fazer alterações, e de um membro de Escrita ou Admin. Aceita
`projectId`, `name`, `goalIds` (de 2 a 8 metas diferentes, em ordem) e `window` (`1h`, `1d` ou
`7d`). Devolve o funil novo. Um projeto tem no máximo 10. Veja [os funis](/pt/guide/funnels).

## `update_funnel` {#update-funnel}

Como `create_funnel`, com o `funnelId` do funil.

## `describe_project` {#describe-project}

Recebe `projectId`. Devolve que dados o projeto tem, para que você possa pedi-los pelo nome: o
`name` do projeto, o `kind`, o `firstDay` com dados e `eventsHeldFrom`, o dia a partir do qual os
eventos individuais são guardados (os últimos 90 dias). Depois, cada nome de evento com seu `count`
e o dia `lastSeen`, e as chaves de propriedades que ele traz, cada uma com seu `count` de eventos.
Uma chave só é nomeada quando pelo menos 5 visitantes diferentes a enviaram nesse evento; `moreKeys` conta as outras, sem nomeá-las. Para uma propriedade personalizada, os valores que pelo menos 5 visitantes diferentes
enviaram vêm com sua contagem, que é o número de eventos que traziam o valor (o piso de 5 é de visitantes distintos): os 20 mais comuns no máximo, cada um cortado em 200 caracteres, e
`moreValues` diz quantos outros valores existem, sem nomeá-los. Um `null` do JSON é um valor como qualquer outro, nomeado `null` só quando 5 visitantes diferentes o enviaram. Um valor que menos de 5 visitantes
enviaram nunca é nomeado nem contado sozinho; enquanto algum valor de uma chave estiver retido, o `count` da chave fica de fora. As propriedades reservadas (as que começam com `$`)
são listadas apenas pela chave; elas não estão sujeitas ao piso das chaves, então uma chave reservada é listada mesmo que poucos visitantes a tenham enviado. Devolve também a `rule` de cada meta, os `steps` e a `window` de
cada funil, e os valores de `by` e os `filters` que se aplicam ao tipo do projeto, que
`get_breakdown` pode usar.

## `search_docs` {#search-docs}

Recebe `query` (de 1 a 200 caracteres) e, opcionalmente, `language` (`en`, `fr`, `es`, `pt` ou
`de`), que é o idioma do seu login quando omitido. Pesquisa nos guias e na referência do
AnalyticsTrend como instalar, enviar eventos, definir metas e funis, e conectar. Devolve as 5
melhores seções, cada uma com seu `title`, seu `heading`, seu `link` (para esse título, na
documentação desse idioma) e seu `text`. Quando o idioma tem menos de 5, o inglês completa o
restante.

## `check_install` {#check-install}

Aceita `projectId` e `minutes` (de 1 a 60, 5 por padrão). Devolve se algum evento chegou nessa
janela, a hora do mais recente e cada nome de evento com a sua contagem, e nada mais: nem
propriedades nem identificadores. Um evento conta pelo momento em que o AnalyticsTrend o recebeu,
por isso o relógio errado de um dispositivo não o esconde. Serve para verificar um rastreamento
que você acabou de adicionar. Quando nada chegou, `installGuide` aponta para o guia de instalação
do tipo de projeto, no seu idioma.
