---
description: "Todos los límites que aplica el recolector de AnalyticsTrend: nombres de eventos, tamaño de propiedades, lotes, eventos al mes y ritmo de envío, y qué pasa en cada uno."
source: ab705e80c40ca25c
---

# Límites del recolector

Cada límite de esta página lo aplica el recolector y se comparte con ambos SDK desde una sola
definición, así que la cifra documentada y la cifra aplicada no pueden separarse.

| Límite | Valor | Qué pasa en el límite |
| --- | --- | --- |
| Nombre de evento | `^[a-z0-9_]{1,64}$` | Se rechaza y se informa; el resto del lote se acepta igualmente |
| Propiedades por evento | 2048 bytes de JSON | El evento se rechaza y se informa |
| Eventos por lote | 100 | El SDK divide automáticamente las colas más largas |
| Eventos al mes | Según el plan: de 100.000 a 5.000.000 | Avisos al 80 % y al 100 %; la recopilación se pausa por encima del 120 % hasta el mes siguiente. Consulta [Planes y uso](/es/guide/plans-and-usage) |
| Eventos por segundo, por proyecto | 50 por segundo, picos de 500 | Respuesta `429` con `Retry-After`; los SDK reintentan |
| Eventos por segundo, desde una misma dirección a un proyecto | 10 por segundo, picos de 200 | Respuesta `429` con `Retry-After`; los SDK reintentan |
| Nombres de eventos distintos por proyecto | 200 | Los nombres nuevos por encima del tope se rechazan y se informan |
| Longitud de la clave de escritura | 64 caracteres | Más larga se rechaza |
| Longitud del identificador anónimo | 64 caracteres | Más largo se rechaza |
| Desfase del reloj | 7 días en cualquier dirección | Más allá, el evento se rechaza en lugar de archivarse en el día equivocado |
| Profundidad de la cola | 500 eventos | Los más antiguos se descartan primero |
| Longitud de un valor capturado | 64 caracteres | El SDK lo recorta antes de enviarlo |
| Longitud de una ruta capturada | 128 caracteres | El SDK la recorta antes de enviarla |
| Conservación de los eventos sin procesar | 90 días | Después se eliminan. Los agregados diarios se conservan indefinidamente |
| Datos de una cuenta sin plan | Se eliminan 60 días después de que termine su prueba o su suscripción | Los proyectos y las claves de escritura se mantienen. Consulta [Cuando termina una prueba](/es/guide/plans-and-usage#when-a-trial-ends) |

## Por qué los valores capturados tienen un tope {#why-captured-values-are-bounded}

Las propiedades que el SDK captura por ti salen del mismo presupuesto de 2048 bytes que tus propias
propiedades. Sin tope, un enlace que alguien etiquetara con cinco kilobytes de UTM haría que tu
evento superara ese límite y se rechazara: tus datos perdidos por nuestra comodidad. Con las
longitudes de arriba, todo lo capturado cabe en la mitad del presupuesto, y el resto es tuyo.

Las rutas tienen el tope más largo porque recortar una ruta es peor que acortar un valor: dos
páginas distintas que comparten un prefijo largo se fundirían en una sola fila en todos los
informes, mientras que una etiqueta de campaña recortada sigue siendo reconocible.

## Los rechazos son por evento, no por lote {#rejections-are-per-event-not-per-batch}

Un evento mal formado no hace perder los noventa y nueve que viajaban con él. El recolector los
filtra, acepta el resto e informa de lo que descartó y por qué.

Solo un **sobre** mal formado (una clave de escritura incorrecta, un campo client que falta) hace
rechazar la petición entera, porque en ese caso nada de lo que contiene puede atribuirse a nadie.

## Por qué existe el tope de nombres distintos {#why-the-distinct-name-cap-exists}

Doscientos es generoso para eventos con nombre y de inmediato restrictivo para los generados.
Existe para detectar pronto `saved_session_${id}`, antes de que un proyecto tenga cien mil nombres
de eventos por los que nadie puede agrupar. Consulta [los nombres](/es/guide/naming#the-distinct-name-limit).

## Por qué la ventana de desfase del reloj es de siete días {#why-the-clock-skew-window-is-seven-days}

Porque una cola duradera significa que los eventos llegan tarde por diseño: un portátil sin
conexión, un service worker suspendido, un dispositivo con la hora mal. Siete días cubren los tres
casos. Los agregados se recalculan lo bastante atrás como para incluir todo lo que admite la
ventana, así que un evento tardío sigue cayendo en el día correcto en lugar de aceptarse y no
contarse nunca.
