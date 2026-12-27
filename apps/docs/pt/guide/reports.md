---
description: O que mostram os relatórios Visão geral, Páginas, Origens, Referências, Eventos, Metas, Funis, Locais, Dispositivos e Retenção, como escolher um período e filtrá-los, e como eles contam.
source: d5f655915a3ee15e
---

# Lendo seus relatórios

Um site tem dez relatórios: Visão geral, Páginas, Origens, Referências, Eventos, Metas, Funis,
Locais, Dispositivos e Retenção. Uma extensão tem os sete que se aplicam a ela, sem Páginas,
Origens e Referências. Aplicativos e extensões também têm [Versões](/pt/guide/versions), assim
como um site assim que envia uma versão. Todos mostram o mesmo período e os mesmos filtros,
escolhidos no topo da página, e eles continuam escolhidos quando você passa de um relatório para
outro.

Os relatórios de um site contam **visitantes** e os de uma extensão contam **usuários**. De um
jeito ou de outro, um é um navegador. Uma extensão, ou um site com o
[armazenamento](/pt/guide/storage) ativado, o reconhece pelo identificador aleatório que o SDK
guarda no armazenamento daquele navegador, e quem apaga os dados do site começa de novo como
alguém novo. Um site com o armazenamento desativado, o padrão, o reconhece só durante um dia: um
visitante que volta no dia seguinte conta outra vez, e nunca é contado como novo. A mesma pessoa
em um notebook e em um celular conta como duas. Esse é o preço de não identificar ninguém.

## Escolher um período {#choosing-a-range}

Escolha **7 dias**, **30 dias**, **90 dias**, **12 meses** ou **Desde o início**, ou
**Personalizado…** para escolher o primeiro e o último dia em um calendário. Um período predefinido
sempre significa os dias que terminam hoje, então um "30 dias" salvo nos favoritos continua
mostrando os últimos 30 dias no mês seguinte; um período personalizado é fixo. Os dias são dias
UTC, e hoje conta como está até agora.

Cada número que pode ser comparado mostra a variação em relação ao período de mesma duração logo
antes: os 30 dias anteriores para um período de 30 dias. Desde o início não tem nada antes, então
não mostra variação.

Os gráficos mostram um período de até 90 dias por dia, de até um ano por semana (uma semana começa
na segunda-feira) e qualquer período mais longo por mês. Uma semana ou um mês que o período corta
é marcado como **parcial**, para não ser lido como uma queda. Cada semana ou mês conta cada
visitante uma vez, não uma vez por dia.

## Filtrar {#filtering}

Clique em um país, uma região, um navegador, um sistema operacional, um tipo de dispositivo, um
canal, uma origem, uma mídia, uma campanha, um conteúdo, um termo, uma página de entrada ou um site
de referência em qualquer relatório para restringir todos os relatórios a ele. O filtro aparece
como uma etiqueta no topo da página; o **×** dele o remove, e **Limpar filtros** remove todos. Os
filtros se combinam: Canadá e Chrome mostra os visitantes que estavam no Canadá usando Chrome no
mesmo dia. Cada tipo de filtro guarda um só valor, então clicar em outro país substitui o primeiro.
Uma região é sempre uma região do país filtrado, porque nomes de regiões se repetem entre países.

O endereço no seu navegador guarda o período e os filtros, então um relatório filtrado pode ser
salvo nos favoritos ou compartilhado com um membro da sua conta. Ele não abre para mais ninguém.

Os filtros restringem as contagens de visitantes em qualquer período. Eles também restringem as
**contagens de eventos**, mas só nos últimos 90 dias, porque um filtro é sobre o visitante, e um
evento só pode ser ligado ao visitante enquanto o evento bruto é guardado, o que são 90 dias. Um
período filtrado que começa antes mostra todos os números de visitantes completos e diz a partir
de que dia contam os números de eventos. Sem filtro, as contagens de eventos cobrem qualquer
período.

## Histórico importado {#imported-history}

Um site que [importou o histórico](/pt/guide/import) do Google Analytics, do Plausible ou do
Fathom o mostra em todos os relatórios: **Desde o início** e qualquer período vão até o primeiro dia
importado, e os dias importados aparecem sombreados e marcados nos gráficos. Os visitantes desses
dias são totais diários somados, então em vários dias importados somam mais do que visitantes
distintos somariam. Com um filtro, os dias importados ficam de fora, porque os totais importados
não podem ser divididos por outra dimensão, e o gráfico avisa.

## Visão geral {#overview}

