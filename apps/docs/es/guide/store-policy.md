---
description: "Qué decirles a Chrome Web Store y Mozilla Add-ons sobre AnalyticsTrend: sin código remoto, qué recopila, dónde se guardan los datos y lo que nunca hace."
source: 2cca246c7cddb062
---

# Política de las tiendas y privacidad

La analítica de una extensión es una cuestión de cumplimiento antes que de producto. Esta página
explica qué decir a cada tienda, y por qué una integración de AnalyticsTrend se aprueba sin
complicaciones.

## Chrome Web Store {#chrome-web-store}

Importan dos políticas.

**Nada de código remoto.** Manifest V3 exige que todo el código ejecutable vaya dentro del paquete
de la extensión. Un fragmento de analítica convencional descarga su propio script en tiempo de
ejecución, lo que es código remoto y motivo de rechazo. Este SDK es una dependencia incluida en el
paquete. No se descarga ni se ejecuta nada; el único tráfico de red son datos, enviados a una
dirección documentada.

**La User Data Policy** te exige declarar lo que recopilas, usarlo solo como declaraste y limitarlo a
lo que necesita la función anunciada. Lo que recopila una integración de AnalyticsTrend:

| Se recopila | Cómo declararlo |
| --- | --- |
| Un identificador aleatorio generado en el primer arranque, guardado en el almacenamiento propio de tu extensión | No permite identificar a una persona, y no se deriva ni del dispositivo ni de la persona |
| Los nombres de eventos y las propiedades que eliges enviar | Lo que de verdad envíes, que depende de ti |
| Un país, y en 21 países una región (un estado, una provincia o un territorio), deducidos de la dirección de la petición, que después se descarta | Ubicación aproximada: nunca más precisa que un estado o una provincia |
| La familia del navegador, la familia del sistema operativo y el tipo de dispositivo, leídos del User-Agent de la petición, que después se descarta | No permite identificar a una persona; nunca una versión ni un modelo |
| El idioma principal del navegador, como es, leído de la cabecera Accept-Language de la petición, que después se descarta | No permite identificar a una persona; nunca una región ni la lista completa de preferencias |
| La versión de tu extensión, tomada de su manifiesto | No trata sobre la persona: es tu propio número de versión |

Nada de eso permite identificar a una persona **a menos que lo hagas posible** adjuntando tus
propios datos de usuario a las propiedades de los eventos. La [guía de nombres](/es/guide/naming)
te pide que no lo hagas, y este es el motivo: tu declaración describe lo que recopila el SDK, y deja
de ser exacta en cuanto pones una dirección de correo en una propiedad.

En la sección de recopilación de datos de la ficha, una integración que sigue estas indicaciones
declara **Location**, por el país y la región, y **User activity**, porque los eventos que envías
registran lo que hace la gente en tu extensión y los ejemplos de Chrome para esa casilla incluyen
los clics. Nada más de la lista se aplica: ninguna información que identifique a una persona,
ningún dato de salud, ningún dato financiero, ninguna información de autenticación, ninguna
comunicación personal, ningún historial web y ningún contenido de sitios web. El
[asistente de declaración para las tiendas](https://analyticstrend.com/tools/store-disclosure) da
las mismas respuestas, y el bloque del manifiesto de Firefox, para cualquier otra cosa que recoja
tu extensión.

## Complementos de Mozilla {#mozilla-add-ons}

Mozilla revisa a mano, y una persona lee tu código fuente. Aquí eso juega a tu favor: una
dependencia incluida que hace una sola petición documentada se evalúa rápido, mientras que un
fragmento ofuscado que descarga un script remoto es justo lo que deja un complemento retenido
durante semanas.

Tres cosas que tener listas.

**La URL de una política de privacidad**, obligatoria para cualquier complemento que transmita
datos. Tiene que decir qué se recopila y adónde va.

**El código fuente para la revisión.** Si publicas una compilación empaquetada o minificada,
Mozilla puede pedir el código fuente original y las instrucciones de compilación. Nada en este SDK
lo impide. No hay ofuscación ni carga de código en tiempo de ejecución.

**Una declaración de recopilación de datos.** Obligatoria para los complementos nuevos desde noviembre
de 2025, y para todos los complementos a lo largo de 2026. La analítica es
`technicalAndInteraction`, incluido el idioma del navegador, que Mozilla acepta solo como permiso
opcional, mostrado como un interruptor cuando alguien instala tu complemento.

Mozilla cuenta el país y la región como `locationInfo`, una categoría propia, así que decláralo
también como opcional. Desde el SDK 0.4.0 es un interruptor aparte que se respeta: alguien que
desactiva la ubicación y deja la analítica activada se sigue contando, sin país ni región.

Ese interruptor es una elección real, y Firefox no la impone por ti: registra la respuesta y deja el
resto a tu extensión. El SDK la respeta: si la respuesta es no, no se guarda nada y no se envía
nada. Así que en Firefox este producto es de exclusión voluntaria para quien instala tu complemento,
y tus cifras allí cuentan solo a las personas que lo dejaron activado. La
[guía de instalación para Firefox](/es/guide/install-firefox) tiene el manifiesto y el código para
volver a ofrecerlo más adelante.

## Residencia de los datos {#data-residency}

Los datos se almacenan en Canadá.

## Lo que esto nunca hace {#what-this-never-does}

- Sin cookies.
- Sin huella digital, por canvas ni de ninguna otra forma.
- Sin identidad entre extensiones ni entre sitios. El identificador es exclusivo de la extensión o
  el sitio que lo generó, así que la misma persona usando dos de tus productos son dos
  identificadores sin relación. Es una propiedad de cómo está construido, no una promesa de
  política.
- Sin almacenamiento de direcciones de red. Una dirección se usa de forma transitoria para deducir
  un país y una región, y después se descarta.
- Sin contar a un usuario de Firefox que desactivó la analítica en los ajustes del complemento, ni,
  por defecto, a un navegador que envía Global Privacy Control cuando el navegador deja que la
  extensión lo vea. Firefox y Brave lo hacen; Chrome no muestra la señal al segundo plano de una
  extensión.
- Sin venta ni cesión de datos a nadie.
