---
description: "Añade AnalyticsTrend a WordPress con el plugin: el script se carga desde tu propio sitio, no usa cookies y cuenta cada página pública."
source: f49109eb83070557
---

# Instalar en WordPress

El plugin de AnalyticsTrend añade el script a cada página pública de tu sitio de WordPress. El
script viene dentro del plugin y se carga desde tu propio sitio, así que los navegadores de tus
visitantes no piden nada a nadie más, y no guarda ninguna cookie. Necesitas la clave de escritura
de tu proyecto, de su página de instalación en AnalyticsTrend.

## Instalar {#install}

**Desde el directorio de plugins.** En WordPress, ve a **Plugins → Añadir nuevo plugin**, busca
AnalyticsTrend y elige **Instalar ahora** y **Activar**. WordPress busca en el
[directorio de plugins de WordPress.org](https://wordpress.org/plugins/).

**A mano.** Si la búsqueda no lo encuentra, descarga el zip del plugin de la
[última versión](https://github.com/deasil-org/analytics-trend-integrations/releases/latest) en
GitHub. En WordPress, ve a **Plugins → Añadir nuevo plugin → Subir plugin**, elige el archivo y
después **Instalar ahora** y **Activar**.

Luego ve a **Ajustes → AnalyticsTrend**, pega tu clave de escritura y guarda. Mientras no haya
una clave guardada, el plugin no añade nada.

La misma página tiene otra opción: **Contar los clics en enlaces a otros sitios y las descargas
de archivos**, desactivada hasta que la actives. Envía `outbound_click` con el nombre del otro
sitio y `file_download` con el nombre del archivo; consulta
[los eventos de enlaces](/es/reference/web-sdk#link-events), y dilo donde tu sitio explique lo
que mide.

## Dejarte fuera {#leave-yourself-out}

**No contar a los administradores y editores con sesión iniciada** está activada desde el
principio, así que tus propias visitas con la sesión de WordPress iniciada no se cuentan. Por eso
también compruebas desde una ventana privada.

Un navegador que envía Global Privacy Control nunca se cuenta, con sesión o sin ella; consulta
[la opción](/es/reference/web-sdk#global-privacy-control).

## Enviar un evento {#send-an-event}

El script da a cada página `window.analyticsTrend`. Para contar algo que hace la página, como el
envío de un formulario de newsletter, añade un bloque **HTML personalizado** a esa página:

```html
<script>
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelector("#newsletter")?.addEventListener("submit", () => {
      window.analyticsTrend?.track("newsletter_join");
    });
  });
</script>
```

Dale al formulario el id `newsletter` en **Avanzado → Ancla HTML** de su bloque, o cambia el
selector para que coincida con él. Después crea un [objetivo](/es/guide/goals) con
`newsletter_join`. Los nombres de eventos son palabras en minúscula unidas por guiones bajos;
consulta [cómo nombrarlos](/es/guide/naming).

## Comprobar que funciona {#check-it-works}

Abre tu sitio en una ventana privada y después la página de instalación de tu proyecto en
AnalyticsTrend: en cuanto llega la vista de página, el paso de instalación indica que está
recibiendo eventos. El plugin nunca contacta con AnalyticsTrend desde tu servidor, así que este es
el sitio donde comprobarlo.

Un plugin de caché o de optimización que combina scripts puede romper la etiqueta. Si no llega
nada, excluye de él el script de AnalyticsTrend.

## Actualizar {#update}

Cada versión del plugin trae el script actual. Se actualiza como cualquier plugin, desde
**Plugins** o con las actualizaciones automáticas de WordPress. Una copia instalada a mano se
actualiza igual cuando el directorio ya lo lista; hasta entonces, sube el zip más reciente y elige
**Reemplazar la actual con la subida**.

## Quitar {#remove}

Ve a **Plugins**, elige **Desactivar** bajo AnalyticsTrend y después **Borrar**. Al borrarlo
también se eliminan sus ajustes. No queda nada en tus páginas.

El plugin sugiere un párrafo para tu política de privacidad en la guía de política de privacidad
de WordPress (**Ajustes → Privacidad**). Si lo usaste, quítalo también de tu política.
