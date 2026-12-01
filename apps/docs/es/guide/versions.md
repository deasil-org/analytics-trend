---
description: Qué versiones de tu aplicación o extensión usa la gente, con qué rapidez se impone una nueva versión, y cada informe para una versión, para comparar versiones.
source: 290838ee5595b2be
---

# Versiones

Versiones responde a tres preguntas sobre tus versiones: qué versiones usa la gente, con qué
rapidez una nueva sustituye a las anteriores, y si una versión cambió lo que hace la gente. Está en
el menú después de Dispositivos para cada aplicación y extensión de navegador, y para un sitio web
en cuanto ha enviado una versión.

Una versión es lo que tu producto envía como `appVersion`, guardado exactamente como se envió:
`2.4.0` y `v2.4.0` son dos versiones. Cada día de usuario conserva la versión del último evento de
ese día, así que alguien que actualiza a mediodía cuenta en la nueva versión desde entonces.

## Leer la adopción {#reading-adoption}

El gráfico muestra, para cada día, cómo se reparten los usuarios de ese día entre versiones, como
partes que suman el 100 %. Cada usuario cuenta una vez al día, en la última versión que usó ese día;
en periodos más largos, una vez por semana o por mes. Las cinco versiones con más usuarios en el
periodo tienen una línea cada una, la más reciente primero, y todo lo demás es una sola línea
discontinua **Otras versiones**.

Una versión sana pasa de un pequeño porcentaje el primer día a la mayoría de tus usuarios en una o
dos semanas, mientras la versión anterior va cayendo. Una línea que se estanca significa que la
gente no actualiza: una revisión de la tienda de aplicaciones aún pendiente, una actualización
automática desactivada o una compilación que solo pueden instalar algunos dispositivos.

La tabla de abajo cuenta los usuarios por versión en todo el periodo, con el cambio respecto al
periodo anterior. Quien actualizó durante el periodo cuenta en cada versión que usó, así que las
filas pueden sumar más que tus usuarios. Elige un objetivo encima de la tabla para ver cuántas
personas en cada versión lo alcanzaron.

## La versión más reciente {#the-newest-version}

La versión vista por primera vez más tarde aparece marcada como **Más reciente**, en la tabla, el
gráfico y el panel Versiones del resumen. Las cadenas de versión nunca se comparan como números,
porque cada producto las numera a su manera (`2.10`, `2026.10.1`, un número de compilación), pero
el día en que apareció una versión por primera vez vale para todas. Cuando dos aparecieron el mismo
día, la que tiene más usuarios es la más reciente.

## Comparar versiones {#comparing-releases}

Cada fila de la tabla es un filtro. Elige `2.4.0` y cada informe muestra solo a las personas en esa
versión: Eventos, Objetivos, Embudos, Recorridos, Retención, Ubicaciones y Dispositivos. Para ver si
una versión hizo subir `sync_failed`, abre Eventos filtrado por la versión nueva y luego por la
anterior, en el mismo periodo. El filtro se lee como `version:2.4.0` en la dirección, así que una
comparación se puede guardar en marcadores o compartir con tu equipo.

Los asistentes de IA pueden hacer lo mismo por MCP: `get_breakdown` con `by: "version"` nombra la
versión más reciente, y `version:2.4.0` funciona en los filtros de todas las herramientas.

## Versiones preliminares {#pre-releases}

Una beta o una release candidate es una versión como cualquier otra: envía `2.5.0-beta.1` desde tus
compilaciones beta y sus testers aparecen en su propia línea y fila, junto a producción. Filtra por
ella para ver qué hacen antes de que la tengan todos.

Las compilaciones de desarrollo y de preproducción es mejor mantenerlas totalmente fuera de tus
cifras, en un proyecto propio: consulta
[Producción, preproducción y desarrollo](/es/guide/projects#production-staging-and-development).

## Sin versión registrada {#no-version-recorded}

Los usuarios cuya aplicación no envió ninguna versión se cuentan aparte, bajo la tabla, como sin
versión registrada. Lo mismo ocurre con los usuarios de antes de que se guardaran las versiones: un
proyecto tiene versiones de los 90 días anteriores a la llegada del informe Versiones, y desde
entonces.

## Enviar una versión {#sending-a-version}

- **Una extensión de navegador** envía la `version` de su manifiesto por sí sola, desde
  `@analyticstrend/extension` 0.6.0. Pasa `appVersion` a [`initBackground`](/es/guide/install-chrome)
  para enviar otra cosa.
- **Un sitio web** construido con el [SDK web](/es/guide/install-web) pasa `appVersion` a `init` si
  tiene versiones que merezca la pena distinguir, como los despliegues de una aplicación de una
  sola página.
- **Una aplicación** envía `appVersion` en cada lote, como hacen la [guía de aplicaciones](/es/guide/install-app)
  y sus ejemplos. Consulta la [API del recolector](/es/reference/collector-api) para el campo.
