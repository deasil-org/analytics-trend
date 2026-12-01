---
description: Cómo definir un objetivo a partir de un evento, una propiedad de evento o una página, con ejemplos resueltos, y cómo leer conversiones, realizaciones y tasas de conversión.
source: 8c1aef06b3c82eeb
---

# Objetivos

Un objetivo es una acción que te importa: un registro, un enlace de compra seguido, una página de
agradecimiento alcanzada. Una vez que es un objetivo, AnalyticsTrend cuenta cuántas veces ocurre y
cuántos visitantes lo hacen, y muestra qué fuentes, páginas, países y dispositivos convierten mejor.

Un proyecto puede tener hasta 20 objetivos. Los miembros con Escritura o Admin añaden uno con
**Nuevo objetivo**, en la página **Objetivos** del proyecto, y cambian o eliminan uno desde el menú
al final de su fila; cualquiera que pueda leer el proyecto los ve.

## Los tipos {#the-kinds}

Un objetivo cuenta uno de estos:

| Tipo | Cuenta | Ejemplo |
| --- | --- | --- |
| **Un evento** | cada evento con ese nombre | `newsletter_signup` |
| **Un evento con una propiedad** | ese evento, solo cuando una propiedad tiene un valor | `affiliate_click` donde `store` es `amazon` |
| **Una página**, para un sitio web | las vistas de esa página, o de cada página bajo ella | `/thank-you`, o `/recipes/*` |
| **Una pantalla**, para una aplicación | las vistas de esa pantalla, o de cada pantalla cuyo nombre empieza por ella | `Settings`, o `Settings*` |

## Ejemplos {#examples}

### Un registro {#a-signup}

Tu sitio envía `newsletter_signup` cuando se envía el formulario (consulta
[registrar eventos](/es/guide/events)):

```js
analytics.track("newsletter_signup", { placement: "footer" });
```

En **Objetivos**, pulsa **Nuevo objetivo** y rellena el formulario:

- **Nombre**: Registro en la newsletter
- **Cuenta**: Un evento
- **Nombre del evento**: `newsletter_signup`

Deja **Propiedad** y **Valor** vacíos, para que cuente cada registro, esté donde esté el formulario.

### Un enlace de compra a una sola tienda {#a-purchase-link-to-one-store}

Un sitio de recetas enlaza a varias tiendas y solo quiere Amazon. Envía:

```js
analytics.track("affiliate_click", { store: "amazon" });
```

El objetivo es el evento con una propiedad:

- **Nombre**: Clic en Amazon
- **Cuenta**: Un evento
- **Nombre del evento**: `affiliate_click`
- **Propiedad**: `store`, **Valor**: `amazon`

El valor se compara exactamente, como texto, así que `amazon` no coincide con `Amazon`, y un número
enviado como `7` coincide con el valor `7`.

### Un enlace a otro sitio, sin escribir código {#a-link-to-another-site-without-writing-code}

