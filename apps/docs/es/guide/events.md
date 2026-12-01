---
description: Cómo registrar tus propios eventos desde un sitio web o una extensión de navegador, con propiedades, y cómo comprobar que llegaron.
source: d7b04994bdb792a1
---

# Registrar eventos

Un evento es una cosa que ocurrió, con un nombre y, si quieres, unas cuantas propiedades: un
registro en la newsletter, una receta guardada, una exportación que falló. Las vistas de página y,
si los activas, los clics en enlaces se envían por ti. Todo lo demás es una línea de código.

## Lo que se envía sin código {#what-is-sent-without-code}

- **Vistas de página.** La etiqueta script envía un `page_view` cuando se carga la página y cada vez
  que cambia la ruta. Desde el paquete, `init({ pageViews: "history" })` hace lo mismo; consulta
  [aplicaciones de una sola página](/es/guide/install-web#single-page-applications).
- **Clics en enlaces y descargas**, una vez que los activas: `outbound_click`, `file_download`,
  `email_click` y `phone_click`. Consulta [los eventos de enlace](/es/reference/web-sdk#link-events).
- **De dónde vino una visita y en qué página está**, como propiedades de cada evento. Consulta
  [qué se captura automáticamente](/es/reference/web-sdk#what-is-captured-automatically).

En una extensión, las instalaciones, los usuarios activos y, con `uninstallTracking: true`, las
desinstalaciones se cuentan por ti. Todo lo que alguien hace en ella te toca a ti ponerle nombre.

## En un sitio web, desde el paquete {#on-a-website-from-the-package}

`init` devuelve el cliente. Llama a `track` con el nombre del evento y un objeto de propiedades si
el evento tiene alguna:

```js
import { init } from "@analyticstrend/web";

const analytics = init({ writeKey: "wk_your_key_here", pageViews: "history" });

document.querySelector("#newsletter").addEventListener("submit", () => {
  analytics.track("newsletter_signup", { placement: "footer" });
});
```

`track` nunca lanza excepciones, así que puede estar en cualquier manejador sin `try`, y no hace
falta hacerle `await`: un nombre no válido se comunica a `onError` y se descarta. Los eventos se
ponen en cola y se envían por lotes, y lo que queda se envía cuando el visitante sale de la página.

## En un sitio web, desde la etiqueta script {#on-a-website-from-the-script-tag}

La [etiqueta script](/es/guide/install-web#without-a-build-step) pone el mismo cliente en la página
como `window.analyticsTrend`:

```html
<button id="save-recipe">Save this recipe</button>

<script>
  document.getElementById("save-recipe").addEventListener("click", () => {
    window.analyticsTrend?.track("recipe_saved", { category: "dessert" });
  });
</script>
```

El `?.` hace que el botón siga funcionando cuando la etiqueta no se cargó, por ejemplo con un
bloqueador de contenido.

## En una extensión de navegador {#in-a-browser-extension}

El script en segundo plano es el dueño de la cola, así que registra ahí con el cliente que devuelve
`initBackground`:

```js
// background.js
import { initBackground } from "@analyticstrend/extension";

const analytics = initBackground({ writeKey: "wk_your_key_here", uninstallTracking: true });

chrome.contextMenus.onClicked.addListener((info) => {
  analytics.track("selection_saved", { menu: info.menuItemId });
});
```

Una ventana emergente o un content script envía sus eventos al segundo plano con
`trackFromContentScript`:

```js
// popup.js
import { trackFromContentScript } from "@analyticstrend/extension";

document.getElementById("export").addEventListener("click", () => {
  trackFromContentScript("export_started", { format: "csv" });
});
```

Si el segundo plano no está en marcha en ese momento, el evento de un content script se descarta en
lugar de ponerse en cola; consulta la [guía de Chrome](/es/guide/install-chrome#_4-track-from-a-popup-or-content-script).

## Nombres y propiedades {#names-and-properties}

- **Los nombres** son letras minúsculas, dígitos y guiones bajos, de hasta 64 caracteres, como
  `newsletter_signup`. Nombra lo que ocurrió, en pasado cuando suene natural.
- **Las propiedades** son hasta 2048 bytes de JSON por evento. Limítalas a unos pocos valores por
  los que vayas a agrupar, como un plan o un formato, en lugar de texto libre.
- **Nunca datos personales**: ni direcciones de correo, ni nombres, ni identificadores de tu propio
  sistema.
- **Un nombre por acción**, con la parte que varía como propiedad. Un proyecto puede tener 200
  nombres de evento distintos, y un nombre construido con un identificador los agota en una hora.

La [guía de nombres](/es/guide/naming) tiene las reglas completas, con ejemplos de cada una.

## Comprobar que llegó {#check-that-it-arrived}

Abre el informe **Eventos** del proyecto. Cada nombre de evento que ha recibido el proyecto aparece
con su recuento, y los últimos eventos se muestran debajo según llegan. Si un evento no está, no
llegó: busca la solicitud a `analyticstrend.com` en el panel de red del navegador, y la opción
`onError` para un nombre rechazado.

## Después, conviértelo en un objetivo {#then-make-it-a-goal}

Un evento que importa, como `newsletter_signup`, puede convertirse en un
[objetivo](/es/guide/goals), con su tasa de conversión por fuente, página, país y dispositivo, y
los objetivos en orden forman un [embudo](/es/guide/funnels).
