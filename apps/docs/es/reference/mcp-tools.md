---
description: Cada herramienta que ofrece el servidor MCP de AnalyticsTrend, las entradas que admite cada una y lo que devuelve cada una.
source: 4944c754e6f891f3
---

# Herramientas MCP

Las herramientas que encuentra un cliente de IA en `https://analyticstrend.com/mcp`. Cómo
configurar uno está en [Conectar un asistente de IA](/es/guide/connect-ai).

Cada herramienta responde con el mismo JSON que lee el informe del panel, como contenido
estructurado y como texto. Un error responde con el propio mensaje del panel, como «Un proyecto
puede tener como máximo 10 embudos.». Todos los tokens listan todas las herramientas; las que hacen
cambios rechazan un token que solo puede leer. Ninguna herramienta elimina nada.

## El enlace de cada respuesta {#link}

Cada respuesta tiene un `link`, la dirección de la página del panel que muestra las mismas
cifras, abierta en el mismo estado: el mismo intervalo, los mismos filtros, el mismo objetivo y el
mismo desglose. En el contenido estructurado es un campo `link`, y el texto termina con
«Open in the dashboard:» y la dirección. `list_projects` enlaza a la página Proyectos, y cada
proyecto de la lista a su resumen. Un proyecto que crea enlaza a su página de instalación, un
objetivo que crea o cambia a la página Objetivos, y un embudo a su embudo. `search_docs` responde
con la documentación y no con cifras, así que cada uno de sus resultados lleva su propio `link`, a
la sección que cita. Su asistente puede ofrecer el enlace junto con las cifras, para que usted pueda
comprobarlas.

## Entradas comunes {#common-inputs}

| Entrada | Significado |
| --- | --- |
| `projectId` | Un proyecto que ves en la cuenta del token, de `list_projects` |
| `range` | `"7"`, `"30"`, `"90"`, `"365"` o `"all"` días; `"30"` si se omite |
| `from`, `to` | Un periodo por su primer y su último día, `YYYY-MM-DD`, en lugar de `range` |
| `filters` | Una lista de `dimension:value`, como `country:CA`. Dimensiones: `country`, `region`, `browser`, `os`, `device`, `language`, `channel`, `source`, `medium`, `campaign`, `content`, `term`, `entry`, `referrer` |

## `list_projects` {#list-projects}

No admite nada. Devuelve tu rol en la cuenta del token y los proyectos que ves en ella, cada uno con `id`, `name` y
`kind` (`web`, `extension` o `app`).

## `get_overview` {#get-overview}

Admite `projectId`, `range` o `from` y `to`, y `filters`. Devuelve las cifras principales:
visitantes o usuarios, eventos, visitantes nuevos (instalaciones, en una extensión),
desinstalaciones, visitantes por día, los eventos más frecuentes, países y dispositivos. En un
sitio web, `visits` tiene `current` y `previous` (visits, bounces, bounceRate, averageSeconds, null
donde no se pudo contar nada) y `from`, el día desde el que se cuentan las visitas cuando corta el
periodo.

## `get_breakdown` {#get-breakdown}

Admite las entradas comunes, `by` y, opcionalmente, `goalId`.

- `by`: `pages`, `entry_pages`, `channel`, `source`, `medium`, `campaign`, `content`, `term`,
  `referrer`, `screens`,
  `first_screens`, `country`, `region`, `browser`, `os`, `device`, `language` o `version`.
  `region` necesita un filtro `country:`. Los seis primeros son solo para sitios web, y `screens` y
  `first_screens` solo para aplicaciones. Por `version`, la respuesta también nombra la `newest`:
  la versión vista por primera vez más tarde.
- `goalId`: un objetivo de `list_goals`, que añade a cada fila sus conversiones y su tasa de
  conversión.

Devuelve cada fila con sus visitantes y sus visitantes anteriores, y el resto agrupado. En un sitio
web por `channel`, `source`, `medium`, `campaign`, `content`, `term`, `referrer` o `entry_pages`,
cada fila tiene además
`visits` (visits, bounces, bounceRate, averageSeconds; los tres últimos null por debajo de 5
visitas), con `visitsFrom` junto a las filas.

## `get_events` {#get-events}

Admite las entradas comunes. Devuelve cada nombre de evento recibido en el periodo, con su
recuento, su proporción y su recuento anterior.

## `get_goals` {#get-goals}

Admite las entradas comunes. Devuelve cada objetivo con sus conversiones, consecuciones, tasa de
conversión y conversiones anteriores. Un objetivo que aún se está contando desde los últimos 90
días lo indica.

## `list_goals` {#list-goals}

Admite `projectId`. Devuelve el `id`, el `name` y la regla de cada objetivo: `kind` (`event` o
`page`), `eventName`, `propertyKey`, `propertyValue` o `path`.

## `list_funnels` {#list-funnels}

Admite `projectId`. Devuelve el `id`, el `name`, los `goalIds` en orden y la `window` de cada
embudo.

## `get_funnel` {#get-funnel}

Admite las entradas comunes y `funnelId`. Devuelve los visitantes de cada paso: los que lo
alcanzaron después del paso anterior, dentro de la ventana del primero. Un paso al que llegaron
menos de 5 visitantes es `withheld`, sin recuento. Los embudos cubren como mucho los últimos 90
días, y la respuesta dice desde cuándo.

## `get_journeys` {#get-journeys}

