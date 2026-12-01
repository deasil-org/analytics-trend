---
description: Cómo leer lo que hacen los visitantes en secuencia, desde el inicio de una visita, después de un paso o antes de uno, dibujado como un flujo, con un ejemplo de cada caso.
source: 092b72f79235b7e1
---

# Recorridos

Un recorrido es lo que hace la gente en orden: la página a la que llega, la página siguiente, el
evento después de esa. Mientras que un [embudo](/es/guide/funnels) pregunta cuántos alcanzaron pasos
que nombras de antemano, la página **Recorridos** muestra los pasos que la gente dio de verdad, para
que encuentres los caminos por los que no se te habría ocurrido preguntar.

Los recorridos se dibujan como un flujo. Cada columna es un paso, cada bloque una página o un
evento, tan alto como las visitas que lo alcanzaron, y las bandas entre columnas muestran cuántas
pasaron de uno al siguiente. Al señalar un bloque o una banda se ven sus cifras; una tabla con las
mismas cifras está a un clic, en **Tabla**, y en un teléfono los pasos se enumeran uno debajo de
otro.

## Visitas y pasos {#visits-and-steps}

- **Una visita** es la actividad de un visitante hasta que pasan 30 minutos sin nada. El siguiente
  paso después de eso empieza una visita nueva. Una visita se cuenta en el periodo por su primer
  paso.
- **Un paso** es una vista de página, nombrada por su ruta, como `/pricing`, una vista de pantalla
  de una aplicación, nombrada por su pantalla, como `Note editor`, o cualquier otro evento, nombrado
  por su nombre de evento, como `signup`. En una extensión, cada paso es un evento.
- **Las repeticiones se unen.** Recargar una página, o enviar el mismo evento dos veces seguidas, es
  un solo paso.
- **Solo páginas**, en un sitio web, deja fuera los eventos y muestra solo las páginas. En una
  aplicación es **Solo pantallas**, que muestra solo las pantallas.

Cada columna muestra sus seis pasos más habituales y **Otros** para el resto, y dice cuántas visitas
terminaron ahí.

## Desde la entrada {#from-entry}

El primer paso de cada visita y luego los cuatro siguientes. Responde a cómo llega la gente y adónde
va después.

Un sitio de recetas ve que la mayoría de las visitas empiezan en `/` y un tercio de ellas siguen a
`/recipes/lemon-pasta`, mientras que las visitas que empiezan en `/blog/knife-skills` terminan casi
siempre ahí. El artículo del blog atrae a gente, y envía a pocos a otra parte.

## Después de un paso {#after-a-step}

Elige un paso, o un [objetivo](/es/guide/goals), y mira qué hicieron las visitas después de la
primera vez que lo alcanzaron. Responde a qué hace la gente a continuación.

Un sitio web elige `/pricing`. La columna siguiente muestra `/signup` para algunos,
`/docs/guide/install-web` para otros, y muchos que terminan en los precios. Si la columna de la
documentación es grande, la gente quiere saber cómo funciona antes de registrarse.

Una extensión elige `popup_opened`. La columna siguiente muestra `settings_opened` y
`export_started`, y cuántos cerraron la ventana emergente sin hacer nada, paso a paso.

## Antes de un paso {#before-a-step}

Elige un paso o un objetivo, y mira los pasos que llevaron a la primera vez que una visita lo
alcanzó, leyendo hacia atrás: la última columna es tu paso, la anterior lo que vino justo antes, y
así sucesivamente. Responde a qué lleva hasta él.

Un sitio web elige su objetivo **Registrado**. Las columnas anteriores muestran qué páginas leyó la
gente por el camino, como `/pricing` y luego `/signup`, o un artículo, luego la página de inicio y
luego el registro.

## Leer el flujo {#reading-the-flow}

Cada columna es un paso. Un paso muestra su parte del inicio: de las visitas de la primera columna
(la última, leyendo hacia atrás). **Abandono** en una columna son las visitas que no fueron más allá
del paso anterior; leyendo hacia atrás, **Sin paso anterior** son las visitas que empezaron ahí.
**Otros** es cada paso más allá de las filas mostradas.

- **Barras o Tarjetas:** dos formas de dibujar el mismo recorrido. Las barras muestran el flujo con
  más claridad; las tarjetas dan más espacio al nombre de cada paso. La elección se guarda en el
  enlace, así que un enlace compartido abre la misma vista.
- **Selecciona un paso** para seguir su camino: el camino queda sólido, todo lo demás se atenúa, y
  las columnas posteriores (anteriores, leyendo hacia atrás) cuentan solo las visitas que pasaron
  por él. Selecciona un paso de la columna siguiente para ir más lejos; **Quitar la selección**
  vuelve a empezar. Señalar un paso muestra su camino sin seleccionarlo.
- **+** añade un paso en el extremo, hasta 8; **−** quita el paso del extremo, hasta 3.
- **Filas por paso** muestra de 3 a 10 pasos en cada columna antes de Otros.
- **Ocultar eventos** deja un paso fuera de cada visita, así que el paso siguiente sube. Útil para
  un evento que se dispara entre cada página, como un desplazamiento o un latido. El paso en el que
  empieza o termina un recorrido no se puede ocultar.

## Lo que no se muestra {#what-is-not-shown}

Un paso, una banda, Otros o un Abandono alcanzado por menos de 5 visitas no se muestra, a ninguna
profundidad ni con ningún paso oculto, para que nadie pueda ser señalado en un sitio pequeño. Un
paso por debajo de 5 se cuenta en Otros; una banda por debajo de 5 se cuenta en la banda hacia
Otros. Los recorridos se cuentan a partir de los eventos en bruto, que se guardan 90 días, así que
un periodo más largo cuenta sus últimos 90 días y lo indica.

Un asistente de IA también puede pedir los recorridos, como `get_journeys`: consulta las
[herramientas MCP](/es/reference/mcp-tools).
