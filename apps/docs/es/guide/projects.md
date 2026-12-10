---
description: Crear un proyecto, para qué sirve su clave de escritura, renovarla y eliminar un proyecto.
source: 7e13a3988c418966
---

# Proyectos y claves de escritura

Un proyecto es un sitio web, una extensión de navegador o una aplicación: una aplicación móvil,
de escritorio, de servidor o un juego que envía eventos por HTTP. Cada uno tiene su propia clave
de escritura, sus propios informes y sus propios límites. Una extensión y el sitio que la vende
son dos proyectos, normalmente en la misma cuenta.

## Crear un proyecto {#creating-a-project}

Desde **Proyectos**, elige **Nuevo proyecto**, ponle un nombre e indica si es un sitio web, una
extensión de navegador o una aplicación. La elección decide las palabras que usan los informes,
visitantes para un sitio web y usuarios para los demás, y si se cuentan las instalaciones y
desinstalaciones: se cuentan para una extensión y una aplicación. Necesita el rol Escritura.

El proyecto se abre en su pantalla **Instalación**, que muestra la clave de escritura y los pasos
de instalación para ese tipo de proyecto. Hasta que llega el primer evento, el Resumen te remite
a ellos.

## La clave de escritura {#the-write-key}

La clave de escritura, que empieza por `wk_`, es la forma en que el SDK dice a qué proyecto
pertenece un evento. Es **pública por diseño**: va dentro de tu extensión o tu página, donde
cualquiera puede leerla. Solo permite que un navegador *envíe* eventos a ese único proyecto. No
puede leer nada de vuelta y no abre nada en tu cuenta.

Cópiala desde **Instalación** o **Ajustes** en el `init` del SDK. Consulta las guías de
instalación para [Chrome](/es/guide/install-chrome), [Firefox](/es/guide/install-firefox),
[sitios web](/es/guide/install-web) y [aplicaciones](/es/guide/install-app).

## Producción, preproducción y desarrollo {#production-staging-and-development}

Crea un proyecto por entorno: un proyecto de producción y, a su lado, uno de desarrollo (o de
preproducción) en la misma cuenta. Así, los clics de prueba nunca llegan a tus cifras reales, y
cada proyecto conserva sus propios objetivos y su propio cupo de nombres de evento, de modo que
una compilación de depuración que inventa nombres no puede agotar el de producción. Elige la
clave de escritura según la configuración de compilación, para que una compilación de
publicación solo pueda enviar a producción:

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
- **Extensiones, sitios web y páginas de Tauri construidos con Vite** (WXT y CRXJS también lo
  usan): `.env.development` y `.env.production` guardan cada uno `VITE_ANALYTICSTREND_WRITE_KEY`,
  que se lee como `import.meta.env.VITE_ANALYTICSTREND_WRITE_KEY`. Plasmo hace lo mismo con
  variables `PLASMO_PUBLIC_`.

Un canal beta es distinto: son usuarios reales con una versión aún por publicar, así que mantenlo
en producción y distínguelo por su versión, como `2.5.0-beta.1`. Consulta
[Versiones preliminares](/es/guide/versions#pre-releases).

## Limitar qué sitios pueden enviar eventos {#limit-which-sites-can-send-events}

Como la clave de escritura es pública, alguien puede copiar tu fragmento en su propio sitio, y
sus visitantes cuentan entonces como tuyos. Cada proyecto puede indicar quién puede enviarle
eventos. Abre los **Ajustes** del proyecto y rellena **Dominios permitidos**.

- **Un sitio web** lista nombres de host, uno por línea. `example.com` permite ese host, en
  cualquier puerto y por http o https. `*.example.com` permite sus subdominios, pero no
  `example.com` en sí, así que lista ambos si usas los dos. `localhost` se puede listar para
  pruebas.
- **Una extensión** lista sus ID: las 32 letras de su dirección en la Chrome Web Store o en Edge
  Add-ons. Una misma extensión tiene un ID distinto en cada tienda, así que lista ambos.
- **Firefox y Safari** dan a una extensión una dirección nueva en cada instalación, así que no se
  puede listar ningún ID para ellos. **Aceptar eventos de Firefox y Safari** está activado por
  defecto. Deja pasar cualquier extensión de Firefox o Safari, no solo la tuya.

Una lista vacía acepta eventos de cualquier sitio, y así empieza cada proyecto. Los eventos de
cualquier otro lugar se rechazan y no se guarda nada de ellos. El recolector responde
`filtered: "origin"`, así que el SDK no reintenta.

Los ajustes también muestran de dónde llegaron los eventos en los últimos 30 días, cuántos se
aceptaron y cuántos se rechazaron, con un botón **Permitir** junto a cada uno. Cuando llegan
eventos de más de un dominio, o se rechazan, el resumen lo indica.

**Lo que no puede hacer.** Esto evita que tu fragmento se reutilice en el sitio de otra persona,
y el tráfico suelto de copias de tu extensión. No puede detener a alguien que envía eventos desde
un script, porque un script puede decir que viene de cualquier dominio.

**Enviar desde un servidor.** Una solicitud hecha fuera de un navegador no lleva origen. En
cuanto un proyecto tiene una lista, esas solicitudes se rechazan, así que un proyecto que también
recibe eventos desde un servidor debe dejar su lista vacía.

## Abrir una página después de una desinstalación {#after-an-uninstall}

Un proyecto de extensión puede enviar a las personas a algún lugar cuando quitan la extensión: una
página que les pregunte qué les pareció, o qué probar en su lugar. Abre la **Configuración** del
proyecto y completa **Después de una desinstalación** con una dirección https.

El enlace de desinstalación que registra el SDK apunta a AnalyticsTrend. Cuando el navegador lo
abre, AnalyticsTrend cuenta la desinstalación y luego lleva el navegador a tu página. Tu página no
recibe nada de la persona: ni clave de escritura, ni identificador anónimo, ni referente. Agrega tus
propios parámetros `utm_` a la dirección si quieres ver estas visitas en los informes de tu sitio.

Si lo dejas vacío, el navegador abre una página en blanco, como antes. Elegir una página no cambia
cómo se cuentan las desinstalaciones.

**Solo para quien permite los datos de uso.** Cuando alguien desactivó las estadísticas, o su
navegador envía Global Privacy Control, el SDK borra el enlace de desinstalación: no se cuenta
nada y no se abre ninguna página.

## Renovar la clave {#rotating-the-key}

Renueva la clave en **Ajustes** si se está usando para enviar basura a tu proyecto. La clave
nueva funciona al instante y **la antigua deja de aceptarse al instante**, así que cada copia
instalada que aún tenga la clave antigua se queda en silencio hasta que se actualice. Para una
extensión, eso significa hasta que tus usuarios instalen una versión con la clave nueva. Por eso
la pantalla te pide confirmar.

Renovar la clave necesita el rol Escritura.

## Eliminar un proyecto {#deleting-a-project}

En **Ajustes**, un admin puede eliminar un proyecto escribiendo su nombre. Sus eventos, sus
totales diarios y su clave de escritura se van con él. No se puede deshacer.

## Cuánto tiempo se guardan los datos {#how-long-data-is-kept}

Los eventos individuales se guardan 90 días y luego se eliminan. Los totales diarios y los
recuentos de usuarios activos se guardan indefinidamente, así que el historial de los informes
sobrevive cuando el detalle caduca. La página de [límites](/es/reference/limits) enumera el resto.
