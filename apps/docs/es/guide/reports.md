---
description: Qué muestran los informes Resumen, Páginas, Fuentes, Referencias, Eventos, Objetivos, Embudos, Ubicaciones, Dispositivos y Retención, cómo elegir un periodo y filtrarlos, y cómo cuentan.
source: d5f655915a3ee15e
---

# Leer tus informes

Un sitio web tiene diez informes: Resumen, Páginas, Fuentes, Referencias, Eventos, Objetivos,
Embudos, Ubicaciones, Dispositivos y Retención. Una extensión tiene los siete que le corresponden,
sin Páginas, Fuentes ni Referencias. Las aplicaciones y las extensiones también tienen
[Versiones](/es/guide/versions), igual que un sitio web en cuanto envía una versión. Todos muestran
el mismo periodo y los mismos filtros, elegidos en la parte superior de la página, y se mantienen
al pasar de un informe a otro.

Los informes de un sitio web cuentan **visitantes** y los de una extensión **usuarios**. En
ambos casos, uno es un navegador. Una extensión, o un sitio web con el
[almacenamiento](/es/guide/storage) activado, lo reconoce por el identificador aleatorio que el
SDK guarda en el almacenamiento de ese navegador, y quien borra los datos de su sitio vuelve a
empezar como alguien nuevo. Un sitio web con el almacenamiento desactivado, por defecto, lo
reconoce solo durante un día: un visitante que vuelve al día siguiente cuenta otra vez, y nunca
se cuenta como nuevo. La misma persona en un portátil y en un teléfono cuenta como dos. Es el
precio de no identificar a nadie.

## Elegir un periodo {#choosing-a-range}

Elige **7 días**, **30 días**, **90 días**, **12 meses** o **Desde el inicio**, o
**Personalizado…** para elegir el primer y el último día en un calendario. Un periodo predefinido
siempre significa los días que terminan hoy, así que unos «30 días» guardados en marcadores siguen
mostrando los últimos 30 días el mes que viene; un periodo personalizado es fijo. Los días son
días UTC, y hoy cuenta tal como va hasta ahora.

Cada cifra que se puede comparar muestra su cambio respecto al periodo de la misma duración justo
anterior: los 30 días previos para un periodo de 30 días. Desde el inicio no tiene nada antes, así
que no muestra cambio.

Los gráficos muestran un periodo de hasta 90 días por día, de hasta un año por semana (una semana
empieza el lunes) y cualquier periodo más largo por mes. Una semana o un mes que el periodo corta
aparece marcado como **parcial**, para que no se lea como una caída. Cada semana o mes cuenta a
cada visitante una vez, no una vez por día.

## Filtrar {#filtering}

Haz clic en un país, una región, un navegador, un sistema operativo, un tipo de dispositivo, un
canal, una fuente, un medio, una campaña, un contenido, un término, una página de entrada o un
sitio de referencia en cualquier informe para limitar todos los informes a ese valor. El filtro
aparece como una etiqueta en la parte superior de la página; su **×** lo quita, y **Quitar
filtros** los quita todos. Los filtros se combinan: Canadá y Chrome muestra a los visitantes que
estaban en Canadá con Chrome el mismo día. Cada tipo de filtro tiene un solo valor, así que hacer
clic en otro país sustituye al primero. Una región siempre es una región del país filtrado,
porque los nombres de región se repiten entre países.

La dirección de tu navegador guarda el periodo y los filtros, así que un informe filtrado puede
guardarse en marcadores o compartirse con un miembro de tu cuenta. No se abre para nadie más.

Los filtros limitan los recuentos de visitantes en cualquier periodo. También limitan los
**recuentos de eventos**, pero solo en los últimos 90 días, porque un filtro trata del visitante,
y un evento solo puede asociarse con su visitante mientras se conserva el evento en bruto, que son
90 días. Un periodo filtrado que empieza antes muestra todas las cifras de visitantes completas y
dice desde qué día cuentan sus cifras de eventos. Sin filtro, los recuentos de eventos cubren
cualquier periodo.

