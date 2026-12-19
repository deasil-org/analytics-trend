---
description: La API HTTP del recolector, para enviar eventos desde una plataforma sin SDK.
source: c9b7768779f8641d
---

# API HTTP del recolector

Los SDK son la forma admitida de enviar eventos, y se encargan por ti de la cola, los reintentos y
la deduplicación. Esta página es para todo lo demás: una aplicación móvil, de escritorio, de
servidor o un juego, o comprobar a mano que una clave de escritura funciona.
[Instalar en una aplicación](/es/guide/install-app) explica el envío desde cada plataforma, con
ejemplos ejecutables.

## `POST /v1/collect` {#post-v1-collect}

```
POST https://analyticstrend.com/v1/collect
Content-Type: application/json
```

Cualquier origen puede llamarlo desde un navegador; la clave de escritura es la única credencial, y
solo puede [escribir](/es/guide/projects#the-write-key).

```bash
curl https://analyticstrend.com/v1/collect \
  -H "content-type: application/json" \
  -d '{
    "writeKey": "wk_your_key_here",
    "client": "web",
    "clientVersion": "my-app-1.0.0",
    "anonymousId": "5f0c6c0e-7f7e-4a51-9d0b-1f9f3c1b2a77",
    "events": [
      { "id": "0b6f4c2e-1", "name": "settings_opened", "ts": "2026-09-28T14:03:11.000Z", "props": { "tab": "privacy" } }
    ]
  }'
```

### El lote {#the-batch}

| Campo | Obligatorio | Qué es |
| --- | --- | --- |
| `writeKey` | sí | La clave de escritura del proyecto. |
| `client` | sí | `"web"`, `"extension"` o `"app"`: una aplicación es cualquier cosa que envía sin SDK. |
| `clientVersion` | sí | Lo que envía: tu propia cadena de versión sirve. Hasta 64 caracteres. |
| `appVersion` | no | La versión del producto que se mide, como tú la nombres, para [Versiones](/es/guide/versions). Hasta 64 caracteres, guardada tal como se envía. |
| `anonymousId` | sí, salvo desde `web` | Un identificador aleatorio por instalación o navegador, de hasta 64 caracteres. Un lote `web` puede omitirlo, para contarse sin guardar nada en el dispositivo. |
| `location` | no | `false` para no guardar país ni región de este lote, como hace un servidor que envía en nombre de un usuario. |
| `os` | no | En qué se ejecuta una aplicación, ya que el User-Agent de una aplicación nativa no nombra nada: `"iOS"`, `"Android"`, `"macOS"`, `"Windows"`, `"Linux"` o `"ChromeOS"`. Solo se usa cuando el User-Agent no nombra ningún sistema. |
| `deviceType` | no | `"mobile"`, `"tablet"` o `"desktop"`. Solo se usa junto con `os`. |
| `events` | sí | De 1 a 100 eventos. |

`anonymousId` es la forma en que AnalyticsTrend cuenta a las personas, así que genéralo una vez, al
azar, guárdalo y envía siempre el mismo. Nunca uses una dirección de correo, un ID de cuenta ni
nada más que identifique a una persona: convertiría tus datos en datos personales, y podría
cruzarse con otros datos de un modo en que un valor aleatorio no puede.

Un lote `web` sin `anonymousId` se cuenta como un sitio web con el almacenamiento desactivado:
por un hash del secreto del día, el proyecto, la dirección IP y el User-Agent, solo para ese
día. Consulta [Cuándo activar el almacenamiento](/es/guide/storage).

### Cada evento {#each-event}

| Campo | Obligatorio | Qué es |
| --- | --- | --- |
| `name` | sí | Coincide con `^[a-z0-9_]{1,64}$`. Consulta [los nombres](/es/guide/naming). |
| `ts` | sí | Cuándo ocurrió, como marca de tiempo ISO 8601, a menos de 7 días de ahora. |
| `id` | no | Un ID único para este evento, de hasta 64 caracteres. Envía el mismo ID cuando reintentes. |
| `props` | no | Un objeto con tus propias propiedades, de hasta 2048 bytes en JSON. |

La entrega por una red es al menos una vez: una petición puede tener éxito y su respuesta perderse
de todos modos. Con un `id`, el recolector guarda el evento una sola vez por muchas veces que
llegue, así que envía siempre uno y mantenlo igual entre reintentos.

Las claves que empiezan por `$` están reservadas para lo que capturan los propios SDK. Solo se
aceptan las documentadas, como `$path` y `$referrer`; cualquier otra clave `$` hace rechazar el
evento. Una aplicación envía una por sí misma: `$screen`, la pantalla que muestra, en un evento
`screen_view` (consulta [Pantallas](/es/guide/install-app#screens)).

`page_engagement` es el registro del SDK web de cuánto tiempo estuvo visible una página, con
`$engaged_ms`: un número entero de milisegundos de 1000 a 1.800.000. Un `$engaged_ms` fuera de ese
intervalo, o en cualquier otro evento, se descarta y el evento se conserva. El evento se guarda, se
usa para la duración de las visitas y la tasa de rebote, y no se cuenta en ningún otro sitio: no es
un evento de tus informes, ni un paso, ni un objetivo, y nunca hace activo a un visitante.

`form_submit` es el registro del SDK web de que se envió un formulario, desde 0.7.0 y solo cuando el
sitio activa `formSubmissions`, con `$form`: el `id` del formulario, o su `name` cuando no tiene id,
de hasta 64 caracteres. Nunca un campo, un valor ni la dirección a la que se envía el formulario.
Consulta [los envíos de formularios](/es/reference/web-sdk#form-submissions).

### Respuestas {#responses}

| Estado | Significado | ¿Reintentar? |
| --- | --- | --- |
| `202` | Aceptado. El cuerpo dice qué se guardó y qué no. | No |
| `400` | El propio lote está mal formado: sin clave de escritura, un `client` incorrecto, sin eventos o más de 100. | No |
| `401` | Clave de escritura desconocida: incorrecta o renovada. | No |
| `402` | La cuenta lleva 30 días sin plan desde que terminó su prueba o su suscripción. No se guarda nada. Consulta [Cuando termina una prueba](/es/guide/plans-and-usage#when-a-trial-ends). | No |
| `408`, `429`, `5xx` | Vuelve a intentarlo más tarde, con los mismos ID de evento. Un `429` significa que el proyecto envió más de 50 eventos por segundo, o una misma dirección más de 10; su cabecera `Retry-After` dice cuántos segundos esperar. | Sí |

Un `202` no demuestra que se guardara cada evento. Un evento incorrecto no hace rechazar el lote:

```json
{
  "accepted": 1,
  "rejectedNames": ["event_number_201"],
  "invalidEvents": [{ "index": 2, "error": "event ts must be an ISO timestamp for event opened" }]
}
```

- `accepted` cuenta los eventos guardados por esta petición. Un duplicado reintentado no se vuelve
  a contar.
- `rejectedNames` son los nombres rechazados porque el proyecto ya tiene 200 distintos.
- `invalidEvents` son los eventos que no pasaron la validación, por su posición en `events`.
- `filtered: "bot"` significa que la petición venía de un rastreador o de un navegador headless, y
  no se guardó nada de ella. Una petición de una biblioteca HTTP como curl o Node nunca se trata
  como un bot, ya que enviar desde un servidor está admitido; simplemente no registra navegador ni
  dispositivo.
- `filtered: "origin"` significa que el proyecto lista quién puede enviarle eventos, y el `Origin`
  de esta petición no está en la lista, o no tenía ninguno. No se guardó nada de ella. Consulta
  [Limitar qué sitios pueden enviar eventos](/es/guide/projects#limit-which-sites-can-send-events).
- `filtered: "paused"` significa que la cuenta superó su punto de pausa este mes, y no se guardó
  nada de la petición hasta el día uno del mes siguiente o un plan mayor, como en
  `{ "accepted": 0, "rejectedNames": [], "invalidEvents": [], "filtered": "paused" }`. Consulta
  [Cuando se pausa la recopilación](/es/guide/plans-and-usage#when-collection-pauses).

## `GET /v1/uninstall` {#get-v1-uninstall}

Lo usa el SDK de extensiones como la página que abre un navegador cuando se elimina una extensión,
con `k` igual a la clave de escritura y `u` al identificador anónimo. Responde `204`, le llegue lo que
le llegue, salvo que el proyecto tenga una página de desinstalación: entonces, una vez contada la
desinstalación, responde `302` hacia esa página, tal como se guardó, sin llevar nada de la consulta
y sin referente. Consulta [Abrir una página después de una desinstalación](/es/guide/projects#after-an-uninstall).

## Lo que el recolector deduce de cada petición {#what-the-collector-works-out-from-each-request}

Además del lote, el recolector lee tres cosas de una petición, guarda solo lo que deduce de ellas y
descarta el resto:

- **La dirección IP**, para un país, y en 21 países una región: un estado, una provincia o un
  territorio de una lista fija, nunca una ciudad. La dirección en sí no se guarda.
- **Las cabeceras `User-Agent` y `Sec-CH-UA`**, para una familia de navegador, una familia de
  sistema operativo y un tipo de dispositivo, nunca una versión. Las cabeceras en sí no se guardan.
  Cuando no nombran ningún sistema, como ocurre con las de una aplicación nativa, se usan en su
  lugar los `os` y `deviceType` del lote, y no se registra ningún navegador.
- **La cabecera `Accept-Language`**, para el idioma principal del navegador, como `pt` a partir de
  `pt-BR,pt;q=0.9`, de una lista fija de códigos. La cabecera en sí no se guarda.

No se conserva nada más de la petición. El registro de peticiones guarda solo su método y su ruta.
La lista completa de lo que se recopila está en
[Lo que recopila](/es/guide/what-is-analyticstrend#what-it-collects).

## Límites {#limits}

Cada límite que aplica el recolector está en la página de [límites](/es/reference/limits).
