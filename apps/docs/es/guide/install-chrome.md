---
description: "Añade AnalyticsTrend a una extensión de Chrome, Edge, Brave, Opera o Arc: instala el SDK, inícialo en el service worker, declara los permisos y compruébalo."
source: 7e3249c3e6ec28a6
---

# Instalar en una extensión de Chrome

::: tip ¿Usas un framework?
Hay guías para [WXT](/es/guide/install-wxt), [Plasmo](/es/guide/install-plasmo) y
[CRXJS](/es/guide/install-crxjs), y una plantilla de inicio de WXT que ya está medida.
:::

Para navegadores Chromium: Chrome, Edge, Brave, Opera, Arc. Firefox tiene
[su propia guía](/es/guide/install-firefox): el SDK es el mismo, pero el manifiesto y el ciclo de
vida del segundo plano difieren lo bastante como para que seguir la página equivocada produzca un
fallo que no se explica solo.

## 1. Instalar el paquete {#_1-install-the-package}

```bash
npm install @analyticstrend/extension
```

::: info Versiones
El SDK sigue por debajo de `1.0.0`, así que un cambio incompatible puede llegar en una versión
menor. Fija una versión exacta si eso te importa.
:::

## 2. Inicializar en el service worker de segundo plano {#_2-initialise-in-the-background-service-worker}

Manifest V3 ejecuta tu código de segundo plano como un service worker que el navegador suspende
tras unos treinta segundos de inactividad y reinicia cuando hace falta. Llama a `initBackground` en
el nivel superior de ese archivo, para que se ejecute en cada inicio.

::: danger No uses `await`
Chrome no ejecuta un service worker que use `await` de nivel superior. La extensión se instala, el
segundo plano nunca se ejecuta y no se envía nada, sin ningún error donde mirarías.
`initBackground` devuelve su cliente de inmediato precisamente por eso.
:::

```js
// background.js
import { initBackground } from "@analyticstrend/extension";

const analytics = initBackground({
  writeKey: "wk_your_key_here",
  uninstallTracking: true,
});

analytics.track("extension_started");
```

Desde `@analyticstrend/extension` 0.6.0 cada lote lleva la `version` de tu manifiesto, así que
[Versiones](/es/guide/versions) funciona sin más código.

Tu clave de escritura está en la pantalla Ajustes de tu panel. Es pública por diseño y se puede
incluir sin riesgo en tu extensión: autoriza a escribir eventos y nada más. No puede leer tus
datos.

## 3. Declarar los permisos {#_3-declare-the-permissions}

```json
{
  "manifest_version": 3,
  "background": { "service_worker": "background.js", "type": "module" },
  "permissions": ["storage"]
}
```

`storage` es el único permiso que necesita el SDK: es donde viven la cola y el identificador
anónimo. No hace falta ninguna entrada `host_permissions` para llegar al recolector, porque el
recolector responde por sí mismo a las peticiones entre orígenes. Dejarla fuera libra al aviso de
instalación de una advertencia de «leer y cambiar tus datos», que notan tanto los revisores como
los usuarios.

## 4. Registrar desde un popup o un content script {#_4-track-from-a-popup-or-content-script}

Solo el contexto de segundo plano tiene la cola duradera. Un popup o un content script envía allí
su evento:

```js
import { trackFromContentScript } from "@analyticstrend/extension";

trackFromContentScript("popup_opened", { source: "toolbar" });
```

Si el segundo plano no se está ejecutando en ese momento, el evento se descarta en lugar de
encolarse, porque un content script no tiene ningún sitio duradero donde guardarlo. Es el
compromiso correcto para una página que no controlas, pero significa que los eventos de los content
scripts se envían cuando se puede, y los del segundo plano no.

## Tu propio interruptor de consentimiento {#your-own-opt-in-switch}

Chrome no tiene una opción integrada para la analítica, así que una extensión que pregunta primero
guarda ella misma la respuesta. Pásala como `consent` y llama a `consentChanged()` cuando la
persona la cambie:

```js
const analytics = initBackground({
  writeKey: "wk_your_key_here",
  uninstallTracking: true,
  consent: async () => (await chrome.storage.local.get("shareUsage")).shareUsage === true,
});

chrome.storage.onChanged.addListener((changes) => {
  if ("shareUsage" in changes) analytics.consentChanged();
});
```

Mientras diga que no, no se envía ni se guarda nada y se borra el enlace de desinstalación. La
[referencia](/es/reference/extension-sdk#your-own-consent-switch) tiene los detalles.

## Qué pasa cuando se suspende el service worker {#what-happens-when-the-service-worker-is-suspended}

No se pierde nada. Los eventos se escriben en `chrome.storage.local` antes de intentar cualquier
envío, así que un cierre a mitad de envío deja la cola intacta y el siguiente inicio la vacía. Los
lotes que el servidor ya aceptó nunca se envían dos veces.

## Limitar qué extensiones pueden enviar eventos {#limit-which-extensions-can-send-events}

Cuando ya funcione, puedes listar los ID de tu extensión, para que sus copias, o alguien que
reutilice tu clave de escritura, no cuenten. Los eventos de los content scripts pasan por el
segundo plano, así que también llevan el ID de tu extensión. Consulta
[Limitar qué sitios pueden enviar eventos](/es/guide/projects#limit-which-sites-can-send-events).

## Comprobarlo {#verify-it}

Carga la extensión sin empaquetar, ábrela y mira la pantalla Eventos de tu panel. Los eventos
aparecen al instante en la tabla de datos sin procesar; los totales del Resumen se actualizan con
la agregación de cada hora, así que los usuarios activos diarios pueden ir hasta una hora con
retraso en un proyecto recién creado.
