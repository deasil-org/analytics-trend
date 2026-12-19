---
description: "Añade AnalyticsTrend a un sitio de Webflow con la app AnalyticsTrend: pega tu clave de escritura y el script va a cada página, y se quita cuando la eliminas."
source: f2101b1afc5c8bcd
---

# Instalar en Webflow

La app AnalyticsTrend añade el script a cada página de un sitio de Webflow, y lo quita cuando lo
quitas o desinstalas la app. Webflow solo ejecuta el código personalizado de una app con un
plan de sitio de pago o un plan de espacio de trabajo de pago; con un plan gratuito, la app no
puede añadirlo. Necesitas la clave de escritura de tu proyecto, de su página de instalación en
AnalyticsTrend.

## Instalar {#install}

En Webflow, abre el panel **Apps**, busca AnalyticsTrend en el Marketplace e instálala. Elige
el sitio donde añadirla y permite el acceso. Webflow te envía entonces a AnalyticsTrend:

1. Pega tu clave de escritura y elige **Añadir a cada página**. El script va al head de cada
   página del sitio.
2. Publica tu sitio. El código personalizado solo se ejecuta en el sitio publicado, y la app
   nunca publica por ti, así que nada más de lo que tengas en borrador sale en línea.

AnalyticsTrend no necesita una cuenta para esto. El acceso que Webflow da a la app se guarda
cifrado mientras el script está en tu sitio, y solo se usa cuando vuelves a abrir la app para
cambiarlo o quitarlo. Se elimina cuando eliges **Quitar**, y en cuanto Webflow lo termina, al
desinstalar la app o revocar su acceso.

## Contar los clics en enlaces y las descargas {#count-link-clicks-and-downloads}

En la página de la app, bajo la clave, **Contar los clics en enlaces a otros sitios y las
descargas de archivos** está desactivada hasta que la marques. Envía `outbound_click` con el
nombre del otro sitio y `file_download` con el nombre del archivo; consulta
[los eventos de enlaces](/es/reference/web-sdk#link-events), y dilo donde tu sitio explique lo
que mide. Para activarla o desactivarla más tarde, abre de nuevo la app, elige **Cambiar**,
márcala o desmárcala, añade y después publica.

## Dejarte fuera {#leave-yourself-out}

El Designer y su vista previa no ejecutan el código personalizado, así que tu trabajo de edición
nunca se cuenta. Tu dirección `webflow.io` sí lo ejecuta una vez publicada: para dejarla fuera,
indica solo tu propio dominio en el proyecto; consulta
[Limitar qué sitios pueden enviar eventos](/es/guide/projects#limit-which-sites-can-send-events).

Un navegador que envía Global Privacy Control tampoco se cuenta nunca; consulta
[la opción](/es/reference/web-sdk#global-privacy-control).

## Contar un registro {#send-an-event}

Cada página vista se cuenta, así que una página a la que solo se llega tras una acción cuenta
esa acción, sin código que añadir. Para contar los registros de un formulario, abre sus ajustes
en el Designer, pon en su **Redirect URL** una página como `/gracias` y publica. En
AnalyticsTrend, crea un [objetivo](/es/guide/goals) que cuente **Una página**, `/gracias`.

Con los clics en enlaces y las descargas marcados, un objetivo también puede contar
`file_download` u `outbound_click`, como las descargas de tu lista de precios.

## Comprobar que funciona {#check-it-works}

Abre tu sitio publicado en una ventana privada y después la página de instalación de tu proyecto
en AnalyticsTrend: en cuanto llega la vista de página, el paso de instalación indica que está
recibiendo eventos. No llega nada hasta que el sitio está publicado.

## Actualizar {#update}

Para cambiar la clave, o pasar el script a la versión actual, abre la app AnalyticsTrend desde
el panel **Apps** de tu sitio. La página muestra la clave que lleva el script, con **Cambiar** y
**Quitar**. Elige **Cambiar**, pega la clave y añádela, y luego publica.

## Quitar {#remove}

Abre la app AnalyticsTrend desde el panel **Apps** de tu sitio y elige **Quitar**, y luego
publica. El resto de tu código personalizado no cambia, y AnalyticsTrend elimina el acceso que
Webflow le dio.

Desinstalar la app en Webflow también quita el script, la próxima vez que publiques.