Os números principais do período: visitantes ou usuários, eventos, novos visitantes (instalações,
para uma extensão) e quantos estavam ativos no último dia do período. Uma extensão também mostra as
desinstalações, contadas a partir da página de desinstalação que o SDK registra. Um site também
mostra as visitas, a taxa de rejeição e a duração média da visita: veja
[visitas, taxa de rejeição e duração da visita](#visits-bounce-rate-and-visit-duration).

Abaixo deles vêm os visitantes ao longo do tempo, os eventos mais frequentes, os países de onde vêm
as visitas, as páginas mais vistas de um site, os navegadores, os sistemas operacionais e os tipos
de dispositivo, e os eventos mais recentes. Cada lista leva ao relatório completo pelo link "Ver
tudo" (por exemplo, **Ver todas as páginas**). A visão geral se atualiza sozinha a cada minuto
enquanto está aberta.

## Páginas {#pages}

As páginas de um site, em duas abas:

- **Páginas principais**: as visualizações de cada página, a variação em relação ao período
  anterior e quantos visitantes a viram. As visualizações de página cobrem qualquer período. Quem
  viu qual página só é guardado enquanto os eventos brutos são, 90 dias, então a coluna de
  visitantes cobre os últimos 90 dias e avisa quando o período é mais longo. Com um filtro, as
  visualizações de página também cobrem os últimos 90 dias.
- **Páginas de entrada**: a página em que cada visitante chegou, com visitantes e novos
  visitantes. A primeira visualização de página do dia de um visitante é a página de entrada dele,
  guardada como a origem, então esta aba cobre qualquer período. Clique em uma página para
  restringir todos os relatórios aos visitantes que chegaram nela.

Em um site de página única, as visualizações de página só contam cada página quando o SDK é
avisado: veja [aplicações de página única](/pt/guide/install-web#single-page-applications).

## Telas {#screens}

As telas de um aplicativo, em duas abas, como Páginas tem para um site:

- **Telas**: as visualizações de cada tela, a variação em relação ao período anterior e quantos
  usuários a viram, a partir dos eventos `screen_view` que seu aplicativo envia (veja
  [Telas](/pt/guide/install-app#screens)). As visualizações de tela cobrem qualquer período; a
  coluna de usuários cobre os últimos 90 dias, como em Páginas principais.
- **Primeiras telas**: a tela em que começou o dia de cada usuário, com usuários e novos usuários,
  em qualquer período. Escolha uma meta para ver quantos dos que começaram em cada tela a
  alcançaram, e clique em uma tela para restringir todos os relatórios aos usuários que começaram
  ali.

## Origens {#sources}

De onde vieram os visitantes, para sites. Agrupe a tabela por:

- **Canal**: o tipo de origem, como Organic Search, Paid Search, Social, Paid Social, Email,
  AI Assistants, Referral ou Direct. AI Assistants são visitas de assistentes de chat, como
  ChatGPT, Perplexity, Gemini ou Copilot, cheguem com uma referência ou com um link marcado. Um
  anúncio clicado no YouTube é Paid Social quando o navegador informa que a visita veio de lá;
  marque o link do anúncio para ter certeza, e para dar nome à campanha.
- **Origem**: o site ou a rede em si, como o Google ou um blog específico.
- **Mídia**: o `utm_medium` com que um link foi marcado, como `email` ou `cpc`, como foi escrito.
- **Campanha**: o `utm_campaign` com que um link foi marcado.
- **Conteúdo**: o `utm_content`, que diferencia links de uma mesma campanha, como um botão do
  cabeçalho e um link do rodapé.
- **Termo**: o `utm_term`, normalmente uma palavra-chave paga.

Cada tag é guardada como foi escrita no link, então `Email` e `email` são duas linhas. Sob uma das
tags, **(not set)** significa que o link não tinha essa tag.

Cada linha também tem as próprias visitas, taxa de rejeição e duração da visita: as visitas que
chegaram daquele jeito, pela origem do dia em que começaram.

Cada visitante tem uma origem por dia: a primeira origem vista naquele dia, com **(direct)** só
quando nada melhor chegou. **(not set)** significa que o SDK não enviou nada em que se basear: um
SDK anterior ao 0.2.0, ou um com a captura desativada.

Escolha uma **meta** para acrescentar duas colunas: as conversões dela e a taxa de conversão, que é
a parte das visitas diárias que chegaram daquele jeito em que a meta aconteceu. O gráfico acima
passa então a desenhar essa taxa ao longo do tempo para cada linha, ou as conversões. Referências,
Páginas de entrada, Locais, Dispositivos e Versões têm a mesma escolha.

As contagens de visitantes são ao vivo. Os totais de eventos e as taxas de conversão são contados a
cada hora, então a hora mais recente pode ainda não estar neles.

## Referências {#referrals}

Os sites externos que enviaram visitantes, para sites: cada um pelo nome e pelo endereço, como
Reddit · reddit.com, ou só pelo endereço para um site sem nome conhecido. Cada um mostra os
visitantes, os novos visitantes e a variação. Clique em um site para filtrar por ele, e a página
passa a mostrar as páginas em que os visitantes dele chegaram.

Aqui só estão as visitas com um site de referência. Visitas digitadas, salvas nos favoritos ou que
chegaram só por um link marcado estão em Origens.

## Visitas, taxa de rejeição e duração da visita {#visits-bounce-rate-and-visit-duration}

Para sites: a Visão geral mostra os números do período, e Origens, Referências e Páginas de
entrada mostram os de cada linha.

- **Uma visita** é a atividade de um visitante até passarem 30 minutos sem nada, a mesma regra que
  as Jornadas usam. Ela pertence ao dia em que começou e, em Páginas de entrada, à página em que
  começou, então uma segunda visita no mesmo dia também conta ali.
- **A duração da visita** é quanto tempo as páginas dela ficaram visíveis, como o SDK web informa a
  partir do 0.6.0 (veja [o tempo visível](/pt/reference/web-sdk#visible-time)). Uma visita de um SDK
  mais antigo, ou com o sinal desligado, conta do primeiro ao último evento, então uma visita de
  uma página conta como 0 segundo. O número mostrado é a média.
- **Uma rejeição** é uma visita com uma visualização de página, nada mais que você acompanhe e
  menos de 10 segundos visível. Uma visita de um SDK mais antigo que viu uma página é uma rejeição,
  não importa quanto tempo tenha durado. **A taxa de rejeição** é a parte das visitas que foram
  rejeições; uma queda aparece como algo bom.
- **Menos de 5 visitas** mostra a contagem, e um traço para a taxa de rejeição e a duração, para
  que um site pequeno nunca consiga destacar ninguém.

Sem filtro, esses números cobrem qualquer período desde que as visitas começaram a ser contadas, o
que um período mais longo informa ("As visitas são contadas desde…"). Com um filtro, eles são
contados a partir dos eventos brutos, guardados por 90 dias, e a página diz desde quando.

## Eventos {#events}

Os cinco eventos mais movimentados ao longo do tempo, depois cada nome de evento que o projeto
recebeu, com a contagem, a parte do total e a variação, e abaixo os eventos mais recentes conforme
chegaram. É a tela para conferir primeiro depois de instalar: se um evento não está aqui, ele não
chegou. [Registrando eventos](/pt/guide/events) mostra como enviar os seus, de um site ou de uma
extensão.

## Metas {#goals}

Uma meta é uma ação que importa: um evento, como `newsletter_signup`; um evento com uma
propriedade, como `affiliate_click` em que `store` é `amazon`; ou, em um site, uma página, como
`/thank-you`, ou todas as páginas sob uma, como `/recipes/*`. Um projeto pode ter até 20. Membros
com Escrita ou Admin as definem nesta página.

Cada meta mostra as **conversões**, os dias de visitante em que ela aconteceu, as **conclusões**,
cada vez que ela aconteceu, e a **taxa de conversão** sobre todos os dias de visitante, com a
variação em relação ao período anterior. Clique em uma meta para ver quais origens, ou para uma
extensão quais lugares, convertem.

Uma meta nova é contada a partir dos últimos 90 dias de eventos, e a página diz "Contando os
últimos 90 dias…" até terminar. Mudar o que uma meta conta recomeça o histórico dela a partir dos
últimos 90 dias; renomeá-la, não.

[Metas](/pt/guide/goals) tem um exemplo resolvido de cada tipo e mostra como ler uma meta em Origens
e nos outros detalhamentos.

## Funis {#funnels}

Um funil são de duas a oito metas em ordem, como abrir uma receita e depois salvá-la, com uma
janela de 1 hora, 1 dia ou 7 dias. Ele mostra quantos visitantes alcançaram cada etapa depois da
anterior, dentro da janela da primeira, e que parte deles seguiu em frente.

Os funis contam a partir dos eventos dos últimos 90 dias, então um período mais longo diz desde
quando. Uma etapa alcançada por menos de 5 visitantes aparece como "menos de 5", e as
porcentagens dela como um traço, para que um site pequeno nunca consiga destacar ninguém. Só são
mostrados totais: nunca quem.

[Funis](/pt/guide/funnels) mostra passo a passo como montar um, das metas à escolha da janela.

## Jornadas {#journeys}

O que as pessoas fazem em sequência, por visita: do início de cada visita, depois de uma etapa que
você escolhe, ou antes dela, lendo de trás para a frente. Cada coluna é uma etapa, desenhada como
um fluxo, com as seis páginas ou eventos mais comuns, Outros, e quantas visitas terminaram ali.
Clicar em uma etapa acompanha as visitas que passaram por ela. Uma etapa ou um movimento feito por
menos de 5 visitas não é mostrado, e as jornadas contam a partir dos últimos 90 dias de eventos.

[Jornadas](/pt/guide/journeys) tem um exemplo de cada jeito de lê-las.

## Exportar {#exporting}

Toda tabela de relatório tem um link **Baixar CSV** abaixo dela. O arquivo traz todas as linhas
que o relatório tem, não só a página de 15 na tela, com as mesmas colunas, para o mesmo período,
filtros, meta e aba. As primeiras linhas dizem do que ele é. Os números são escritos como números,
então uma taxa de conversão de 12% é `0.12`, e uma etapa de funil alcançada por menos de 5
visitantes continua "fewer than 5". Qualquer pessoa que possa ler um relatório pode baixá-lo.

Um Admin também pode baixar os eventos brutos, em **Configurações → Exportar eventos brutos**:
todos os eventos dos últimos 7, 30 ou 90 dias, com hora, nome, cliente, país e propriedades. O
identificador de cada visitante é trocado por um token que só vale dentro daquele arquivo, então
duas exportações não podem ser cruzadas, e nenhum token pode ser ligado a um navegador.

## De um assistente de IA {#from-an-ai-assistant}

Os mesmos relatórios podem ser lidos por um assistente de IA por MCP, com um token de acesso
pessoal que um Admin permita: os totais que estas telas mostram, nunca eventos brutos ou
identificadores, e as etapas de funil com menos de 5 visitantes ocultadas como aqui. Veja
[conectar um assistente de IA](/pt/guide/connect-ai).

## Locais {#locations}

Países, com os visitantes, a parte e a variação de cada um. Clique em um país para filtrar por ele,
e a página passa a mostrar os estados, províncias ou territórios daquele país. As regiões são
registradas para os 21 países listados em [O que ele coleta](./what-is-analyticstrend.md), onde a
base de localização as nomeia de forma confiável; qualquer outro país mostra só o total. Visitantes
sem país ou região registrados, por serem de antes do registro, por virem de um navegador que não
quis compartilhar a localização ou por terem sido enviados de um servidor, são contados em uma nota
abaixo da tabela.

Acima da tabela, um mapa colore cada país pelos visitantes, em até cinco faixas nomeadas na
legenda, recalculadas para cada período para que um site pequeno e um grande usem todos os tons.
Clique em um país, ou chegue até ele com as setas e aperte Enter, para filtrar por ele; o mapa
passa a mostrar as regiões daquele país, e **← Mundo** volta. Países pequenos demais para desenhar
na escala do mundo, como Singapura, continuam na tabela, e o mapa diz quantos são. As formas vêm do
[Natural Earth](https://www.naturalearthdata.com/), que está em domínio público, e são servidas pelo
AnalyticsTrend: o mapa não faz nenhuma requisição a mais ninguém.

A aba **Idiomas** lista os idiomas em que os navegadores dos seus visitantes pedem as páginas, pelo
nome, como português, com os visitantes, a parte e a variação. Os filtros passam de uma aba para a
outra, e é assim que uma responde à outra: filtre por um país e a aba Idiomas lista o que os
visitantes dele leem; filtre por um idioma e a aba Países mostra no mapa onde ele é lido. Os
idiomas são registrados desde 12 de outubro de 2026, e os visitantes de antes disso, ou cujo
navegador não enviou nenhum, são contados em uma nota abaixo da tabela. As conversões de cada meta
também são detalhadas por idioma.

## Dispositivos {#devices}

Navegadores, sistemas operacionais e tipos de dispositivo, cada um em um relatório próprio. Um
navegador baseado no Chrome, como Brave ou Edge, aparece com o próprio nome quando diz qual é. Quem
usou dois navegadores no período conta nos dois, então as partes podem somar um pouco mais de
100%. Visitantes de antes de os dispositivos serem registrados, e eventos enviados de um servidor,
não têm nenhum e são contados na nota abaixo da tabela.

## Versões {#versions}

Quais versões as pessoas usam, com que rapidez uma nova versão pega, e todos os relatórios para uma
versão, para comparar versões. Veja [Versões](/pt/guide/versions).

## Retenção {#retention}

Dos visitantes ou usuários vistos pela primeira vez em uma semana, quantos voltaram em cada semana
seguinte. Cada linha são os recém-chegados de uma semana e cada coluna as semanas desde então. Um
traço é uma semana que ainda não aconteceu. A retenção precisa de pelo menos uma semana completa de
atividade antes de ter algo para comparar.

Os filtros valem aqui, então a retenção pode ser lida para um país ou um navegador. O período não:
as coortes são contadas pela semana da primeira visita de cada visitante.
