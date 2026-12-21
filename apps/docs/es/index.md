---
description: "Documentación de AnalyticsTrend: guías de instalación para sitios web, extensiones de navegador y aplicaciones, referencia de los SDK, eventos, objetivos y embudos."
layout: home

hero:
  name: AnalyticsTrend
  text: Analítica de producto sin banner de cookies.
  tagline: >
    Analítica de producto centrada en la privacidad para sitios web, extensiones de navegador y
    aplicaciones móviles, de escritorio y de servidor. Eventos, objetivos, embudos, recorridos y
    retención, sin recopilar nada sobre quién es la gente y sin cargar nada en tiempo de
    ejecución que una tienda pueda objetar.
  actions:
    - theme: brand
      text: Empezar
      link: /es/guide/what-is-analyticstrend
    - theme: alt
      text: En un sitio web
      link: /es/guide/install-web
    - theme: alt
      text: En una extensión de navegador
      link: /es/guide/install-chrome
    - theme: alt
      text: Aplicaciones móviles, de escritorio y de servidor
      link: /es/guide/install-app
    - theme: alt
      text: Demo en vivo
      link: https://analyticstrend.com/es/demo

# Each card has an icon, drawn in the theme's colours by home.css. The icons are decoration: the title beside each says it.
features:
  - title: Nativo de Manifest V3, Chrome y Firefox
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 6v5c0 4.5 3 8.3 7 9.5 4-1.2 7-5 7-9.5V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></svg>'
    details: >
      Sin código remoto: en una extensión, el SDK es un paquete que incluyes, y un sitio web
      puede cargar un único archivo fijado cuyo hash de integridad comprueba el navegador. Los
      eventos se guardan antes de enviarse, así que un service worker suspendido a mitad de
      envío no pierde nada.
    link: /es/guide/store-policy
    linkText: Políticas de las tiendas
  - title: Una etiqueta script, para cualquier sitio web
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 8-4 4 4 4M16 8l4 4-4 4M14 5l-4 14"/></svg>'
    details: >
      WordPress, Squarespace o HTML simple: una etiqueta en el head, desde jsDelivr,
      fijada a una versión. Cuenta las vistas de página por sí sola, aplicaciones de una sola
      página incluidas.
    link: /es/guide/install-web#without-a-build-step
    linkText: Añadir la etiqueta
  - title: Pregunta a tu asistente de IA
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3v4M15 3v4M6 7h12v4a6 6 0 0 1-12 0V7ZM12 17v4"/></svg>'
    details: >
      Conecta un cliente de IA por MCP con un token que permita un Admin, pregúntale por tus
      cifras y deja que cree proyectos y configure objetivos y embudos. Solo totales, nunca eventos
      en bruto.
    link: /es/guide/connect-ai
    linkText: Conectar un asistente de IA
  - title: Tus propios eventos, en una línea
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 3 5 14h6l-1 7 8-11h-6l1-7Z"/></svg>'
    details: >
      Un registro, una receta guardada, una exportación que falló: nombra lo que pasó, añade una
      o dos propiedades para agruparlo y aparece entre los últimos eventos en cuanto llega.
    link: /es/guide/events
    linkText: Registrar un evento
  - title: Objetivos
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01"/></svg>'
    details: >
      Un evento, un evento con una propiedad o una página, contado como conversiones, con su
      tasa por fuente, referencia, página de entrada, país y dispositivo.
    link: /es/guide/goals
    linkText: Definir un objetivo
  - title: Embudos
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16l-6 7v6l-4 2v-8L4 5Z"/></svg>'
    details: >
      De dos a ocho objetivos en orden, en una hora, un día o una semana, y cuántos visitantes
      siguieron en cada paso. Solo totales, nunca quién.
    link: /es/guide/funnels
    linkText: Crear un embudo
  - title: Recorridos
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h14l-3-3M20 16H6l3 3"/></svg>'
    details: >
      Lo que hace la gente en secuencia, desde el inicio de una visita, después de un paso o
      antes de él, dibujado como un flujo que puedes seguir paso a paso. Solo totales, nunca
      quién.
    link: /es/guide/journeys
    linkText: Leer los recorridos
  - title: De dónde vinieron los visitantes
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>'
    details: >
      Búsqueda, redes sociales, correo, campañas etiquetadas y asistentes de IA como canales,
      los sitios que enviaron visitantes, por su nombre, y las páginas a las que llegaron.
    link: /es/guide/reports#sources
    linkText: Fuentes y referencias
  - title: Retención por cohorte
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/></svg>'
    details: >
      Los visitantes agrupados por la semana en que llegaron por primera vez, para ver si una
      versión cambió quién volvió.
    link: /es/guide/reports#retention
    linkText: Leer la retención
  - title: Países y dispositivos
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z"/></svg>'
    details: >
      Los países en un mapa, con regiones en 21 de ellos, los idiomas que lee la gente y los
      navegadores por su nombre, los sistemas operativos y los tipos de dispositivo.
    link: /es/guide/reports#locations
    linkText: Ubicaciones y dispositivos
  - title: Tus datos, en CSV
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>'
    details: >
      Cada tabla de informe se descarga como hoja de cálculo. Un Admin también puede descargar
      los eventos en bruto, con el identificador de cada visitante sustituido por un token que
      solo coincide dentro de ese archivo.
    link: /es/guide/reports#exporting
    linkText: Exportar
  - title: Nadie identificado, por diseño
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'
    details: >
      Por defecto, un sitio web no guarda nada en el dispositivo: los visitantes se cuentan por
      un hash cuyo secreto se borra cada día. Activa el almacenamiento para un identificador
      aleatorio limitado a tu proyecto. Sin cookies, sin huella duradera, y las direcciones IP
      se descartan tras buscar la región.
    link: /es/guide/what-is-analyticstrend#what-it-collects
    linkText: Lo que recopila
source: 92d056ebd560060a
---
