---
description: Enviar eventos desde una aplicación móvil, de escritorio, de servidor o un juego por HTTP, sin SDK, y qué responder en los formularios de privacidad de App Store y Google Play.
source: 18ecde0527135c30
---

# Instalar en una aplicación

Una aplicación móvil, de escritorio, de servidor o un juego no necesita ningún SDK. Envía sus
eventos al [recolector](/es/reference/collector-api) por HTTP, en un solo lote JSON, y llegan a los
mismos informes que los de un sitio web o una extensión. Cada plataforma de abajo tiene un ejemplo
ejecutable que hace las mismas cuatro cosas, para poder compararlos línea a línea: lee la clave de
escritura, guarda un identificador anónimo aleatorio, envía sus eventos en un solo lote y reintenta
un envío fallido con los mismos ID de evento.

## 1. Crear un proyecto de aplicación {#_1-create-an-app-project}

Desde **Proyectos**, elige **Nuevo proyecto** y después **Una aplicación**. Su pantalla
**Instalación** muestra la clave de escritura y el código para cada lenguaje de abajo con la clave
ya incluida. Un proyecto de aplicación acepta peticiones desde cualquier lugar, con o sin cabecera
`Origin`: su clave de escritura es su credencial, y solo puede
[escribir](/es/guide/projects#the-write-key).

## 2. Enviar un lote {#_2-send-a-batch}

```json
{
  "writeKey": "wk_your_key_here",
  "client": "app",
  "clientVersion": "my-app-1.0.0",
  "appVersion": "2.4.0",
  "anonymousId": "5f0c6c0e-7f7e-4a51-9d0b-1f9f3c1b2a77",
  "os": "iOS",
  "deviceType": "mobile",
  "events": [
    { "id": "0b6f4c2e-7a1d-4f0e-9c8b-2d3e4f5a6b7c", "name": "app_opened", "ts": "2026-10-15T09:00:00.000Z" }
  ]
}
```

Envíalo con `POST` a `https://analyticstrend.com/v1/collect` con `content-type: application/json`.

- **`client`** es siempre `"app"`.
- **`appVersion`** es la versión de tu propia aplicación, para distinguir las versiones en
  [Versiones](/es/guide/versions).
- **`os`** y **`deviceType`** dicen en qué se ejecuta la aplicación, porque el User-Agent de una
  aplicación nativa no nombra ninguno de los dos. `os` es `"iOS"`, `"Android"`, `"macOS"`,
  `"Windows"`, `"Linux"` o `"ChromeOS"`, y `deviceType` es `"mobile"`, `"tablet"` o `"desktop"`.
  Nunca una versión ni un modelo. Un valor fuera de estas listas se omite, no se rechaza. Una
  aplicación en una webview, como una aplicación Tauri, también puede enviarlos; se usa primero el
  User-Agent de la webview.
- **El `id` de cada evento** se crea una sola vez, cuando ocurre el evento. Reintenta un error de
  red o un `5xx` con el mismo cuerpo, para que el recolector guarde cada evento una sola vez. No
  reintentes un `4xx`: volver a enviarlo no ayudaría.

Los nombres de eventos siguen las [reglas de nombres](/es/guide/naming), y todos los límites están
en la página de [límites](/es/reference/limits).

## iOS y macOS {#ios-and-macos}

El [ejemplo en Swift](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-swift)
es un solo archivo para copiar en una aplicación de iOS o macOS. Usa solo `URLSession`, guarda el
identificador anónimo en un archivo (una aplicación lo guarda en `UserDefaults`) y declara `"iOS"` o
`"macOS"` al compilar, con un iPad como tableta. Envía desde una tarea en segundo plano para que la
interfaz nunca espere a la red.

## Android {#android}

El [ejemplo en Kotlin](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-kotlin)
usa `HttpURLConnection`, que Android tiene, así que su clase `Analytics` funciona sin cambios en una
aplicación Android. Guarda el identificador anónimo en `SharedPreferences` y envía fuera del hilo
principal, por ejemplo desde una corrutina en `Dispatchers.IO` o un trabajo de `WorkManager`.

## Aplicaciones de escritorio {#desktop-apps}

- **Tauri:** el [ejemplo en Tauri](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-tauri)
  envía desde el lado Rust de la aplicación. La página llama a un comando `track`, y el
  identificador anónimo vive en la carpeta de datos de la aplicación.
- **Rust:** el [ejemplo en Rust](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-rust)
  es el mismo cliente por separado, para cualquier aplicación nativa.
- **.NET:** el [ejemplo en C#](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-dotnet)
  usa `HttpClient`, para una aplicación WPF, WinUI o .NET MAUI.

## Servidores {#servers}

Los ejemplos en [Node](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-node)
y [Python](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-python)
envían desde un servidor, sin nada más que la biblioteca estándar. Un servidor envía
`"location": false`, porque su dirección no es la de su usuario, y no envía `os` ni `deviceType`,
porque su sistema tampoco es el de su usuario. Cuando actúa en nombre de uno de los usuarios de tu
aplicación, envía el identificador anónimo de ese usuario, para que el evento se una al resto de su
actividad.

## Juegos {#games}

El [ejemplo en C#](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-dotnet)
se traslada a Unity: guarda el identificador anónimo en `PlayerPrefs` y envía con
`UnityWebRequest`. El lote es el mismo.

## El identificador anónimo {#the-anonymous-id}

El identificador anónimo es la forma en que AnalyticsTrend cuenta a las personas, así que créalo una
vez, al azar (un UUID), guárdalo y envía siempre el mismo. Nunca uses una dirección de correo, un ID
de cuenta, el identificador de publicidad (el IDFA en iOS, el ID de publicidad en Android),
`identifierForVendor` ni el Android ID. Cualquiera de ellos convertiría tus datos en datos
personales, y podría cruzarse con otros datos de un modo en que un valor aleatorio no puede.

## Pantallas {#screens}

Cuando aparece una pantalla, envía un evento `screen_view` con el nombre de la pantalla como
`$screen`:

```json
{ "id": "…", "name": "screen_view", "ts": "2026-10-17T09:00:02.000Z", "props": { "$screen": "Note editor" } }
```

Envíalo donde se muestra la pantalla: desde el `onAppear` de una vista de SwiftUI, el `onResume` de
una actividad de Android o un destino de Compose, una ventana o ruta de escritorio, o la carga de
una escena de un juego. Todos los ejemplos de arriba tienen un `screen()` que lo hace.

Nombra cada pantalla como lo harías ante un compañero, con el mismo nombre cada vez que aparece:
`Notes`, `Note editor`, `Settings › Account`. El nombre se guarda tal como se envía, hasta 128
caracteres, así que `NoteEditor` y `Note editor` son dos pantallas. **Nunca** pongas el nombre de una
persona, el título de una nota, una dirección de correo o un ID en el nombre de una pantalla: se
guardaría con tu analítica.

Tu aplicación tiene entonces [Pantallas](/es/guide/reports#screens) donde un sitio web tiene
Páginas, con **Pantallas**, las más vistas, y **Primeras pantallas**, la pantalla con la que empezó
el día de cada usuario. Una pantalla puede ser un [objetivo](/es/guide/goals#the-kinds), y
[Recorridos](/es/guide/journeys) puede mostrar solo pantallas. Un servidor no tiene pantallas, así
que no envía ninguna.

## Desinstalaciones {#uninstalls}

El primer evento de un usuario es su instalación, que aparece en el Resumen como
**Instalaciones (primeras aperturas)**. Una desinstalación se cuenta cuando tu aplicación envía un
evento `uninstall`. Un desinstalador de escritorio puede enviar uno antes de eliminar la aplicación;
una aplicación móvil se elimina sin ejecutar nada, así que las aplicaciones de iOS y Android nunca
envían uno.

## Producción, preproducción y desarrollo {#production-staging-and-development}

Envía las compilaciones de desarrollo y de preproducción a un proyecto propio, para que las pruebas
nunca cuenten como usuarios. Elige la clave de escritura según la configuración de compilación:

- **iOS y macOS:** un archivo `.xcconfig` por configuración (`Debug.xcconfig`,
  `Release.xcconfig`), cada uno con su propia clave, leída a través de `Info.plist`:

  ```
  // Debug.xcconfig
  ANALYTICSTREND_WRITE_KEY = wk_your_development_key
  ```

  ```swift
  let writeKey = Bundle.main.object(forInfoDictionaryKey: "AnalyticsTrendWriteKey") as! String
  ```

  con `AnalyticsTrendWriteKey` definido como `$(ANALYTICSTREND_WRITE_KEY)` en `Info.plist`.
- **Android:** un `buildConfigField` por tipo de compilación, con `buildFeatures { buildConfig = true }`:

  ```kotlin
  buildTypes {
      debug { buildConfigField("String", "ANALYTICSTREND_WRITE_KEY", "\"wk_your_development_key\"") }
      release { buildConfigField("String", "ANALYTICSTREND_WRITE_KEY", "\"wk_your_production_key\"") }
  }
  ```

  y luego `BuildConfig.ANALYTICSTREND_WRITE_KEY`.
- **Extensiones, sitios web y páginas de Tauri construidos con Vite** (WXT y CRXJS también lo usan):
  `.env.development` y `.env.production` contienen cada uno `VITE_ANALYTICSTREND_WRITE_KEY`, que se
  lee como `import.meta.env.VITE_ANALYTICSTREND_WRITE_KEY`. Plasmo hace lo mismo con variables
  `PLASMO_PUBLIC_`.

Más sobre esto en [Proyectos](/es/guide/projects#production-staging-and-development). Los testers
beta son usuarios reales: mantenlos en producción, con una versión preliminar como `2.5.0-beta.1`.

## Privacidad en App Store y Google Play {#app-store-and-google-play-privacy}

Lo que recopila AnalyticsTrend, para los formularios de privacidad de las tiendas. Tus propios
eventos pueden recopilar más: responde también por ellos.

**Los App Privacy details de Apple:**

- **Identifiers: Device ID**, por el identificador anónimo aleatorio. No vinculado a la identidad
  del usuario y no usado para rastreo.
- **Usage Data: Product Interaction**, por los eventos que envías. No vinculado a la identidad del
  usuario y no usado para rastreo.
- **Location: Coarse Location**, solo si dejas la ubicación activada. Omítelo cuando cada lote
  envía `"location": false`.
- La finalidad de cada uno es **Analytics**.

**El formulario Data safety de Google Play:**

- **App activity: App interactions**, por los eventos que envías.
- **Device or other IDs**, por el identificador anónimo aleatorio.
- **Location: Approximate location**, solo si dejas la ubicación activada.
- Cada uno se recopila, no se comparte, para **Analytics**, y se cifra en tránsito. Ninguno está
  vinculado a la identidad del usuario.

## Comprobarlo {#verify-it}

Ejecuta tu aplicación y luego mira la pantalla Eventos de tu panel. Para probar un lote sin
proyecto, el repositorio de ejemplos tiene un recolector simulado que comprueba cada lote con las
mismas reglas del recolector.