Con [los eventos de enlace](/es/reference/web-sdk#link-events) activados, cada enlace seguido a otro
sitio envía `outbound_click` con el nombre de host del sitio en `$host`. Un objetivo puede
coincidir con él:

- **Nombre del evento**: `outbound_click`
- **Propiedad**: `$host`, **Valor**: `www.amazon.ca`

`$host`, `$file`, de `file_download`, y `$form`, de `form_submit`, son las únicas propiedades
propias de AnalyticsTrend con las que puede coincidir un objetivo. Así, la descarga de un archivo
concreto es el evento `file_download` con `$file` igual a su nombre, como `price-list.pdf`.

### Un formulario enviado, sin escribir código {#a-form-sent-without-writing-code}

Con [los envíos de formulario](/es/reference/web-sdk#form-submissions) activados, cada formulario
enviado manda `form_submit` con el `id` del formulario, o su `name`, en `$form`. Un objetivo para
un formulario:

- **Nombre del evento**: `form_submit`
- **Propiedad**: `$form`, **Valor**: `newsletter`

Cuenta que el formulario se envió, no que tu servidor aceptara lo que contenía. Cuando esa
diferencia importa, como en un registro, envía un evento propio una vez que haya salido bien.

### Una página alcanzada {#a-page-reached}

El objetivo de un sitio web puede ser una página, contada a partir de sus vistas:

- **Nombre**: Formulario de contacto enviado
- **Cuenta**: Una página
- **Página**: `/thank-you`

Termina la página con `*` para contar cada página bajo ella: `/recipes/*` cuenta `/recipes/lasagna`
y `/recipes/soup/winter`, pero no `/recipes` en sí. Un `*` solo puede ir al final.

Un objetivo de página necesita vistas de página. La etiqueta script las envía, y el paquete también
con `pageViews: "history"`; consulta [instalar en un sitio web](/es/guide/install-web#_2-initialise-once).

### Una pantalla alcanzada {#a-screen-reached}

El objetivo de una aplicación puede ser una pantalla, contada a partir de los eventos `screen_view`
que envía. Un objetivo de pantalla:

- **Nombre**: Ajustes abiertos
- **Cuenta**: Una pantalla
- **Pantalla**: `Settings`

Termina la pantalla con `*` para contar cada pantalla cuyo nombre empieza por ella: `Settings*`
cuenta `Settings` y `Settings › Account`. Un `*` solo puede ir al final. Consulta
[Pantallas](/es/guide/install-app#screens) para enviarlas.

## Ingresos {#revenue}

Un objetivo de evento también puede sumar una propiedad del evento como ingresos: el importe de una
compra, por ejemplo. En **Propiedad de ingresos**, indica la propiedad, como `amount`, y elige la
**Moneda** en la que está. Envía el importe en la unidad principal de la moneda, como número o como
texto que se lea como número:

```js
analytics.track("checkout_completed", { amount: 19.99 });
```

El objetivo muestra entonces sus ingresos junto a sus conversiones, y cada desglose con el objetivo
elegido muestra los de cada fila: qué campaña, fuente o página de entrada trajo el dinero, no solo
a las personas. Un objetivo tiene una sola moneda, y los importes se suman tal como se envían, sin
convertirse nunca; una tienda que vende en dos monedas crea un objetivo para cada una. Un evento
sin un importe utilizable sigue contando como conversión y no suma nada a los ingresos.

Una cifra de ingresos de menos de 5 conversiones aparece como un guion, en el panel, en el CSV y por
MCP: con un solo comprador, los ingresos de una fila serían lo que pagó esa persona. Envía solo el
importe, nunca un número de pedido ni nada sobre el comprador. Añadir, cambiar o quitar los
ingresos cambia lo que cuenta el objetivo, así que su historial vuelve a empezar desde los últimos
90 días.

## Leer un objetivo {#reading-a-goal}

Cada objetivo muestra:

- **Conversiones**: los días de visitante en que ocurrió. Alguien que se registra dos veces en un
  día es una conversión; en dos días distintos, dos.
- **Realizaciones**: cada vez que ocurrió.
- **Tasa de conversión**: las conversiones sobre todos los días de visitante del periodo.
- **Cambio** respecto al periodo anterior de la misma duración.

Haz clic en un objetivo para ver sus conversiones por fuente o, para una extensión, por lugar.

## Un objetivo en cada desglose {#a-goal-on-every-breakdown}

Fuentes, Referencias, Páginas de entrada, Ubicaciones, Dispositivos y
[Versiones](/es/guide/versions) tienen cada uno una opción **Objetivo** encima de la tabla. Elige
uno, y se añaden dos columnas a la tabla: sus conversiones y la tasa de conversión de cada fila. El
gráfico de arriba lo sigue: dibuja la tasa de conversión de cada fila a lo largo del tiempo, o sus
conversiones, a elegir con **Tasa de conversión** y **Conversiones** encima. Así se responde a «qué
campaña trajo a gente que se registró», y no solo a «cuál trajo a más gente», y se ve una versión
que convierte peor que la anterior.

## Cuando cambia un objetivo {#when-a-goal-changes}

Un objetivo nuevo se cuenta a partir de los últimos 90 días de eventos, los únicos que aún se
guardan, y la página dice «Contando los últimos 90 días…» hasta que termina. A partir de ahí se
cuenta cada hora, mientras exista.

Cambiar lo que cuenta un objetivo vuelve a empezar su historial desde los últimos 90 días.
Cambiarle el nombre, no. Eliminarlo elimina también su historial. Un objetivo que es un paso de un
embudo no se puede eliminar hasta que el embudo deje de usarlo.

## Después, pon los objetivos en orden {#then-put-goals-in-order}

De dos a ocho objetivos en el orden en que la gente los alcanza forman un
[embudo](/es/guide/funnels): cuántos visitantes pasaron de uno al siguiente.
