---
description: "Referencia de @analyticstrend/extension, el SDK para extensiones de Chrome y Firefox: initBackground, track, flush, consentimiento y seguimiento de desinstalaciones."
source: 3c066fb4c3dfa82f
---

# Referencia del SDK de extensiones

`@analyticstrend/extension`. Chromium y Firefox, un solo paquete.

## `initBackground(options)` {#initbackground-options}

Llámalo en el nivel superior de tu script de segundo plano, en cada inicio. Devuelve un cliente de
inmediato. No lo esperes con `await`: Chrome no ejecuta un service worker que use `await` de nivel
superior, y entonces la extensión no envía nada.

```js
const analytics = initBackground({
  writeKey: "wk_...",
  uninstallTracking: true,
});
```

| Opción | Tipo | Por defecto | Notas |
| --- | --- | --- | --- |
| `writeKey` | `string` | obligatoria | En la pantalla Ajustes de tu panel. Pública por diseño. |
| `endpoint` | `string` | `https://analyticstrend.com` | Un recolector distinto del de AnalyticsTrend. |
| `appVersion` | `string` | la `version` del manifiesto | La versión de tu extensión, para [Versiones](/es/guide/versions). Desde 0.6.0 se envía la del manifiesto cuando no indicas ninguna. |
| `uninstallTracking` | `boolean` | `false` | Registra la URL de desinstalación en cada inicio. Necesario para que funcione bien en Firefox: consulta más abajo. La página que abre luego el navegador se elige en la configuración del proyecto. |
| `onError` | `(error) => void` | ninguno | Solo para diagnóstico. Nunca lanza errores ni cambia el comportamiento. |
| `respectGlobalPrivacyControl` | `boolean` | `true` | Mientras el navegador envía Global Privacy Control, no se envía ni se guarda nada. Pon `false` solo tras una postura legal meditada. Consulta [más abajo](#global-privacy-control). |
| `clearDataOnGlobalPrivacyControl` | `boolean` | `false` | Borra también el identificador y la cola guardados cuando aparece la señal. Se ignora cuando la señal no se respeta. |
| `consent` | `() => boolean \| Promise<boolean>` | ninguno | El interruptor propio de tu extensión. Se consulta antes de cada evento y cada envío; cualquier cosa que no sea `true`, un error o una promesa rechazada cuenta como desactivado. Consulta [más abajo](#your-own-consent-switch). |

Devuelve `{ track, flush, enabled, consentChanged }`, de forma síncrona. Su escucha de mensajes se
conecta antes de que la función devuelva, así que no se pierde un evento de un content script que
despierta a un segundo plano suspendido. Los eventos se envían unos cinco segundos después de
registrarse, espaciando los intentos mientras el recolector falla, y lo que siga en cola se envía en
el siguiente inicio del segundo plano.

### Por qué `uninstallTracking` va aquí {#why-uninstalltracking-belongs-here}

Chrome recuerda una URL de desinstalación entre reinicios del service worker; Firefox la olvida
cuando la página de eventos se descarga. Registrarla desde `initBackground` significa que ocurre en
cada inicio del segundo plano en ambos navegadores, así que la diferencia deja de importar.
Registrarla en cambio desde un manejador `onInstalled` funciona para siempre en Chrome y deja de
funcionar en Firefox en menos de un minuto.

## Global Privacy Control {#global-privacy-control}

Desde 0.3.0, el SDK comprueba Global Privacy Control antes de cada evento, junto con el
consentimiento de recopilación de datos de Firefox, y no envía nada mientras esté presente. Es en la
medida de lo posible: la señal está pensada para sitios web, y no todos los navegadores la exponen
al segundo plano de una extensión.

El identificador solo se crea una vez que se permite la recopilación. La URL de desinstalación se
borra en cuanto la recopilación deja de estar permitida, por la señal o por un consentimiento
retirado, y se vuelve a registrar cuando se reanuda. `await client.enabled()` indica si se está
contando algo. Las dos opciones funcionan como en el [SDK web](/es/reference/web-sdk#global-privacy-control).

## El interruptor de ubicación de Firefox {#firefox-s-location-toggle}

Desde 0.4.0, si tu manifiesto declara `locationInfo` como permiso opcional de recopilación de datos
y la persona lo ha desactivado, los eventos se siguen enviando, cada lote marcado con
`location: false`, y el recolector no deduce de la petición ningún país ni región. El enlace de
desinstalación lleva la misma elección. Se comprueba en cada envío, así que un cambio de opinión se
aplica sin reiniciar, y `hasLocationConsent(api)` te dice la respuesta actual. Una extensión que no
lo declara, y cualquier extensión de Chrome, no se ve afectada. Consulta la
[guía de instalación para Firefox](/es/guide/install-firefox) para el manifiesto.

## Tu propio interruptor de consentimiento {#your-own-consent-switch}

Desde 0.5.0, `consent` deja que decida el ajuste propio de tu extensión, en cualquier navegador.
Chrome no tiene una opción integrada para la analítica, así que así es como una extensión pregunta
primero allí.

```js
const analytics = initBackground({
  writeKey: "wk_...",
  uninstallTracking: true,
  consent: async () => (await chrome.storage.local.get("shareUsage")).shareUsage === true,
});

// After the person changes the setting:
analytics.consentChanged();
```

Se consulta antes de cada evento y cada envío, junto con el consentimiento de Firefox y Global
Privacy Control, y todos tienen que permitirlo. Mientras diga que no, los eventos se descartan en
lugar de encolarse, no se crea ningún identificador y se borra el enlace de desinstalación.
Cualquier cosa que no sea `true`, un error o una promesa rechazada cuenta como no.
`consentChanged()` hace que el enlace de desinstalación siga un cambio al momento; no envía nada.

## `client.track(name, props?)` {#client-track-name-props}

Encola un evento. Devuelve una promesa que se resuelve cuando el evento queda guardado.

```js
analytics.track("session_saved", { itemCount: 12 });
```

No lo esperes con `await` en un camino en el que una persona está esperando. Las operaciones de la
cola se serializan, así que un `track` lanzado durante un envío lento espera a que termine ese
envío. Está pensado para llamarlo y olvidarse.

El nombre debe coincidir con `^[a-z0-9_]{1,64}$`. Un nombre no válido se informa a través de
`onError` y nunca entra en la cola, así que no puede afectar a los eventos encolados a su lado.

## `client.flush()` {#client-flush}

Envía todo lo encolado. Siempre se resuelve, nunca se rechaza, ni siquiera cuando la red no
funciona, y eso es lo que permite llamarlo sin riesgo desde un temporizador sin `catch`.

Rara vez lo necesitas. `initBackground` vacía la cola al arrancar, y la cola se envía sola cuando
llega a 50 eventos.

## `trackFromContentScript(name, props?)` {#trackfromcontentscript-name-props}

Envía un evento desde un content script o un popup al contexto de segundo plano, que es el dueño de
la cola.

```js
trackFromContentScript("popup_opened", { source: "toolbar" });
```

Devuelve de inmediato y nunca lanza errores. Si no hay ninguna escucha de segundo plano activa (el
service worker aún está arrancando, o la extensión se está recargando), el evento se descarta en
lugar de encolarse, porque un content script no tiene ningún sitio duradero donde guardarlo.

## `enableUninstallTracking(options)` {#enableuninstalltracking-options}

Registra la URL de desinstalación directamente. Es preferible `uninstallTracking: true` en
`initBackground`.

```js
enableUninstallTracking({ writeKey, anonymousId, endpoint });
```

Si lo llamas tú mismo, llámalo sin condiciones en cada inicio del segundo plano, nunca dentro de
`onInstalled`.

## `getBrowserApi()` {#getbrowserapi}

Devuelve el espacio de nombres `browser` de Firefox o `chrome` de Chromium, el que exista. Lanza un
error con un mensaje claro fuera de un contexto de extensión.

## `getOrCreateAnonymousId(api)` {#getorcreateanonymousid-api}

Lee el identificador guardado, y genera y guarda uno en la primera llamada.

Es una comprobación seguida de una acción. Llamarlo a la vez desde dos contextos puede generar dos
identificadores, de los que gana uno. En un uso normal no hay competencia, porque solo
`initBackground` lo llama y un navegador ejecuta un único contexto de segundo plano a la vez.

## Lo que garantiza el SDK {#what-the-sdk-guarantees}

- **Un cierre no hace perder nada.** Los eventos se guardan antes de cualquier envío, así que un
  service worker suspendido a mitad de envío no cuesta nada.
- **Nada se envía dos veces.** El progreso se registra tras cada lote, así que un reinicio continúa
  en lugar de repetir.
- **La cola tiene un límite.** Con 500 eventos se descartan los más antiguos, y se conserva el
  comportamiento más reciente en lugar de un principio desfasado.
- **Los reintentos se espacian.** Tras un envío fallido, el reintento automático espera 30
  segundos, así que un navegador sin conexión no hace una petición por evento.
