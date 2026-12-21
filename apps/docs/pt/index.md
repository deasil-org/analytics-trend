---
description: "Documentação do AnalyticsTrend: guias de instalação para sites, extensões de navegador e aplicativos, referência dos SDKs, eventos, metas e funis."
layout: home

hero:
  name: AnalyticsTrend
  text: Análise de produto sem banner de cookies.
  tagline: >
    Análise de produto focada em privacidade para sites, extensões de navegador e aplicativos
    móveis, de desktop e de servidor. Eventos, metas, funis, jornadas e retenção, sem coletar
    nada sobre quem as pessoas são e sem carregar nada em tempo de execução que uma loja possa
    recusar.
  actions:
    - theme: brand
      text: Começar
      link: /pt/guide/what-is-analyticstrend
    - theme: alt
      text: Em um site
      link: /pt/guide/install-web
    - theme: alt
      text: Em uma extensão de navegador
      link: /pt/guide/install-chrome
    - theme: alt
      text: Aplicativos móveis, de desktop e de servidor
      link: /pt/guide/install-app
    - theme: alt
      text: Demonstração ao vivo
      link: https://analyticstrend.com/pt/demo

# Each card has an icon, drawn in the theme's colours by home.css. The icons are decoration: the title beside each says it.
features:
  - title: Nativo do Manifest V3, Chrome e Firefox
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 6v5c0 4.5 3 8.3 7 9.5 4-1.2 7-5 7-9.5V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></svg>'
    details: >
      Nenhum código remoto: em uma extensão, o SDK é um pacote que você inclui no build, e um
      site pode carregar um único arquivo fixado cujo hash de integridade o navegador confere.
      Os eventos são guardados antes de serem enviados, então um service worker suspenso no meio
      do envio não perde nada.
    link: /pt/guide/store-policy
    linkText: Políticas das lojas
  - title: Uma tag script, para qualquer site
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 8-4 4 4 4M16 8l4 4-4 4M14 5l-4 14"/></svg>'
    details: >
      WordPress, Squarespace ou HTML puro: uma tag no head, do jsDelivr, fixada em uma
      versão. Ela conta as visualizações de página sozinha, aplicações de página única
      incluídas.
    link: /pt/guide/install-web#without-a-build-step
    linkText: Adicionar a tag
  - title: Pergunte ao seu assistente de IA
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3v4M15 3v4M6 7h12v4a6 6 0 0 1-12 0V7ZM12 17v4"/></svg>'
    details: >
      Conecte um cliente de IA por MCP com um token que um Admin permita, pergunte sobre seus
      números e deixe que ele crie projetos e configure metas e funis. Só totais, nunca eventos
      brutos.
    link: /pt/guide/connect-ai
    linkText: Conectar um assistente de IA
  - title: Seus próprios eventos, em uma linha
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 3 5 14h6l-1 7 8-11h-6l1-7Z"/></svg>'
    details: >
      Um cadastro, uma receita salva, uma exportação que falhou: dê nome ao que aconteceu,
      acrescente uma ou duas propriedades para agrupar e ele aparece entre os últimos eventos
      assim que chega.
    link: /pt/guide/events
    linkText: Registrar um evento
  - title: Metas
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01"/></svg>'
    details: >
      Um evento, um evento com uma propriedade ou uma página, contado como conversões, com sua
      taxa por origem, referência, página de entrada, país e dispositivo.
    link: /pt/guide/goals
    linkText: Definir uma meta
  - title: Funis
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16l-6 7v6l-4 2v-8L4 5Z"/></svg>'
    details: >
      De duas a oito metas em ordem, em uma hora, um dia ou uma semana, e quantos visitantes
      continuaram em cada etapa. Só totais, nunca quem.
    link: /pt/guide/funnels
    linkText: Montar um funil
  - title: Jornadas
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h14l-3-3M20 16H6l3 3"/></svg>'
    details: >
      O que as pessoas fazem em sequência, do início de uma visita, depois de uma etapa ou antes
      dela, desenhado como um fluxo que você acompanha etapa por etapa. Só totais, nunca quem.
    link: /pt/guide/journeys
    linkText: Ler as jornadas
  - title: De onde vieram os visitantes
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>'
    details: >
      Busca, redes sociais, e-mail, campanhas marcadas e assistentes de IA como canais, os sites
      que enviaram visitantes, pelo nome, e as páginas em que eles chegaram.
    link: /pt/guide/reports#sources
    linkText: Origens e referências
  - title: Retenção por coorte
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/></svg>'
    details: >
      Os visitantes agrupados pela semana em que vieram pela primeira vez, para você ver se uma
      versão mudou quem voltou.
    link: /pt/guide/reports#retention
    linkText: Ler a retenção
  - title: Países e dispositivos
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z"/></svg>'
    details: >
      Os países em um mapa, com regiões em 21 deles, os idiomas que as pessoas leem, e os
      navegadores pelo nome, os sistemas operacionais e os tipos de dispositivo.
    link: /pt/guide/reports#locations
    linkText: Locais e dispositivos
  - title: Seus dados, em CSV
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>'
    details: >
      Toda tabela de relatório é baixada como planilha. Um Admin também pode baixar os eventos
      brutos, com o identificador de cada visitante trocado por um token que só vale dentro
      daquele arquivo.
    link: /pt/guide/reports#exporting
    linkText: Exportar
  - title: Ninguém identificado, por construção
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'
    details: >
      Por padrão, um site não guarda nada no dispositivo: os visitantes são contados por um hash
      cujo segredo é apagado todo dia. Ative o armazenamento para um identificador aleatório
      restrito ao seu projeto. Sem cookies, sem impressão digital duradoura, e os endereços IP
      são descartados depois da consulta da região.
    link: /pt/guide/what-is-analyticstrend#what-it-collects
    linkText: O que ele coleta
source: 92d056ebd560060a
---
