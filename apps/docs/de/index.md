---
description: "Dokumentation von AnalyticsTrend: Installationsanleitungen für Websites, Browsererweiterungen und Apps, SDK-Referenz sowie Ereignisse, Ziele und Funnels."
layout: home

hero:
  name: AnalyticsTrend
  text: Produktanalyse ohne Cookie-Banner.
  tagline: >
    Datenschutzfreundliche Produktanalyse für Websites, Browsererweiterungen sowie mobile,
    Desktop- und Server-Apps. Ereignisse, Ziele, Funnels, Pfade und Bindung, ohne etwas darüber
    zu erfassen, wer jemand ist, und ohne zur Laufzeit etwas nachzuladen, das ein Store
    beanstanden könnte.
  actions:
    - theme: brand
      text: Loslegen
      link: /de/guide/what-is-analyticstrend
    - theme: alt
      text: Auf einer Website
      link: /de/guide/install-web
    - theme: alt
      text: In einer Browsererweiterung
      link: /de/guide/install-chrome
    - theme: alt
      text: Mobile, Desktop- und Server-Apps
      link: /de/guide/install-app
    - theme: alt
      text: Live-Demo
      link: https://analyticstrend.com/de/demo

# Each card has an icon, drawn in the theme's colours by home.css. The icons are decoration: the title beside each says it.
features:
  - title: Nativ für Manifest V3, Chrome und Firefox
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 6v5c0 4.5 3 8.3 7 9.5 4-1.2 7-5 7-9.5V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></svg>'
    details: >
      Kein Remote-Code: In einer Erweiterung ist das SDK ein Paket, das Sie mitbündeln, und eine
      Website kann eine einzige festgelegte Datei laden, deren Integritäts-Hash der Browser
      prüft. Ereignisse werden gespeichert, bevor sie gesendet werden, sodass ein mitten im
      Senden angehaltener Service Worker nichts verliert.
    link: /de/guide/store-policy
    linkText: Store-Richtlinien
  - title: Ein Script-Tag, für jede Website
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 8-4 4 4 4M16 8l4 4-4 4M14 5l-4 14"/></svg>'
    details: >
      WordPress, Squarespace oder reines HTML: ein Tag im Head, von jsDelivr, auf eine
      Version festgelegt. Es zählt Seitenaufrufe von selbst, Single-Page-Apps eingeschlossen.
    link: /de/guide/install-web#without-a-build-step
    linkText: Das Tag einfügen
  - title: Fragen Sie Ihren KI-Assistenten
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3v4M15 3v4M6 7h12v4a6 6 0 0 1-12 0V7ZM12 17v4"/></svg>'
    details: >
      Verbinden Sie einen KI-Client per MCP mit einem Token, das ein Admin erlaubt, fragen Sie
      ihn nach Ihren Zahlen und lassen Sie ihn Projekte anlegen sowie Ziele und Funnels einrichten.
      Nur Summen, nie Rohereignisse.
    link: /de/guide/connect-ai
    linkText: Einen KI-Assistenten verbinden
  - title: Ihre eigenen Ereignisse, in einer Zeile
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 3 5 14h6l-1 7 8-11h-6l1-7Z"/></svg>'
    details: >
      Eine Registrierung, ein gespeichertes Rezept, ein fehlgeschlagener Export: Benennen Sie,
      was passiert ist, fügen Sie ein oder zwei Eigenschaften zum Gruppieren hinzu, und es
      erscheint bei den neuesten Ereignissen, sobald es ankommt.
    link: /de/guide/events
    linkText: Ein Ereignis erfassen
  - title: Ziele
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01"/></svg>'
    details: >
      Ein Ereignis, ein Ereignis mit einer Eigenschaft oder eine Seite, gezählt als Conversions,
      mit der Rate nach Quelle, Verweis, Einstiegsseite, Land und Gerät.
    link: /de/guide/goals
    linkText: Ein Ziel festlegen
  - title: Funnels
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16l-6 7v6l-4 2v-8L4 5Z"/></svg>'
    details: >
      Zwei bis acht Ziele der Reihe nach, innerhalb einer Stunde, eines Tages oder einer Woche,
      und wie viele Besucher bei jedem Schritt weitergemacht haben. Nur Summen, nie wer.
    link: /de/guide/funnels
    linkText: Einen Funnel bauen
  - title: Pfade
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h14l-3-3M20 16H6l3 3"/></svg>'
    details: >
      Was Menschen nacheinander tun, vom Beginn eines Besuchs an, nach einem Schritt oder davor,
      gezeichnet als Fluss, dem Sie Schritt für Schritt folgen können. Nur Summen, nie wer.
    link: /de/guide/journeys
    linkText: Pfade lesen
  - title: Woher die Besucher kamen
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>'
    details: >
      Suche, soziale Netzwerke, E-Mail, markierte Kampagnen und KI-Assistenten als Kanäle, die
      verweisenden Websites mit Namen und die Seiten, auf denen die Besucher landeten.
    link: /de/guide/reports#sources
    linkText: Quellen und Verweise
  - title: Bindung nach Kohorte
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/></svg>'
    details: >
      Besucher gruppiert nach der Woche, in der sie zum ersten Mal kamen, damit Sie sehen, ob
      eine Version verändert hat, wer wiederkommt.
    link: /de/guide/reports#retention
    linkText: Bindung lesen
  - title: Länder und Geräte
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z"/></svg>'
    details: >
      Länder auf einer Karte, mit Regionen in 21 von ihnen, die Sprachen, die Menschen lesen, und
      Browser mit Namen, Betriebssysteme und Gerätetypen.
    link: /de/guide/reports#locations
    linkText: Standorte und Geräte
  - title: Ihre Daten, als CSV
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>'
    details: >
      Jede Berichtstabelle lässt sich als Tabelle herunterladen. Ein Admin kann auch die
      Rohereignisse herunterladen, wobei die Kennung jedes Besuchers durch ein Token ersetzt
      ist, das nur innerhalb dieser Datei übereinstimmt.
    link: /de/guide/reports#exporting
    linkText: Exportieren
  - title: Niemand identifiziert, von Grund auf
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'
    details: >
      Standardmäßig speichert eine Website nichts auf dem Gerät: Besucher werden über einen Hash
      gezählt, dessen Geheimnis jeden Tag gelöscht wird. Schalten Sie die Speicherung ein, für
      eine zufällige Kennung nur für Ihr Projekt. Keine Cookies, kein dauerhaftes
      Fingerprinting, und IP-Adressen werden nach dem Nachschlagen der Region verworfen.
    link: /de/guide/what-is-analyticstrend#what-it-collects
    linkText: Was es erfasst
source: 92d056ebd560060a
---
