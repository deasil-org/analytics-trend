---
description: "Añade AnalyticsTrend a una extensión de Firefox: el manifiesto, el ciclo de vida del segundo plano y el seguimiento de desinstalaciones que cambian respecto a Chrome, paso a paso."
source: 429c9b2732388813
---

# Instalar en una extensión de Firefox

::: tip ¿Usas un framework?
Hay guías para [WXT](/es/guide/install-wxt), [Plasmo](/es/guide/install-plasmo) y
[CRXJS](/es/guide/install-crxjs), y una plantilla de inicio de WXT que ya está medida.
:::

El SDK es el mismo que usa Chrome. Lo que cambia es el manifiesto, el ciclo de vida del segundo
plano y un comportamiento del seguimiento de desinstalaciones que se rompe en silencio si sigues
aquí la guía de Chrome. Por eso esta página va aparte.

## 1. Instalar el paquete {#_1-install-the-package}

```bash
npm install @analyticstrend/extension
```

::: info Versiones
El SDK sigue por debajo de `1.0.0`, así que un cambio incompatible puede llegar en una versión
menor. Fija una versión exacta si eso te importa.
:::

## 2. Inicializar en el script de segundo plano {#_2-initialise-in-the-background-script}

```js
// background.js
import { initBackground } from "@analyticstrend/extension";

const analytics = initBackground({
  writeKey: "wk_your_key_here",
  uninstallTracking: true,
});

analytics.track("extension_started");
```

Idéntico a Chrome, y es a propósito. El SDK resuelve por sí mismo el espacio de nombres `browser` de
Firefox o el espacio de nombres `chrome` de Chromium, así que no necesitas ningún polyfill ni
escribes dos caminos de código. Firefox toleraría aquí un `await` de nivel superior, pero Chrome no
ejecuta un service worker que lo use, así que el código compartido entre ambos no debería usarlo.

Desde `@analyticstrend/extension` 0.6.0 cada lote lleva la `version` de tu manifiesto, así que
[Versiones](/es/guide/versions) funciona sin más código.

## 3. Declarar el manifiesto {#_3-declare-the-manifest}

Firefox admite Manifest V3, pero sus páginas de segundo plano son páginas de eventos en lugar de
service workers, y Firefox exige un id de complemento explícito para varias API:

```json
{
  "manifest_version": 3,
  "background": { "scripts": ["background.js"], "type": "module" },
  "permissions": ["storage"],
  "browser_specific_settings": {
    "gecko": {
      "id": "your-extension@example.com",
      "strict_min_version": "140.0",
      "data_collection_permissions": {
        "required": ["none"],
        "optional": ["technicalAndInteraction", "locationInfo"]
      }
    }
  }
}
```

Fíjate en `background.scripts`, no `background.service_worker`. Un manifiesto que solo lleva la
forma de Chrome se carga en Firefox y nunca ejecuta tu código de segundo plano, lo que se ve como
«ningún evento» sin nada en la consola que lo explique.

## 4. Declarar lo que recopilas y respetar la respuesta {#_4-declare-what-you-collect-and-respect-the-answer}

Desde noviembre de 2025, las extensiones nuevas de Firefox deben declarar la recopilación de datos en
el manifiesto, y desde 2026 Mozilla lo exige a todas las extensiones. La analítica entra en
`technicalAndInteraction`, que el esquema de Mozilla acepta **solo como opcional**: Firefox lo
muestra como un interruptor durante la instalación, y la persona puede cambiarlo después en los
ajustes del complemento.

Firefox no impone la respuesta técnicamente. Registra la elección y deja que la extensión la
respete, así que un SDK que la ignorara pondría en silencio a cada extensión que lo usa en
incumplimiento de la política. Este no la ignora: cuando el permiso está declarado y no concedido,
`track` descarta el evento en lugar de encolarlo, y no se guarda ni se envía nada. Si la persona lo
activa más tarde, el envío se reanuda sin reiniciar.

Nada de esto afecta a Chrome, que no tiene un permiso así. Y solo se aplica si declaras el permiso:
una extensión que no declara nada no ha ofrecido ningún interruptor, así que no hay nada que
respetar y el SDK envía con normalidad.

El recolector también deduce un país, y en algunos países un estado o una provincia, a partir de la
dirección de cada petición. Mozilla lo cuenta como `locationInfo`, así que el manifiesto de arriba
también lo declara, como un segundo interruptor opcional. Desde 0.4.0 el SDK lo respeta por sí
solo: con la ubicación desactivada y la analítica activada, los eventos se siguen enviando,
marcados para que el recolector no deduzca de ellos ningún país ni región, y el enlace de
desinstalación lleva la misma elección. Desactivar la analítica sigue deteniéndolo todo.

Para ofrecer una vuelta atrás después de que alguien diga que no, pide el permiso desde un clic:

```js
import { getBrowserApi, hasDataConsent, ANALYTICS_DATA_PERMISSION } from "@analyticstrend/extension";

button.addEventListener("click", async () => {
  // Firefox refuses a permission request that did not come from a user action.
  await getBrowserApi().permissions.request({ data_collection: [ANALYTICS_DATA_PERMISSION] });
});

// Anywhere you want to show whether analytics are on:
const on = await hasDataConsent(getBrowserApi());
```

El [ejemplo sencillo](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/plain)
hace exactamente esto, en su popup.

## La diferencia en el seguimiento de desinstalaciones {#the-uninstall-tracking-difference}

Esta es la que muerde.

Chrome recuerda una URL de desinstalación entre reinicios del service worker. **Firefox no.** Su
página de eventos debe volver a llamar a `setUninstallURL` en cada ejecución del script de segundo
plano, o el seguimiento de desinstalaciones deja de funcionar la primera vez que la página se
descarga, lo que ocurre en más o menos un minuto tras la instalación.

Pasar `uninstallTracking: true` a `initBackground` se encarga de ello, porque `initBackground` se
ejecuta en cada inicio del segundo plano en ambos navegadores. Si en cambio llamas tú mismo a
`enableUninstallTracking`, llámalo sin condiciones en el nivel superior:

```js
// Correct on both browsers.
enableUninstallTracking({ writeKey, anonymousId, endpoint });
```

```js
// Works on Chrome forever. Stops working on Firefox within the minute.
browser.runtime.onInstalled.addListener(() => {
  enableUninstallTracking({ writeKey, anonymousId, endpoint });
});
```

`onInstalled` se dispara una vez. En Chrome, la URL que estableció persiste, así que el fallo nunca
se deja ver. En Firefox, la página de eventos se descarga, la URL se olvida y las desinstalaciones
dejan de registrarse en silencio, con un panel que parece estar bien, solo que mal.

## Antes de enviar a AMO {#before-you-submit-to-amo}

Mozilla revisa los complementos a mano, y quien revisa lee tu código fuente. La
[página de política de las tiendas](/es/guide/store-policy) explica lo que buscan y qué escribir en
tu declaración de recopilación de datos.

## Comprobarlo {#verify-it}

Carga el complemento temporalmente desde `about:debugging`, úsalo y luego mira la pantalla Eventos
de tu panel. Después elimínalo y confirma que llega un evento `uninstall`, ya que ese es el camino
que esta página existe para proteger.

Una trampa si declaras `technicalAndInteraction`: un complemento temporal nunca pasa por el flujo de
instalación, así que empieza con ese permiso **no** concedido, y el SDK, como debe, no envía nada.
Pídelo primero desde un clic, como hace el popup de la extensión de ejemplo, o estarás depurando un
silencio que funciona tal como se diseñó.
