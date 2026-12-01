---
description: Quais versões do seu aplicativo ou extensão as pessoas usam, com que rapidez uma nova versão pega, e todos os relatórios para uma versão, para comparar versões.
source: 290838ee5595b2be
---

# Versões

Versões responde a três perguntas sobre as suas versões: quais versões as pessoas usam, com que
rapidez uma nova substitui as antigas, e se uma versão mudou o que as pessoas fazem. Ela fica no
menu depois de Dispositivos para todo aplicativo e extensão de navegador, e para um site assim que
ele envia uma versão.

Uma versão é o que o seu produto envia como `appVersion`, guardado exatamente como enviado: `2.4.0`
e `v2.4.0` são duas versões. Cada dia de usuário guarda a versão do último evento daquele dia, então
alguém que atualiza na hora do almoço conta na versão nova a partir daí.

## Lendo a adoção {#reading-adoption}

O gráfico mostra, para cada dia, como os usuários daquele dia se dividem entre as versões, como
partes que somam 100%. Cada usuário conta uma vez por dia, na última versão que usou naquele dia;
em períodos mais longos, uma vez por semana ou por mês. As cinco versões com mais usuários no
período ganham uma linha cada, a mais recente primeiro, e todo o resto vira uma única linha
tracejada **Outras versões**.

Uma versão saudável sobe de alguns pontos percentuais no primeiro dia para a maioria dos seus
usuários em uma ou duas semanas, enquanto a versão anterior vai caindo. Uma linha que trava
significa que as pessoas não estão atualizando: uma revisão da loja de aplicativos ainda pendente,
uma atualização automática desligada ou um build que só alguns dispositivos conseguem instalar.

A tabela abaixo conta os usuários por versão no período inteiro, com a variação em relação ao
período anterior. Quem atualizou durante o período conta em cada versão que usou, então as linhas
podem somar mais do que os seus usuários. Escolha uma meta acima da tabela para ver quantas pessoas
em cada versão a alcançaram.

## A versão mais recente {#the-newest-version}

A versão vista pela primeira vez mais tarde é marcada como **Mais recente**, na tabela, no gráfico
e no painel Versões da visão geral. Strings de versão nunca são comparadas como números, porque cada
produto numera do seu jeito (`2.10`, `2026.10.1`, um número de build), mas o dia em que uma versão
apareceu pela primeira vez vale para todas. Quando duas apareceram no mesmo dia, a que tem mais
usuários é a mais recente.

## Comparando versões {#comparing-releases}

Cada linha da tabela é um filtro. Escolha `2.4.0`, e todo relatório mostra só as pessoas naquela
versão: Eventos, Metas, Funis, Jornadas, Retenção, Locais e Dispositivos. Para ver se uma versão
aumentou `sync_failed`, abra Eventos filtrado pela versão nova e depois pela anterior, no mesmo
período. O filtro aparece como `version:2.4.0` no endereço, então uma comparação pode ser salva nos
favoritos ou compartilhada com a sua equipe.

Assistentes de IA podem fazer o mesmo por MCP: `get_breakdown` com `by: "version"` nomeia a versão
mais recente, e `version:2.4.0` funciona nos filtros de toda ferramenta.

## Pré-lançamentos {#pre-releases}

Uma beta ou uma release candidate é uma versão como qualquer outra: envie `2.5.0-beta.1` dos seus
builds beta e os testadores dela aparecem em linha própria, ao lado da produção. Filtre por ela para
ver o que fazem antes de todo mundo recebê-la.

Builds de desenvolvimento e de homologação ficam melhor totalmente fora dos seus números, em um
projeto próprio: veja
[Produção, homologação e desenvolvimento](/pt/guide/projects#production-staging-and-development).

## Nenhuma versão registrada {#no-version-recorded}

Os usuários cujo aplicativo não enviou nenhuma versão são contados à parte, abaixo da tabela, como
sem versão registrada. O mesmo vale para usuários de antes de as versões serem guardadas: um projeto
tem versões dos 90 dias anteriores à chegada do relatório Versões, e daí em diante.

## Enviando uma versão {#sending-a-version}

- **Uma extensão de navegador** envia sozinha a `version` do manifesto, a partir do
  `@analyticstrend/extension` 0.6.0. Passe `appVersion` para [`initBackground`](/pt/guide/install-chrome)
  para enviar outra coisa.
- **Um site** feito com o [SDK web](/pt/guide/install-web) passa `appVersion` para `init` se tiver
  versões que valham a pena diferenciar, como os deploys de uma aplicação de página única.
- **Um aplicativo** envia `appVersion` em todo lote, como fazem o [guia de aplicativos](/pt/guide/install-app)
  e os exemplos dele. Veja a [API do coletor](/pt/reference/collector-api) para o campo.
