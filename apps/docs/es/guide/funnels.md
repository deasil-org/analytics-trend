---
description: Cómo crear un embudo a partir de objetivos, elegir su ventana y leer cuántos visitantes siguieron en cada paso, con un ejemplo resuelto.
source: f58203c3f6f449f7
---

# Embudos

Un embudo son de dos a ocho [objetivos](/es/guide/goals) en el orden en que la gente los alcanza,
como ver la página de precios, empezar un registro y terminarlo. Muestra cuántos visitantes
alcanzaron cada paso después del anterior, y qué parte de ellos siguió, para que veas dónde se
detiene la gente.

Un proyecto puede tener hasta 10 embudos. Los miembros con Escritura o Admin los crean en la
página **Embudos** del proyecto; cualquiera que pueda leer el proyecto los ve.

## Un ejemplo resuelto {#a-worked-example}

Un sitio web quiere saber cuántos visitantes que miran sus precios terminan registrándose.

**1. Convierte cada paso en un objetivo.** En **Objetivos**, añade tres:

| Objetivo | Cuenta |
| --- | --- |
| Precios vistos | Una página: `/pricing` |
| Registro empezado | Un evento: `signup_started` |
| Registro completado | Un evento: `signup_completed` |

Los dos eventos vienen del propio código del sitio, como en [registrar eventos](/es/guide/events):

```js
analytics.track("signup_started");
// …and once the account exists:
analytics.track("signup_completed", { plan: "starter" });
```

**2. Crea el embudo.** En **Embudos**, pulsa **Nuevo embudo**, llámalo «De precios a
registro» y elige los pasos en orden: **Paso 1** Precios vistos, **Paso 2** Registro empezado,
**Paso 3** Registro completado. Deja los demás pasos en **Ninguno**. En **En un plazo de**, elige
**1 día**.

**3. Léelo.** Con cifras inventadas:

| Paso | Visitantes | Del primer paso | Desde el paso anterior |
| --- | ---: | ---: | ---: |
| 1. Precios vistos | 1200 | — | — |
| 2. Registro empezado | 300 | 25,0 % | 25,0 % |
| 3. Registro completado | 240 | 20,0 % | 80,0 % |

- **Visitantes**: cuántos alcanzaron ese paso después del anterior, dentro de la ventana.
- **Del primer paso**: ese número como parte de los visitantes del paso 1.
- **Desde el paso anterior**: como parte del paso justo de arriba. La mayor caída aquí, de los
  precios a empezar un registro, es donde mirar primero.

## La ventana {#the-window}

**En un plazo de** fija cuánto tiempo después del primer paso siguen contando los demás: **1 hora**,
**1 día** o **7 días**. Un visitante que vio la página de precios el lunes y se registró el viernes
está en el último paso de un embudo de 7 días, y no en el de uno de 1 día.

Elige la ventana más corta que encaje con cómo decide de verdad la gente. Una compra que se piensa
durante una semana necesita 7 días; un formulario rellenado de una sentada necesita 1 hora, y una
ventana más larga contaría a alguien que volvió días después por otro motivo.

## Cómo cuenta {#how-it-counts}

- **El paso 1** es la primera vez que cada visitante lo alcanza en el periodo.
- **Cada paso posterior** es la primera vez que ese visitante lo alcanza después del paso anterior,
  y no más tarde que la ventana contada desde el paso 1. Un paso hecho fuera de orden no cuenta.
- **Los filtros se aplican.** Filtra por Canadá, o por los visitantes de una campaña, y el embudo
  cuenta solo los suyos.
- **Los últimos 90 días como máximo.** Los embudos cuentan a partir de los eventos en bruto, que se
  guardan 90 días, así que un periodo más largo dice desde qué día cuenta.

## Pasos alcanzados por menos de 5 {#steps-reached-by-fewer-than-5}

Un paso alcanzado por menos de 5 visitantes muestra «menos de 5» en lugar de su número, y sus
porcentajes muestran un guion. Si no, el embudo de un sitio pequeño podría señalar a alguien: dos
visitantes que alcanzaron un paso un mismo día desde un mismo país podrían ser dos personas que
conoces. El embudo solo muestra totales, nunca quién.

La [exportación CSV](/es/guide/reports#exporting) sigue la misma regla: un paso oculto se escribe
«fewer than 5», con sus porcentajes vacíos.

## Cambiar un embudo {#changing-a-funnel}

Cambia sus pasos, su orden o su ventana en cualquier momento: un embudo se cuenta cuando lo abres,
a partir de los eventos que ya se guardan, así que el cambio se ve al instante. Cada paso debe ser
un objetivo distinto.
