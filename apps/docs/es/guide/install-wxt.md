---
description: "Añade AnalyticsTrend a una extensión WXT, con el módulo de analítica de WXT o directamente con el SDK de extensiones, para Chrome y Firefox desde un solo proyecto."
source: e7ea2598cb041a81
---

# Instalar con WXT

[WXT](https://wxt.dev) construye por ti el manifiesto, el segundo plano y cada página de la
extensión, para Chrome y Firefox desde un solo proyecto. AnalyticsTrend encaja de dos formas:

- **Con el módulo de analítica de WXT.** `@analyticstrend/wxt-analytics` es un proveedor para él.
  Llama a `analytics.track` desde cualquier página, popup o content script, y activa o desactiva la
  analítica con el propio interruptor de WXT.
- **Directamente.** Llama tú mismo al SDK de extensiones, dentro de `defineBackground`.

Ambas conservan lo que garantiza el SDK: los eventos sobreviven a un segundo plano suspendido, se
respeta la elección de recopilación de datos de Firefox y se pueden registrar las desinstalaciones.

## Empezar desde la plantilla {#start-from-the-template}

```bash
npx giget@latest gh:deasil-org/analytics-trend-integrations/templates/wxt my-extension
cd my-extension
cp .env.example .env
npm install
```

Pon tu clave de escritura en `.env` y luego ejecuta `npm run dev`. La
[plantilla](https://github.com/deasil-org/analytics-trend-integrations/tree/main/templates/wxt)
usa el módulo de analítica, y su popup tiene un interruptor «Share anonymous usage».

## Con el módulo de analítica de WXT {#with-wxt-s-analytics-module}

```bash
npm install @analyticstrend/wxt-analytics @analyticstrend/extension @wxt-dev/analytics@0.5.4
```

::: warning Usa @wxt-dev/analytics 0.5.4 con npm
Las versiones 0.5.5 y 0.5.6 publican un script `postinstall` de desarrollo que falla con npm, así
que la instalación se detiene. pnpm omite los scripts de instalación de las dependencias y funciona
con cualquiera de ellas.
:::

Añade el módulo, y el bloque de Firefox, en `wxt.config.ts`:

```ts
import { defineConfig } from "wxt";

export default defineConfig({
  modules: ["@wxt-dev/analytics/module"],
  manifest: ({ browser }) => ({
    permissions: ["storage"],
    ...(browser === "firefox" && {
      browser_specific_settings: {
        gecko: {
          id: "your-extension@example.com",
          strict_min_version: "140.0",
          data_collection_permissions: {
            required: ["none"],
            optional: ["technicalAndInteraction", "locationInfo"],
          },
        },
      },
    }),
  }),
});
```

Después el proveedor, en `app.config.ts`:

```ts
import { analyticsTrend } from "@analyticstrend/wxt-analytics";

export default defineAppConfig({
  analytics: {
    enabled: storage.defineItem<boolean>("local:analytics-enabled", { fallback: true }),
    providers: [
      analyticsTrend({ writeKey: import.meta.env.WXT_ANALYTICSTREND_WRITE_KEY, uninstallTracking: true }),
    ],
  },
});
```

El interruptor de WXT está desactivado por defecto, así que nombra un elemento `enabled` como
arriba, o llama a `analytics.setEnabled(true)` cuando la persona acepte. En ambos casos el
proveedor lo sigue: mientras está desactivado, no se envía ni se guarda nada, y se borra el enlace
de desinstalación.

Envía eventos desde cualquier lugar:

```ts
import { analytics } from "#analytics";

analytics.track("popup_opened");
```

### Lo que llega a AnalyticsTrend {#what-reaches-analyticstrend}

El módulo de WXT adjunta a cada evento más de lo que recopila AnalyticsTrend. El proveedor lo
descarta.

| WXT entrega al proveedor | Qué pasa |
| --- | --- |
| `track`: el nombre del evento y sus propiedades | Se envían como el evento y sus propiedades |
| Un clic registrado automáticamente: etiqueta, id, clase | Se envían |
| Un clic registrado automáticamente: texto y enlace | Se descartan. En un sitio web son el contenido de ese sitio y una dirección completa |
| `page(url)` | `page_viewed`, con `path` solo para las páginas propias de la extensión; una página de un sitio web no lleva ruta |
| `identify`: un ID de usuario y propiedades | Se ignoran. El SDK conserva su propio identificador aleatorio |
| Idioma, pantalla, referente, dirección, título, sesión, versión del navegador | Nunca se envían |

Los nombres de eventos siguen las [reglas de nombres](/es/guide/naming): letras minúsculas,
dígitos y guiones bajos. Un nombre que las incumple se descarta.

La `version` del manifiesto va con cada lote, para [Versiones](/es/guide/versions).

## Directamente, sin el módulo {#directly-without-the-module}

```ts
// entrypoints/background.ts
import { initBackground } from "@analyticstrend/extension";

export default defineBackground(() => {
  const analytics = initBackground({
    writeKey: import.meta.env.WXT_ANALYTICSTREND_WRITE_KEY,
    uninstallTracking: true,
  });
  analytics.track("background_started");
});
```

::: danger Dentro de main(), nunca en el nivel superior
WXT importa el archivo de segundo plano en Node durante la compilación, para leer sus opciones. El
código de su nivel superior se ejecuta entonces, en Node, no en el navegador. `main()` se ejecuta en
cada inicio del segundo plano y no puede ser `async`, lo que le va bien a `initBackground`: de todos
modos no debe esperarse.
:::

Desde un popup o un content script, usa `trackFromContentScript`, como en la
[guía de Chrome](/es/guide/install-chrome#_4-track-from-a-popup-or-content-script). El
[ejemplo directo](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/wxt-direct)
hace ambas cosas.

## Compilar para cada tienda {#build-for-each-store}

```bash
wxt build                  # Chrome, in .output/chrome-mv3
wxt build -b firefox --mv3 # Firefox, in .output/firefox-mv3
```

WXT compila Firefox como Manifest V2 salvo que se le indique otra cosa. `--mv3` coincide con el
resto de estas guías. El [asistente de declaración para las tiendas](https://analyticstrend.com/tools/store-disclosure)
da las respuestas para la Chrome Web Store y el bloque de Firefox, y la
[página de política de las tiendas](/es/guide/store-policy) las explica.
