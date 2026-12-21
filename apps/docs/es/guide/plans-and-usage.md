---
description: "Los planes y precios de AnalyticsTrend en dólares y euros, la prueba gratuita de tres meses, qué cuenta como evento y qué pasa cuando un proyecto se pasa del límite."
source: 8615e3b5986f7060
---

# Planes y uso

AnalyticsTrend cobra según los eventos que tus proyectos envían cada mes. Cada plan incluye todas
las funciones y proyectos ilimitados. Cada cuenta nueva empieza con una prueba gratuita de tres
meses.

| Plan | Eventos al mes | La recopilación se pausa en | Dólares estadounidenses | Dólares canadienses | Euros |
| --- | --- | --- | --- | --- | --- |
| Starter | 100.000 | 120.000 | 9 US$ | 12 CAD | 9 € |
| Growth | 500.000 | 600.000 | 19 US$ | 26 CAD | 19 € |
| Pro | 2.000.000 | 2.400.000 | 39 US$ | 54 CAD | 39 € |
| Scale | 5.000.000 | 6.000.000 | 79 US$ | 109 CAD | 79 € |
| Starter anual | 100.000 | 120.000 | 90 US$ | 120 CAD | 90 € |
| Growth anual | 500.000 | 600.000 | 190 US$ | 260 CAD | 190 € |
| Pro anual | 2.000.000 | 2.400.000 | 390 US$ | 540 CAD | 390 € |
| Scale anual | 5.000.000 | 6.000.000 | 790 US$ | 1090 CAD | 790 € |

Un año cuesta diez meses. En un plan anual, los eventos siguen siendo un límite mensual. Los precios
están en dólares canadienses (CAD) en Canadá, en euros (€) en la Unión Europea y en dólares
estadounidenses (US$) en el resto. Decide el país de facturación que indiques al pagar. Los precios
en euros incluyen el IVA; a los precios en dólares se suman los impuestos donde correspondan, al
pagar.

## La prueba gratuita {#the-free-trial}

Sin tarjeta. Cada cuenta nueva tiene tres meses. Una prueba no tiene límite de eventos; la
recopilación solo se pausa pasados 6.000.000 de eventos en un mes, como en Scale. **Facturación**,
en los ajustes de tu cuenta, muestra el plan que encaja con tu uso, para que sepas cuánto pagarás
antes de que acabe la prueba.

## Cuando termina una prueba {#when-a-trial-ends}

Una prueba dura tres meses. Si termina sin un plan, no se pierde nada de inmediato:

| Días después del fin de la prueba | Qué pasa |
| --- | --- |
| 14 y 3 antes | Los Admins de la cuenta reciben un recordatorio por correo |
| 0 a 30 | Todo sigue funcionando. Los Admins reciben un correo, y un aviso indica cuándo se detiene la recopilación |
| 30 | La recopilación se detiene: el recolector responde `402` y no guarda nada. Los informes conservan todo lo recopilado hasta entonces |
| 53 | Los Admins reciben un último aviso: los datos se eliminan en 7 días |
| 60 | Se eliminan los eventos y los informes |

Tu cuenta, sus miembros y sus proyectos se quedan, claves de escritura incluidas, así que tus
instalaciones siguen apuntando a los mismos proyectos. Elige un plan en cualquier momento y la
recopilación se reanuda en menos de un minuto. Si tu aplicación sigue enviando cuando la
recopilación se ha detenido, los Admins reciben un correo, como mucho una vez al mes, avisándolo.

Una suscripción que termina, cancelada o tras pagos que no se completaron, sigue los mismos días
desde el final del periodo pagado.

## Pagar {#paying}

Los Admins de una cuenta eligen un plan en **Facturación**, en los ajustes de la cuenta, mensual o
anual, y gestionan desde ahí la tarjeta, las facturas y la cancelación. Un plan se renueva hasta que
se cancela.

Los planes se venden a través de Link, la página de pago de Stripe, que es el vendedor: el pago se
hace en las páginas de Link, los recibos vienen de Link y en el extracto de la tarjeta aparece
`LINK.COM*`. Tu correo, el nombre de la cuenta y lo que Link pida al pagar van a Stripe y a Link
para configurar la suscripción. Los datos de la tarjeta nunca nos llegan.

Cancelar en **Facturación** termina el plan de inmediato y reembolsa el tiempo no usado a la tarjeta
que pagó, menos las comisiones de ese pago. Eliminar la cuenta hace lo mismo. La [política de
reembolsos](https://analyticstrend.com/es/refunds) tiene los detalles.

## Qué cuenta {#what-counts}

Cada evento que tus proyectos envían en un mes natural, contado en UTC, como los días de los
informes. El registro que hace el SDK web de cuánto tiempo estuvo visible una página no es un
evento y no cuenta, como tampoco nada que venga de un rastreador o de un navegador sin interfaz,
que se descarta antes de guardarse. Los recuentos se actualizan cada hora.

**Uso** muestra el mes en curso, la parte de cada proyecto y los seis meses anteriores.
Solo los Admins de la cuenta pueden verlo.

## Avisos {#warnings}

En un plan de pago, los Admins de la cuenta reciben un correo cuando sus eventos del mes llegan al
80 % del plan, y otro al 100 %. Si la cuenta también se pasó el mes anterior, el segundo correo
nombra el plan que encaja. Los Admins también ven un aviso en el panel mientras la
cuenta está por encima.

Estos correos tratan de tu cuenta, así que siempre van a sus Admins.

## Cuando se pausa la recopilación {#when-collection-pauses}

Pasado el 120 % de los eventos de un plan, la recopilación se pausa hasta el día uno del mes
siguiente, o hasta que la cuenta pase a un plan mayor. El recolector responde a los SDK `202` con
`"filtered": "paused"`, así que no reintentan, y no se guarda nada nuevo. Todo lo ya recopilado
se queda.

El uso se cuenta cada hora, así que una cuenta puede pasar del 120 % hasta en una hora de eventos
antes de que empiece la pausa. Los Admins reciben un correo cuando empieza.

## El límite de frecuencia {#the-rate-limit}

Cada proyecto puede enviar 50 eventos por segundo, con ráfagas de hasta 500. Por encima de eso, el
recolector responde `429` con una cabecera `Retry-After`, y los SDK vuelven a enviar los eventos
un poco después con los mismos identificadores, así que un pico breve no pierde nada. Un proyecto
en Scale envía de media unos 2 eventos por segundo, así que ningún plan se acerca.

Dentro de ese límite, una misma dirección puede enviar a un proyecto 10 eventos por segundo, con
ráfagas de hasta 200, para que un solo remitente no agote lo que necesitan los demás visitantes
del sitio. La dirección solo se guarda en memoria mientras envía, nunca se almacena.
