---
description: "Añade AnalyticsTrend a un sitio web con el SDK web desde npm o con una sola etiqueta script, y cuenta páginas vistas, enlaces, formularios y tus propios eventos."
source: 35668721e250bf0c
---

# Instalar en un sitio web

Para un sitio corriente: la página de presentación de tu extensión, tu documentación, tu web de
marketing. Si estás instrumentando una extensión, usa en su lugar la guía de
[Chrome](/es/guide/install-chrome) o de [Firefox](/es/guide/install-firefox).

El SDK es ligero: unos 4 KB comprimido con gzip como etiqueta script, y menos de 4 KB con
`init` y `track` empaquetados desde npm.

## 1. Instalar el paquete {#_1-install-the-package}

```bash
npm install @analyticstrend/web
```

## 2. Inicializar una vez {#_2-initialise-once}

```js
import { init } from "@analyticstrend/web";

const analytics = init({ writeKey: "wk_your_key_here", pageViews: "history" });
```

`pageViews: "history"` envía una vista de página ahora y cada vez que cambia la ruta, así que un
sitio que enruta en el cliente también cuenta cada página. Si ya envías `page_view` tú mismo,
omítelo; consulta [aplicaciones de una sola página](#single-page-applications).

`init` registra sus propios manejadores para `pagehide` y para cuando la pestaña pasa a estar
oculta, así que los eventos en cola se envían cuando alguien se va. También envía, en cuanto
arranca, cualquier cosa que haya quedado de una visita anterior.

Esa es toda la integración. Las fuentes de tráfico y las rutas de las páginas se registran por ti:
consulta [lo que se captura automáticamente](/es/reference/web-sdk#what-is-captured-automatically),
e `init({ autoCapture: false })` si prefieres que no se registren. Los navegadores que envían
Global Privacy Control no se cuentan; consulta [la opción](/es/reference/web-sdk#global-privacy-control).

## Sin paso de compilación {#without-a-build-step}

En WordPress, Google Tag Manager, Webflow o Ghost, sigue la guía de la plataforma:
[WordPress](/es/guide/install-wordpress), [Google Tag Manager](/es/guide/install-gtm),
[Webflow](/es/guide/install-webflow) o [Ghost](/es/guide/install-ghost). Para Squarespace o
cualquier otro sitio donde no puedas ejecutar `npm install`, añade una sola etiqueta a cada
página, en el `<head>`:

```html
<script
  src="https://cdn.jsdelivr.net/npm/@analyticstrend/web@0.10.0/dist/script.js"
  integrity="sha384-5QS+miBy7721HtPI3ukijwJsNF84f2N+wFIS2TOgLSsV5l8d45RKicW1EHqDFp4i"
  crossorigin="anonymous"
  data-write-key="wk_your_key_here"
  defer
></script>
```

Envía una vista de página cuando carga la página y cada vez que cambia la ruta, incluidas las
aplicaciones de una sola página, y da a la página `window.analyticsTrend` para registrar sus
propios eventos, como `window.analyticsTrend.track("signup")`. Las demás opciones son atributos
data, entre ellas los clics en enlaces y las descargas; consulta
[la etiqueta script](/es/reference/web-sdk#the-script-tag).

La versión de la dirección es exacta a propósito. Una versión publicada no puede cambiar nunca, y
el valor `integrity` hace que el navegador rechace cualquier cosa que no sea exactamente este
archivo. unpkg sirve la misma ruta como alternativa:
`https://unpkg.com/@analyticstrend/web@0.10.0/dist/script.js`.

**Lo que ve jsDelivr.** Cargar el archivo desde jsDelivr significa que el navegador de cada
visitante se lo pide a jsDelivr, así que jsDelivr ve esa petición como la vería cualquier CDN. Si
eso importa para tu sitio, aloja el archivo tú mismo.

**Alojarlo tú mismo.** Descarga el archivo desde la dirección de arriba, sírvelo desde tu propio
sitio, cambia `src` para que apunte a tu copia y conserva el valor `integrity`. Así no se carga
nada desde el servidor de nadie más.

**Tu Content Security Policy**, si tu sitio envía una, necesita `script-src
https://cdn.jsdelivr.net` (o tu propio origen, si alojas el archivo) y `connect-src
https://analyticstrend.com`.

**No para extensiones.** Manifest V3 prohíbe el código remoto, y una etiqueta script es código
remoto. Instala el paquete en su lugar; consulta las guías de [Chrome](/es/guide/install-chrome) y
[Firefox](/es/guide/install-firefox).

## Aplicaciones de una sola página {#single-page-applications}

`init` se ejecuta una vez por cada carga del documento. Si tu sitio enruta en el cliente (React
Router, Vue Router, SvelteKit, cualquier cosa que cambie la URL sin recargar la página entera),
pasar de una página a otra no dispara nada en absoluto a menos que lo indiques, y tus cifras de
vistas de página contarán solo las primeras cargas.

La solución más sencilla es `init({ writeKey, pageViews: "history" })`, como en el paso 2: el SDK
envía entonces una vista de página cada vez que cambia la ruta. La etiqueta script lo hace por
defecto.

O regístralo tú mismo al cambiar de ruta y omite `pageViews`. (Con ambos, nada cuenta dos veces:
una vista de página para la página que se acaba de contar no se vuelve a enviar.)

```js
// React Router
import { useLocation } from "react-router";

useEffect(() => {
  analytics.track("page_view");
}, [location.pathname]);
```

Esta es, con diferencia, la forma más común en que una integración web acaba mal sin que se note,
porque las cifras parecen verosímiles. Simplemente cuentan algo más limitado de lo que crees.

No necesitas pasar la ruta tú mismo. El SDK la lee en el momento en que llamas a `track`, que es
también lo que le permite registrar la página *de la que* vienes y construir el informe de flujo.

## Almacenamiento que se niega a funcionar {#storage-that-refuses-to-work}

La navegación privada de Safari, un marco de terceros bloqueado y un sitio que supera su cuota de
almacenamiento hacen que el almacenamiento del navegador lance errores. El SDK recurre entonces a
una cola en memoria en lugar de fallar: los eventos se siguen enviando durante esa visita, solo que
no sobreviven a una recarga. Nuestro script nunca tumba tu página.

## Limitar qué sitios pueden enviar eventos {#limit-which-sites-can-send-events}

Cuando ya funcione, puedes listar los dominios autorizados a enviar eventos a este proyecto, para
que una copia de tu fragmento en el sitio de otra persona no cuente. Consulta
[Limitar qué sitios pueden enviar eventos](/es/guide/projects#limit-which-sites-can-send-events).

## Comprobarlo {#verify-it}

Carga una página y luego mira la pantalla Eventos de tu panel.
