---
description: "Referencia de @analyticstrend/web: init, la etiqueta script, lo que se captura automáticamente, enlaces y formularios, aplicaciones de una página y Global Privacy Control."
source: 63497657ee244676
---

# Referencia del SDK web

`@analyticstrend/web`. Para sitios web corrientes.

Unos 4 KB comprimido con gzip como etiqueta script; `init` y `track` ocupan menos de 4 KB cuando
tu empaquetador los incluye.

## `init(options)` {#init-options}

Llámalo una vez por carga de página. Devuelve un cliente.

```js
const analytics = init({ writeKey: "wk_..." });
```

| Opción | Tipo | Por defecto | Notas |
| --- | --- | --- | --- |
| `writeKey` | `string` | obligatoria | En la pantalla Ajustes de tu panel. Pública por diseño. |
| `endpoint` | `string` | `https://analyticstrend.com` | Un recolector distinto del de AnalyticsTrend. |
| `appVersion` | `string` | ninguno | La versión de tu sitio, para comparar versiones. |
| `onError` | `(error) => void` | ninguno | Solo para diagnóstico. No tiene valor por defecto a propósito, porque se ejecuta en tu página y no nos corresponde decidir qué llega a tu consola. |
| `autoCapture` | `boolean` | `true` | Registra de dónde vino la visita y entre qué páginas se mueve. Consulta más abajo. |
| `engagement` | `boolean` | `true` | Desde 0.6.0. Registra cuánto tiempo estuvo visible cada página, mientras `autoCapture` está activado. Consulta [el tiempo visible](#visible-time). |
| `respectGlobalPrivacyControl` | `boolean` | `true` | Un navegador que envía Global Privacy Control no envía nada ni guarda nada. Pon `false` solo tras una postura legal meditada. Consulta [más abajo](#global-privacy-control). |
| `clearDataOnGlobalPrivacyControl` | `boolean` | `false` | Borra también un identificador y una cola guardados antes de que apareciera la señal. Se ignora cuando la señal no se respeta. |
| `countAutomatedBrowsers` | `boolean` | `false` | Desde 0.8.0. Cuenta un navegador controlado por automatización, que de lo contrario no se cuenta. Para pruebas de extremo a extremo que comprueban tus eventos. Consulta [los navegadores automatizados](#automated-browsers). |
| `pageViews` | `"history"` | ninguno | Desde 0.5.0. Envía un `page_view` ahora y cada vez que cambia la ruta, navegación dentro de la aplicación incluida. Omítelo si envías `page_view` tú mismo. Consulta [aplicaciones de una sola página](#single-page-applications). |
| `outboundLinks` | `boolean` | `false` | Desde 0.5.0. Envía `outbound_click` cuando se sigue un enlace a otro sitio. Consulta [eventos de enlaces](#link-events). |
| `fileDownloads` | `boolean` | `false` | Desde 0.5.0. Envía `file_download` cuando se sigue un enlace a un archivo. |
| `contactLinks` | `boolean` | `false` | Desde 0.5.0. Envía `email_click` o `phone_click` cuando se sigue un enlace de correo o de teléfono. |
| `formSubmissions` | `boolean` | `false` | Desde 0.7.0. Envía `form_submit` cuando se envía un formulario, solo con el id o el nombre del formulario. Consulta [envíos de formularios](#form-submissions). |

Devuelve `{ track, flush, enabled }`. `enabled` es false cuando no se está contando nada: el navegador
envió Global Privacy Control, o lo controla una herramienta de automatización.

`init` también registra manejadores para `pagehide` y para cuando la pestaña pasa a estar oculta,
y envía en cuanto arranca cualquier cosa que haya quedado de una visita anterior.

## La etiqueta script {#the-script-tag}

`dist/script.js`, para sitios sin paso de compilación, es el mismo SDK en un solo archivo. La
[guía de instalación](/es/guide/install-web#without-a-build-step) tiene la etiqueta exacta. Lee
estos atributos de su propio elemento `<script>`:

| Atributo | En `analyticsTrendConfig` | Significado |
| --- | --- | --- |
| `data-write-key` | `writeKey` | Obligatorio. Sin él, el script avisa una vez en la consola y no hace nada. |
| `data-endpoint` | `endpoint` | Un recolector distinto del de AnalyticsTrend, como `init({ endpoint })`. |
| `data-auto-capture="false"` | `autoCapture` | Como `init({ autoCapture: false })`. |
| `data-engagement="false"` | `engagement` | Como `init({ engagement: false })`. |
| `data-respect-gpc="false"` | `respectGpc` | Como `init({ respectGlobalPrivacyControl: false })`. |
| `data-clear-on-gpc="true"` | `clearOnGpc` | Como `init({ clearDataOnGlobalPrivacyControl: true })`. |
| `data-count-automated="true"` | `countAutomated` | Desde 0.8.0, como `init({ countAutomatedBrowsers: true })`. |
| `data-page-views` | `pageViews` | Desde 0.5.0, un `page_view` al cargar y cada vez que cambia la ruta, como `init({ pageViews: "history" })`. `"load"` envía uno solo cuando carga la página, como hacía 0.4; `"false"` no envía ninguno. |
| `data-outbound-links="true"` | `outboundLinks` | Como `init({ outboundLinks: true })`. |
| `data-file-downloads="true"` | `fileDownloads` | Como `init({ fileDownloads: true })`. |
| `data-contact-links="true"` | `contactLinks` | Como `init({ contactLinks: true })`. |
| `data-form-submissions="true"` | `formSubmissions` | Desde 0.7.0, como `init({ formSubmissions: true })`. |

El cliente es `window.analyticsTrend`, con los mismos `track` y `flush` que se describen abajo.
Cargado como `type="module"`, el script no puede encontrar su propia etiqueta y no arranca nada, así
que usa un `<script>` normal. Uno añadido después por un gestor de etiquetas funciona, siempre que
conserve los atributos.

Antes de la 0.9.0, el cliente era `window.analyticstrend`, que ya no existe. Al actualizar la
etiqueta, cámbiale el nombre en cada llamada de tus páginas.

## Opciones desde una variable global de la página {#options-from-a-page-global}

Desde la 0.8.0, el script también lee sus opciones de `window.analyticsTrendConfig`, definida antes
de que cargue el script. Es para una instalación que no puede poner atributos en la etiqueta que
añade, como la [plantilla de Google Tag Manager](/es/guide/install-gtm). Las claves están en la
tabla de arriba, cada atributo en camelCase sin `data-`, y los valores son las mismas cadenas:

```html
<script>
  window.analyticsTrendConfig = { writeKey: "wk_your_key_here", outboundLinks: "true" };
</script>
```

Un atributo en la etiqueta gana a la misma clave de la variable global. Un script añadido cuando
la página ya ha cargado también arranca, siempre que la variable global le dé una clave de
escritura.

## Eventos enviados antes de que cargue el script {#events-sent-before-the-script-loads}

Desde la 0.8.0, los eventos añadidos a `window.analyticsTrendQueue` antes de que cargue el script
se envían en cuanto arranca, cada uno una vez y en orden. Lo que se añade después se envía al
momento, así que las mismas líneas sirven en los dos casos:

```html
<script>
  window.analyticsTrendQueue = window.analyticsTrendQueue || [];
  window.analyticsTrendQueue.push(["signup", { plan: "free" }]);
</script>
```

Cada entrada es `[name, props]`, como los recibe `track`.

## Global Privacy Control {#global-privacy-control}

Desde 0.3.0, un navegador que envía [Global Privacy Control](https://globalprivacycontrol.org) no se
cuenta: `init` devuelve un cliente que no envía nada, no guarda nada y no registra ninguna escucha.
La señal se lee una vez por carga de página.

Tus cifras bajan en la proporción de visitantes que la envían. Ningún informe puede mostrar cuántos
son, porque mostrarlo supondría recopilar datos sobre ellos.

Por defecto, un identificador o una cola guardados antes de que apareciera la señal se quedan en el
dispositivo, sin enviarse. Ninguna ley de privacidad exige borrarlos, ya que la señal no pide ningún
tratamiento adicional. Pon `clearDataOnGlobalPrivacyControl: true` para borrarlos de todos modos.

```js
const analytics = init({
  writeKey: "wk_...",
  respectGlobalPrivacyControl: true, // the default
  clearDataOnGlobalPrivacyControl: true,
});
```

## Los navegadores automatizados {#automated-browsers}

Desde 0.8.0, un navegador controlado por automatización, como Puppeteer, Playwright o Selenium,
tampoco se cuenta: en él `navigator.webdriver` es true, e `init` devuelve el mismo cliente que no
envía nada, no guarda nada y no registra ninguna escucha. Un navegador así es un rastreador mucho
más a menudo que una persona, y uno que ejecuta un Chrome real envía un User-Agent corriente, así
que el colector no puede distinguirlo de un visitante. El indicador se lee en el navegador y nunca
se envía.

Un rastreador que oculta el indicador sí se cuenta. No se examina nada más del navegador para
encontrarlo, porque ahí es donde empieza la huella digital.

Si tus propias pruebas de extremo a extremo comprueban los eventos que envía tu sitio, cuéntalos
igualmente:

```js
const analytics = init({ writeKey: "wk_...", countAutomatedBrowsers: true });
```

## Lo que se captura automáticamente {#what-is-captured-automatically}

Desde 0.2.0, el SDK adjunta algunas propiedades propias para que los informes Fuentes y Páginas
funcionen sin que escribas código. Llevan el prefijo `$` para que nunca puedan chocar con una
propiedad tuya.

El recolector añade por su cuenta un país (con una región en algunos países), las familias de
navegador, sistema operativo y dispositivo, y el idioma principal del navegador, deducidos de la
petición en lugar de enviados por el SDK: consulta
[lo que el recolector deduce de cada petición](/es/reference/collector-api#what-the-collector-works-out-from-each-request).

| Propiedad | De dónde sale |
| --- | --- |
| `$referrer` | el nombre de host del sitio de referencia, cuando no es tu propio sitio |
| `$utm_source`, `$utm_medium`, `$utm_campaign`, `$utm_content`, `$utm_term` | la URL de llegada |
| `$ref` | el parámetro `ref`, o `source` si no hay `ref` |
| `$click_id` | el *nombre* de un parámetro `gclid`, `msclkid` o `fbclid`, nunca su valor |
| `$path` | la ruta actual, en cada evento |
| `$from_path` | la ruta anterior, solo en las vistas de página |
| `$engaged_ms` | cuánto tiempo estuvo visible una página, en milisegundos, solo en `page_engagement` (desde 0.6.0) |

Tres cosas que conviene saber sobre cómo se comporta:

- **Solo se leen esos nombres de parámetros.** Nunca se mira el resto de la cadena de consulta.
  Las cadenas de consulta suelen llevar direcciones de correo y tokens de restablecimiento de
  contraseña, y una herramienta que los recogiera no podría afirmar con honestidad que no recopila
  nada sobre quién es la gente.
- **La fuente se resuelve una vez por documento.** `document.referrer` no cambia cuando una
  aplicación de una sola página cambia de ruta, así que volver a leerlo en cada evento atribuiría
  cada cambio de ruta al sitio del que vino la visita al principio.
- **`$from_path` funciona en ambos tipos de sitio.** En una aplicación de una sola página, el SDK
  recuerda él mismo la ruta anterior. En una carga completa de página recurre a un referente del
  mismo origen, cuya ruta se conserva donde la de otro origen se habría reducido a un nombre de
  host.

Para desactivarlo todo:

```js
const analytics = init({ writeKey: "wk_...", autoCapture: false });
```

El espacio de nombres `$` está reservado. Enviar una propiedad propia con el prefijo `$` se
rechaza, para que nada tuyo se confunda nunca con algo que capturamos nosotros.

## El tiempo visible {#visible-time}

Desde 0.6.0, con la captura automática activada, el SDK registra cuánto tiempo estuvo visible una
página. Cuando la página se oculta o se cierra, o una aplicación de una sola página pasa a otra
ruta, envía un evento `page_engagement` cuyo `$engaged_ms` dice cuánto tiempo estuvo visible la
página desde el anterior. El tiempo en una pestaña en segundo plano no se cuenta. Menos de un
segundo no se envía y espera al siguiente; un evento dice como máximo 30 minutos, así que una
pestaña abierta toda la noche no puede alargar una visita.

A partir de eso se calculan
[la duración de la visita y la tasa de rebote](/es/guide/reports#visits-bounce-rate-and-visit-duration).
No lleva ninguna identidad más allá del identificador aleatorio que tiene cada evento, y no aparece
en ningún otro lugar de tus informes.

Es un nuevo tipo de recopilación **activado por defecto**, así que comprueba que tu propio texto
sobre privacidad cubre cuánto tiempo se ven las páginas. Desactívalo por separado con
`init({ engagement: false })` o `data-engagement="false"`; `autoCapture: false` lo desactiva junto
con lo demás. El nombre `page_engagement` está reservado: un evento tuyo con ese nombre se lee como
uno de estos.

## Eventos de enlaces {#link-events}

Desde 0.5.0, tres opciones registran lo que siguen los visitantes en tus páginas. Cada una está
desactivada hasta que la activas, porque cada una es un tipo de recopilación que tu propio texto
sobre privacidad debería mencionar primero.

| Opción | Evento | Propiedades |
| --- | --- | --- |
| `outboundLinks` | `outbound_click` | `$host`: el nombre de host del otro sitio, nunca su ruta ni su consulta |
| `fileDownloads` | `file_download` | `$file`: el nombre del archivo, como `guide.pdf`, y `$host` cuando el archivo está en otro sitio |
| `contactLinks` | `email_click`, `phone_click` | ninguna: la dirección de correo o el número de teléfono nunca se leen |

Una descarga es un enlace con un atributo `download`, o uno cuyo nombre termina en una extensión de
archivo común: pdf, zip, rar, 7z, gz, dmg, exe, msi, pkg, apk, doc, docx, xls, xlsx, ppt, pptx, csv,
txt, epub, mp3, wav, mp4, mov o webm. Un enlace al mismo sitio, con o sin `www.`, no es saliente.
Los clics con el botón central cuentan; el clic en sí nunca se retrasa ni se detiene, y un clic que
sale de la página se envía mientras la página se descarga.

Cada evento lleva también la página en la que ocurrió, `$path`, como cualquier evento.

Si activas una, dilo donde describas lo que mide tu sitio. Por ejemplo:

- *Enlaces salientes:* «Cuando sigues un enlace a otro sitio, registramos el nombre de ese sitio,
  no la dirección de la página.»
- *Descargas:* «Cuando descargas un archivo, registramos el nombre del archivo.»
- *Enlaces de correo y teléfono:* «Cuando tocas un enlace de correo o de teléfono, registramos que
  lo hiciste, nunca la dirección ni el número.»

## Envíos de formularios {#form-submissions}

Desde 0.7.0, `formSubmissions: true` envía `form_submit` cada vez que se envía un formulario de la
página. Está desactivado hasta que lo activas, porque es un tipo de recopilación que tu propio
texto sobre privacidad debería mencionar primero.

| Opción | Evento | Propiedades |
| --- | --- | --- |
| `formSubmissions` | `form_submit` | `$form`: el `id` del formulario, o su `name` cuando no tiene id, hasta 64 caracteres; ninguna cuando no tiene ninguno de los dos |

Nunca lee un campo, un valor ni la dirección a la que se envía el formulario. Un formulario que el
navegador rechaza por no válido no dispara ningún envío, así que no se cuenta, y el envío nunca se
detiene ni se retrasa: uno que sale de la página se envía mientras la página se descarga. Da un `id`
a cada formulario que quieras distinguir, como `<form id="newsletter">`, y crea un
[objetivo](/es/guide/goals) de `form_submit` donde `$form` sea `newsletter`.

Si lo activas, dilo donde describas lo que mide tu sitio. Por ejemplo: «Cuando envías un
formulario, registramos qué formulario fue, nunca lo que escribiste.»

## `client.track(name, props?)` {#client-track-name-props}

Encola un evento.

```js
analytics.track("page_view", { path: location.pathname });
```

El nombre debe coincidir con `^[a-z0-9_]{1,64}$`. Un nombre no válido se informa a través de
`onError` y nunca entra en la cola.

## `client.flush()` {#client-flush}

Envía todo lo encolado. Siempre se resuelve, nunca se rechaza.

Rara vez lo necesitas: los manejadores de descarga de la página cubren la salida de la página, y la
cola se envía sola a los 50 eventos.

## Aplicaciones de una sola página {#single-page-applications}

Una aplicación de una sola página cambia la dirección sin cargar un documento nuevo. Desde 0.5.0,
`init({ pageViews: "history" })` envía un `page_view` al arrancar y cada vez que cambia la ruta, a
través de `history.pushState`, `history.replaceState` o los botones de atrás y adelante. Solo
cuenta una ruta nueva: un cambio solo en la cadena de consulta o en el fragmento es la misma
página, y un enrutador que reemplaza la dirección inicial por ella misma, como hacen casi todos al
cargar, no es una segunda vista. La etiqueta script lo hace por defecto.

Sin la opción, registra tú mismo los cambios de ruta, o tus cifras de vistas de página contarán
solo las primeras cargas. Consulta [la guía de instalación](/es/guide/install-web#single-page-applications).
Con la opción activada, un `page_view` que envíes tú mismo para la página que se acaba de contar no
se vuelve a enviar, así que un sitio que ya registra sus rutas no cuenta cada página dos veces.

## Ejecutar más de una instancia en una página {#running-more-than-one-instance-on-a-page}

Está admitido. Un gestor de etiquetas y un fragmento escrito a mano pueden convivir, y cada clave de
escritura tiene su propia cola, así que los eventos de un producto nunca se facturan a otro. Desde la 0.8.0, una segunda copia de la etiqueta script con la misma
clave de escritura no arranca nada y deja al primer cliente en su sitio, así que un sitio con la
etiqueta puesta a mano que además instala un plugin no se cuenta dos veces.

## Almacenamiento que se niega a funcionar {#storage-that-refuses-to-work}

La navegación privada de Safari, un marco de terceros bloqueado y un sitio que supera su cuota hacen
que el almacenamiento del navegador lance errores, en algunos casos al acceder a la propiedad misma,
antes de cualquier lectura. El SDK recurre a una cola en memoria. Los eventos se siguen enviando
durante esa visita; no sobreviven a una recarga. Este script nunca tumba tu página.

## Enviar mientras la página se descarga {#sending-as-the-page-unloads}

El envío final usa el mecanismo keep-alive del navegador para sobrevivir a que la página se vaya.
Los navegadores limitan esas peticiones a 64 KB, así que una cola inusualmente grande renuncia a la
garantía en ese envío en lugar de fallar: los eventos siguen en cola y salen en la siguiente carga
de página.

## Lo que garantiza el SDK {#what-the-sdk-guarantees}

- **Una recarga no hace perder nada.** Los eventos se guardan antes de cualquier envío.
- **Nada se envía dos veces.** El progreso se registra tras cada lote.
- **La cola tiene un límite** de 500 eventos, y descarta primero los más antiguos.
- **Los reintentos se espacian** 30 segundos tras un fallo, así que un visitante sin conexión no
  hace una petición por evento.