## Historial importado {#imported-history}

Un sitio que [importó su historial](/es/guide/import) desde Google Analytics, Plausible o Fathom
lo muestra en todos los informes: **Desde el inicio** y cualquier periodo llegan hasta su primer día
importado, y los días importados aparecen sombreados y marcados en los gráficos. Sus visitantes
son totales diarios sumados, así que en varios días importados suman más de lo que sumarían
visitantes distintos. Con un filtro, los días importados se dejan fuera, porque los totales
importados no se pueden dividir por otra dimensión, y el gráfico lo indica.

## Resumen {#overview}

Las cifras principales del periodo: visitantes o usuarios, eventos, visitantes nuevos
(instalaciones, para una extensión) y cuántos estuvieron activos el último día del periodo. Una
extensión también muestra las desinstalaciones, contadas desde la página de desinstalación que
registra el SDK. Un sitio web también muestra sus visitas, su tasa de rebote y la duración media de
la visita: consulta
[visitas, tasa de rebote y duración de la visita](#visits-bounce-rate-and-visit-duration).

Debajo aparecen los visitantes a lo largo del tiempo, los eventos más frecuentes, los países de
los que vienen las visitas, las páginas más vistas de un sitio web, los navegadores, los sistemas
operativos y los tipos de dispositivo, y los eventos más recientes. Cada lista lleva a su informe
completo con su enlace «Ver todo» (por ejemplo, **Ver todas las páginas**). El resumen se
actualiza solo cada minuto mientras está abierto.

## Páginas {#pages}

Las páginas de un sitio web, en dos pestañas:

- **Páginas principales**: las vistas de cada página, su cambio respecto al periodo anterior y
  cuántos visitantes la vieron. Las vistas de página cubren cualquier periodo. Quién vio qué página
  solo se conserva mientras se conservan los eventos en bruto, 90 días, así que la columna de
  visitantes cubre los últimos 90 días y lo indica cuando el periodo es más largo. Con un filtro,
  las vistas de página también cubren los últimos 90 días.
- **Páginas de entrada**: la página a la que llegó cada visitante, con visitantes y visitantes
  nuevos. La primera vista de página del día de un visitante es su página de entrada, guardada
  como su fuente, así que esta pestaña cubre cualquier periodo. Haz clic en una página para
  limitar todos los informes a los visitantes que llegaron a ella.

Las vistas de página en un sitio de una sola página solo cuentan cada página cuando se le indica
al SDK: consulta [aplicaciones de una sola página](/es/guide/install-web#single-page-applications).

## Pantallas {#screens}

Las pantallas de una aplicación, en dos pestañas, como Páginas para un sitio web:

- **Pantallas**: las vistas de cada pantalla, su cambio respecto al periodo anterior y cuántos
  usuarios la vieron, a partir de los eventos `screen_view` que envía tu aplicación (consulta
  [Pantallas](/es/guide/install-app#screens)). Las vistas de pantalla cubren cualquier periodo; la
  columna de usuarios cubre los últimos 90 días, como en Páginas principales.
- **Primeras pantallas**: la pantalla en la que empezó el día de cada usuario, con usuarios y
  usuarios nuevos, en cualquier periodo. Elige un objetivo para ver cuántos de los que empezaron
  en cada pantalla lo alcanzaron, y haz clic en una pantalla para limitar todos los informes a los
  usuarios que empezaron ahí.

## Fuentes {#sources}

De dónde vinieron los visitantes, para sitios web. Agrupa la tabla por:

- **Canal**: el tipo de fuente, como Organic Search, Paid Search, Social, Paid Social, Email,
  AI Assistants, Referral o Direct. AI Assistants son visitas de asistentes de chat, como ChatGPT,
  Perplexity, Gemini o Copilot, lleguen con una referencia o con un enlace etiquetado. Un anuncio
  en el que se hace clic en YouTube es Paid Social cuando el navegador indica que la visita viene
  de allí; etiqueta el enlace del anuncio para asegurarte, y para dar nombre a la campaña.
- **Fuente**: el sitio o la red en sí, como Google o un blog concreto.
- **Medio**: el `utm_medium` con el que se etiquetó un enlace, como `email` o `cpc`, tal como se
  escribió.
- **Campaña**: el `utm_campaign` con el que se etiquetó un enlace.
- **Contenido**: el `utm_content`, que distingue enlaces dentro de una campaña, como un botón de
  cabecera y un enlace de pie de página.
- **Término**: el `utm_term`, normalmente una palabra clave de pago.

Cada etiqueta se guarda tal como se escribió en el enlace, así que `Email` y `email` son dos filas.
Bajo una de las etiquetas, **(not set)** significa que el enlace no tenía esa etiqueta.

Cada fila también tiene sus visitas, su tasa de rebote y su duración de la visita: las visitas que
llegaron por esa vía, según la fuente del día en que empezaron.

Cada visitante tiene una fuente por día: la primera fuente vista ese día, con **(direct)** solo
cuando no llegó nada mejor. **(not set)** significa que el SDK no envió nada en qué basarse: un
SDK anterior a 0.2.0, o uno con la captura desactivada.

Elige un **objetivo** para añadir dos columnas: sus conversiones y la tasa de conversión, que es
la parte de las visitas diarias llegadas por esa vía en las que ocurrió el objetivo. El gráfico de
arriba dibuja entonces esa tasa a lo largo del tiempo para cada fila, o sus conversiones.
Referencias, Páginas de entrada, Ubicaciones, Dispositivos y Versiones ofrecen la misma opción.

Los recuentos de visitantes son en directo. Los totales de eventos y las tasas de conversión se
cuentan cada hora, así que la hora más reciente puede no estar aún en ellos.

## Referencias {#referrals}

Los sitios externos que enviaron visitantes, para sitios web: cada uno por nombre y dirección,
como Reddit · reddit.com, o solo por su dirección para un sitio sin nombre conocido. Cada uno
muestra sus visitantes, sus visitantes nuevos y su cambio. Haz clic en un sitio para filtrar por
él, y la página muestra entonces las páginas a las que llegaron sus visitantes.

Aquí solo están las visitas con un sitio de referencia. Las visitas escritas a mano, desde
marcadores o que llegaron solo por un enlace etiquetado están en Fuentes.

## Visitas, tasa de rebote y duración de la visita {#visits-bounce-rate-and-visit-duration}

Para sitios web: el Resumen muestra las cifras del periodo, y Fuentes, Referencias y Páginas de
entrada muestran las de cada fila.

- **Una visita** es la actividad de un visitante hasta que pasan 30 minutos sin nada, la misma
  regla que usan los Recorridos. Pertenece al día en que empezó y, en Páginas de entrada, a la
  página en la que empezó, así que una segunda visita en el mismo día también cuenta allí.
- **La duración de la visita** es cuánto tiempo estuvieron visibles sus páginas, tal como lo
  informa el SDK web desde 0.6.0 (consulta [el tiempo visible](/es/reference/web-sdk#visible-time)).
  Una visita de un SDK más antiguo, o con la señal desactivada, cuenta desde su primer evento hasta
  el último, así que una visita de una sola página cuenta como 0 segundos. La cifra que se muestra
  es la media.
- **Un rebote** es una visita con una sola vista de página, nada más que sigas y menos de 10
  segundos visible. Una visita de un SDK más antiguo que vio una sola página es un rebote, dure lo
  que dure. **La tasa de rebote** es la parte de las visitas que rebotaron; una bajada se muestra
  como buena.
- **Menos de 5 visitas** muestra el recuento, y un guion para la tasa de rebote y la duración,
  para que un sitio pequeño nunca pueda señalar a nadie.

Sin filtro, estas cifras cubren cualquier periodo desde que se empezaron a contar las visitas, cosa
que indica un periodo más largo («Las visitas se cuentan desde…»). Con un filtro se cuentan a
partir de los eventos en bruto, que se guardan 90 días, y la página dice desde cuándo.

## Eventos {#events}

Los cinco eventos más activos a lo largo del tiempo, luego cada nombre de evento que ha recibido
el proyecto, con su recuento, su parte del total y su cambio, y debajo los últimos eventos según
llegaron. Es la pantalla que conviene revisar primero tras instalar: si un evento no está aquí, no
llegó. [Registrar eventos](/es/guide/events) muestra cómo enviar los tuyos, desde un sitio web o
una extensión.

## Objetivos {#goals}

Un objetivo es una acción que importa: un evento, como `newsletter_signup`; un evento con una
propiedad, como `affiliate_click` donde `store` es `amazon`; o, en un sitio web, una página, como
`/thank-you`, o todas las páginas bajo una, como `/recipes/*`. Un proyecto puede tener hasta 20.
Los miembros con Escritura o Admin los definen en esta página.

Cada objetivo muestra sus **conversiones**, los días de visitante en que ocurrió, sus
**realizaciones**, cada vez que ocurrió, y su **tasa de conversión** sobre todos los días de
visitante, con el cambio respecto al periodo anterior. Haz clic en un objetivo para ver qué fuentes,
o en una extensión qué lugares, convierten.

Un objetivo nuevo se cuenta a partir de los últimos 90 días de eventos, y la página dice «Contando
los últimos 90 días…» hasta que termina. Cambiar lo que cuenta un objetivo vuelve a empezar su
historial desde los últimos 90 días; cambiarle el nombre, no.

[Objetivos](/es/guide/goals) tiene un ejemplo resuelto de cada tipo y explica cómo leer un objetivo
en Fuentes y en los demás desgloses.

## Embudos {#funnels}

Un embudo son de dos a ocho objetivos en orden, como abrir una receta y luego guardarla, con una
ventana de 1 hora, 1 día o 7 días. Muestra cuántos visitantes alcanzaron cada paso después del
anterior, dentro de la ventana del primero, y qué parte de ellos siguió.

Los embudos cuentan a partir de los eventos de los últimos 90 días, así que un periodo más largo
dice desde cuándo. Un paso alcanzado por menos de 5 visitantes aparece como «menos de 5», y sus
porcentajes como un guion, para que un sitio pequeño nunca pueda señalar a nadie. Solo se muestran
totales: nunca quién.

[Embudos](/es/guide/funnels) explica paso a paso cómo crear uno, desde sus objetivos hasta elegir su
ventana.

## Recorridos {#journeys}

Lo que hace la gente en secuencia, por visitas: desde el inicio de cada visita, después de un paso
que elijas o antes de uno, leyendo hacia atrás. Cada columna es un paso, dibujado como un flujo,
con sus seis páginas o eventos más habituales, Otros y cuántas visitas terminaron ahí. Hacer clic
en un paso sigue las visitas que pasaron por él. Un paso o un movimiento hecho por menos de 5
visitas no se muestra, y los recorridos cuentan a partir de los últimos 90 días de eventos.

[Recorridos](/es/guide/journeys) tiene un ejemplo de cada forma de leerlos.

## Exportar {#exporting}

Cada tabla de informe tiene un enlace **Descargar CSV** debajo. El archivo contiene todas las filas
del informe, no solo la página de 15 que hay en pantalla, con las mismas columnas, para el mismo
periodo, filtros, objetivo y pestaña. Sus primeras líneas dicen de qué es. Los números se escriben
como números, así que una tasa de conversión del 12 % es `0.12`, y un paso de embudo alcanzado por
menos de 5 visitantes se queda en «fewer than 5». Cualquiera que pueda leer un informe puede
descargarlo.

Un Admin también puede descargar los eventos en bruto, desde **Ajustes → Exportar eventos sin
procesar**: cada evento de los últimos 7, 30 o 90 días, con su hora, nombre, cliente, país y
propiedades. El identificador de cada visitante se sustituye por un token que solo coincide dentro
de ese archivo, así que dos exportaciones no se pueden cruzar y ningún token puede asociarse con un
navegador.

## Desde un asistente de IA {#from-an-ai-assistant}

Un asistente de IA puede leer los mismos informes por MCP, con un token de acceso personal que
permita un Admin: los totales que muestran estas pantallas, nunca eventos en bruto ni
identificadores, y los pasos de embudo por debajo de 5 visitantes ocultos como aquí. Consulta
[conectar un asistente de IA](/es/guide/connect-ai).

## Ubicaciones {#locations}

Los países, con sus visitantes, su parte y su cambio. Haz clic en un país para filtrar por él, y la
página pasa a mostrar los estados, provincias o territorios de ese país. Las regiones se registran
para los 21 países que aparecen en [Lo que recopila](./what-is-analyticstrend.md), donde la base de
datos de ubicación las nombra con fiabilidad; cualquier otro país muestra solo su total. Los
visitantes sin país ni región registrados, por ser de antes de que se registraran, por venir de un
navegador que no quiso compartir su ubicación o por enviarse desde un servidor, se cuentan en una
nota bajo la tabla.

Sobre la tabla, un mapa sombrea cada país según sus visitantes, en un máximo de cinco franjas
nombradas en la leyenda, calculadas de nuevo para cada periodo, para que un sitio pequeño y uno
grande usen todos los tonos. Haz clic en un país, o llega a él con las flechas y pulsa Intro, para
filtrar por él; el mapa muestra entonces las regiones de ese país, y **← Mundo** vuelve atrás. Los
países demasiado pequeños para dibujarse a escala mundial, como Singapur, siguen en la tabla, y el
mapa dice cuántos hay. Sus formas vienen de [Natural Earth](https://www.naturalearthdata.com/), que
es de dominio público, y las sirve AnalyticsTrend: el mapa no hace ninguna solicitud a nadie más.

La pestaña **Idiomas** enumera los idiomas en los que los navegadores de tus visitantes piden las
páginas, por su nombre, como portugués, con sus visitantes, su parte y su cambio. Los filtros pasan
de una pestaña a otra, y así se responden entre sí: filtra por un país y la pestaña Idiomas
enumera lo que leen sus visitantes; filtra por un idioma y la pestaña Países muestra en el mapa
dónde se lee. Los idiomas se registran desde el 12 de octubre de 2026, y los visitantes de antes, o
cuyo navegador no envió ninguno, se cuentan en una nota bajo la tabla. Las conversiones de cada
objetivo también se desglosan por idioma.

## Dispositivos {#devices}

Navegadores, sistemas operativos y tipos de dispositivo, cada uno un informe propio. Un navegador
basado en Chrome, como Brave o Edge, aparece con su propio nombre cuando dice cuál es. Quien usó dos
navegadores en el periodo cuenta en ambos, así que las partes pueden sumar un poco más del 100 %.
Los visitantes de antes de que se registraran los dispositivos, y los eventos enviados desde un
servidor, no tienen ninguno y se cuentan en la nota bajo la tabla.

## Versiones {#versions}

Qué versiones usa la gente, con qué rapidez se impone una nueva versión, y cada informe para una
versión, para comparar versiones. Consulta [Versiones](/es/guide/versions).

## Retención {#retention}

De los visitantes o usuarios vistos por primera vez en una semana dada, cuántos volvieron en cada
semana posterior. Cada fila son los recién llegados de una semana y cada columna las semanas
transcurridas. Un guion es una semana que aún no ha ocurrido. La retención necesita al menos una
semana completa de actividad antes de tener algo que comparar.

Los filtros se aplican aquí, así que la retención puede leerse para un país o un navegador. El
periodo no: las cohortes se cuentan por la semana de la primera visita de cada visitante.
