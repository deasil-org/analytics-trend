---
source: a8d02e8e3e71c25f
---

# Instalar en Webflow

Webflow solo ejecuta código personalizado con un plan de sitio de pago o un plan de espacio de
trabajo de pago, con la app o a mano. Con un plan gratuito no funciona ninguna de las dos vías.
Necesitas la clave de escritura de tu proyecto, de su página de instalación en AnalyticsTrend.

## Instalar {#install}

**Con la app de AnalyticsTrend.** En Webflow, abre el panel **Apps**, busca AnalyticsTrend en el
Marketplace e instálala. Elige el sitio al que añadirla y permite el acceso. Webflow te envía
entonces a AnalyticsTrend:

1. Pega tu clave de escritura y elige **Añadir a cada página**. El script va en el head de cada
   página del sitio.
2. Publica tu sitio. El código personalizado solo se ejecuta en el sitio publicado, y la app
   nunca publica por ti, así que nada más de lo que tengas en borrador sale publicado.

AnalyticsTrend no necesita una cuenta para esto. El acceso que Webflow da a la app solo se guarda
hasta que se añade el script, y una hora como máximo, y luego se elimina. Por eso, cambiar o
quitar el script más adelante empieza de nuevo desde la app.

**A mano.** Si el Marketplace no encuentra la app, ve a **Site settings → Custom code**, pega
esto en **Head code** con tu propia clave, guarda y publica:

```html
<script
  src="https://cdn.jsdelivr.net/npm/@analyticstrend/web@0.9.0/dist/script.js"
  integrity="sha384-IHJD1pTVx0egmy3kUmvYCynQK4QwU/095nmWv4UZrnroN07OF0hnlRNk2ITpEE74"
  crossorigin="anonymous"
  data-write-key="wk_your_key_here"
  defer
></script>
```

La página de instalación de tu proyecto da la misma etiqueta con la clave ya puesta. Qué
significa cargarla desde jsDelivr, y cómo alojar el archivo tú mismo, está en la
[guía para sitios web](/es/guide/install-web#without-a-build-step).

## Contar los clics en enlaces y las descargas {#count-link-clicks-and-downloads}

En la página de la app, bajo la clave, **Contar los clics en enlaces a otros sitios y las
descargas de archivos** está desactivada hasta que la marques. Envía `outbound_click` con el
nombre del otro sitio y `file_download` con el nombre del archivo; consulta
[los eventos de enlaces](/es/reference/web-sdk#link-events), y dilo donde tu sitio explique lo
que mide. Para activarla o desactivarla más tarde, abre de nuevo la app, elige **Cambiar**,
márcala o desmárcala, añade y después publica.

Una etiqueta puesta a mano los activa con `data-outbound-links="true"` y
`data-file-downloads="true"`.

## Dejarte fuera {#leave-yourself-out}

El Designer y su vista previa no ejecutan el código personalizado, así que tu trabajo de edición
nunca se cuenta. Tu dirección `webflow.io` sí lo ejecuta una vez publicada: para dejarla fuera,
indica solo tu propio dominio en el proyecto; consulta
[Limitar qué sitios pueden enviar eventos](/es/guide/projects#limit-which-sites-can-send-events).

Un navegador que envía Global Privacy Control tampoco se cuenta nunca; consulta
[la opción](/es/reference/web-sdk#global-privacy-control).

## Enviar un evento {#send-an-event}

El script da a cada página `window.analyticsTrend`. Para contar un clic en un botón, dale al
botón un ID en sus **Element settings**, como `signup-button`, y añade esto al código **Before
`</body>` tag** de los ajustes de la página:

```html
<script>
  document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("signup-button")?.addEventListener("click", () => {
      window.analyticsTrend?.track("signup_click");
    });
  });
</script>
```

Después crea un [objetivo](/es/guide/goals) con `signup_click`. Los nombres de eventos son
palabras en minúscula unidas por guiones bajos; consulta [cómo nombrarlos](/es/guide/naming).

## Comprobar que funciona {#check-it-works}

Abre tu sitio publicado en una ventana privada y después la página de instalación de tu proyecto
en AnalyticsTrend: en cuanto llega la vista de página, el paso de instalación indica que está
recibiendo eventos. No llega nada hasta que el sitio está publicado.

## Actualizar {#update}

Para cambiar la clave, o pasar el script a la versión actual, abre de nuevo la app de
AnalyticsTrend desde el panel **Apps** de tu sitio y permite el acceso. La página muestra la clave
que lleva el script, con **Cambiar** y **Quitar**. Elige **Cambiar**, pega la clave y añádela, y
después publica.

Una etiqueta puesta a mano se actualiza sustituyéndola por la de la
[guía para sitios web](/es/guide/install-web#without-a-build-step) y publicando.

## Quitar {#remove}

Abre de nuevo la app de AnalyticsTrend desde el panel **Apps** de tu sitio, permite el acceso y
elige **Quitar**, y después publica. El resto de tu código personalizado sigue como está.

Hazlo antes de desinstalar la app en Webflow, para que el script no se quede en tus páginas sin
ella. Una etiqueta puesta a mano se quita borrándola de **Head code** y publicando.