Admite las entradas comunes, `mode` (`entry`, `after` o `before`, `entry` por defecto) y, para
`after` y `before`, un `step` (una ruta de página o un nombre de evento) o un `goalId`.
Opcionalmente `through`, los pasos elegidos columna a columna para acotar los que siguen (una
cadena vacía salta una columna), `pagesOnly` para un sitio web, `screensOnly` para una aplicación,
`depth` (de 3 a 8 columnas, 5 por defecto), `rows` (de 3 a 10 pasos por columna antes de Otros, 6
por defecto) y `hide` (hasta 20 pasos que quitar de cada visita, para que el paso siguiente suba).
Devuelve las columnas, cada una con sus pasos principales, Otros y cuántas visitas terminaron allí,
y los movimientos entre columnas. Una visita termina tras 30 minutos sin nada; todo lo que
alcanzaron menos de 5 visitas es `withheld`. Los recorridos cubren como mucho los últimos 90 días,
y la respuesta dice desde cuándo.

## `get_retention` {#get-retention}

Admite `projectId` y `filters`. Devuelve las cohortes semanales: de los visitantes vistos por
primera vez cada semana, cuántos volvieron en cada semana posterior.

## `create_project` {#create-project}

Necesita un token que pueda hacer cambios, y un miembro de Escritura o Admin. Admite `name` (de 1 a
80 caracteres) y `kind` (`web`, `extension` o `app`). Devuelve el `id`, el `name`, el `kind`, la
`writeKey` y el `createdAt` del proyecto nuevo, en la cuenta del token. La clave de escritura es
[pública por diseño](/es/guide/projects#the-write-key): solo puede enviar eventos. Consulta
[los proyectos](/es/guide/projects).

## `create_goal` {#create-goal}

Necesita un token que pueda hacer cambios, y un miembro de Escritura o Admin. Admite
`projectId`, `name`, `kind` y la regla:

- un evento: `eventName`, y opcionalmente `propertyKey` y `propertyValue`, y para los ingresos
  `revenueKey` y `revenueCurrency`, como `amount` y `USD`;
- una página: `path`, como `/thank-you`, o `/recipes/*` para cada página bajo ella.
- una pantalla, en una aplicación: `screen`, como `Settings`, o `Settings*` para cada pantalla cuyo
  nombre empiece así.

Devuelve el objetivo nuevo. Se cuenta desde los últimos 90 días de eventos. Consulta
[los objetivos](/es/guide/goals) para ver ejemplos.

## `update_goal` {#update-goal}

Como `create_goal`, con el `goalId` del objetivo. Una regla nueva reinicia el historial del
objetivo desde los últimos 90 días; un nombre nuevo por sí solo lo conserva.

## `create_funnel` {#create-funnel}

Necesita un token que pueda hacer cambios, y un miembro de Escritura o Admin. Admite
`projectId`, `name`, `goalIds` (de 2 a 8 objetivos distintos, en orden) y `window` (`1h`, `1d` o
`7d`). Devuelve el embudo nuevo. Un proyecto tiene como máximo 10. Consulta
[los embudos](/es/guide/funnels).

## `update_funnel` {#update-funnel}

Como `create_funnel`, con el `funnelId` del embudo.

## `describe_project` {#describe-project}

Recibe `projectId`. Devuelve qué datos tiene el proyecto, para que puedas pedirlos por su nombre:
el `name` del proyecto, su `kind`, el `firstDay` con datos y `eventsHeldFrom`, el día desde el que
se conservan los eventos individuales (los últimos 90 días). Después, cada nombre de evento con su
`count` y el día `lastSeen`, y las claves de propiedades que lleva, cada una con su `count` de
eventos. Una clave solo se nombra si al menos 5 visitantes distintos la enviaron en ese evento; `moreKeys` cuenta las demás, sin nombrarlas. Para una propiedad personalizada, los valores que enviaron al menos 5 visitantes
distintos se dan con su recuento, que es el número de eventos que llevaban el valor (el umbral de 5 es de visitantes distintos): los 20 más comunes como máximo, cada uno cortado a 200
caracteres, y `moreValues` indica cuántos otros valores hay, sin nombrarlos. Un `null` de JSON es un valor como cualquier otro, y se nombra `null` solo si lo enviaron 5 visitantes distintos. Un valor que enviaron
menos de 5 visitantes nunca se nombra ni se cuenta por separado, así que mientras algún valor de una clave esté retenido, se omite el `count` de la clave. Las propiedades reservadas (las
que empiezan por `$`) se listan solo por su clave; no están sujetas al umbral de las claves, así que una clave reservada se lista aunque la hayan enviado pocos visitantes. Devuelve también la `rule` de cada objetivo, los
`steps` y la `window` de cada embudo, y los valores de `by` y los `filters` que se aplican al tipo
del proyecto, que `get_breakdown` puede usar.

## `search_docs` {#search-docs}

Recibe `query` (de 1 a 200 caracteres) y, opcionalmente, `language` (`en`, `fr`, `es`, `pt` o
`de`), que es el idioma de su inicio de sesión si se omite. Busca en las guías y la referencia de
AnalyticsTrend cómo instalar, enviar eventos, definir objetivos y embudos, y conectarse. Devuelve
las 5 mejores secciones, cada una con su `title`, su `heading`, su `link` (a ese encabezado, en la
documentación de ese idioma) y su `text`. Cuando el idioma tiene menos de 5, el inglés completa el
resto.

## `check_install` {#check-install}

Acepta `projectId` y `minutes` (de 1 a 60, 5 por defecto). Devuelve si llegó algún evento en esa
ventana, la hora del más reciente y cada nombre de evento con su recuento, y nada más: ni
propiedades ni identificadores. Un evento cuenta por el momento en que AnalyticsTrend lo recibió,
así que el reloj erróneo de un dispositivo no lo oculta. Sirve para comprobar un seguimiento que
acabas de añadir. Cuando no llegó nada, `installGuide` enlaza con la guía de instalación del tipo
de proyecto, en tu idioma.
