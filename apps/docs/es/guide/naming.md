---
description: "Cómo nombrar eventos y propiedades en AnalyticsTrend: los caracteres permitidos, el límite de nombres distintos, las marcas de tiempo y por qué nunca datos personales."
source: 381b28ff890b349d
---

# Nombrar eventos y propiedades

## Nombres de eventos {#event-names}

Letras minúsculas, dígitos y guiones bajos, hasta 64 caracteres: `^[a-z0-9_]{1,64}$`.

```js
analytics.track("popup_opened");
analytics.track("session_saved");
analytics.track("export_failed");
```

Un evento cuyo nombre no coincide se rechaza y se informa de vuelta, y el resto del lote se acepta
igualmente. No se pierde nada más porque un nombre tuviera un espacio.

Nombra los eventos según **lo que pasó**, en pasado, no según dónde vive el código. Un nombre como
`popup_opened` seguirá significando algo dentro de seis meses. `handleClick`, no.

## El límite de nombres distintos {#the-distinct-name-limit}

Un proyecto puede acumular **200 nombres de eventos distintos**. Es un techo deliberado, y
alcanzarlo casi siempre significa que un nombre se está generando en lugar de elegirse:

```js
// Wrong. Every user creates a new event name, and the budget is gone in an hour.
analytics.track(`saved_session_${sessionId}`);

// Right. One name, with the varying part as a property.
analytics.track("session_saved", { sessionId });
```

Los nombres que dejan de usarse liberan su cupo cuando superan la ventana de 90 días de
conservación de los datos sin procesar. Pero el límite existe para detectar este error pronto, no
para sortearlo.

## Propiedades {#properties}

Hasta 2048 bytes de JSON por evento, después de serializar.

```js
analytics.track("export_failed", {
  format: "csv",
  rowCount: 1200,
  reason: "timeout",
});
```

Prefiere un puñado de valores de baja cardinalidad por los que de verdad vayas a agrupar. Una
propiedad que contiene un mensaje de error en texto libre es una propiedad que nunca podrás
agregar.

## Nunca pongas datos personales en las propiedades {#never-put-personal-data-in-properties}

Nada de direcciones de correo, nombres, identificadores de usuario de tu propio sistema ni URL que
contengan cualquiera de ellos. No es solo una postura sobre la privacidad. Es lo que mantiene tu
extensión dentro de la User Data Policy de la Chrome Web Store y de su equivalente en Mozilla,
explicadas en la [página de política de las tiendas](/es/guide/store-policy).

El identificador que genera el SDK es aleatorio y exclusivo de tu extensión. En cuanto adjuntas tu
propio identificador de cuenta a un evento, has vinculado ese identificador a una persona, y la
declaración que presentaste a la tienda deja de ser exacta.

```js
// Never.
analytics.track("signed_in", { email: user.email });

// Fine: a fact about the account, not a way to identify it.
analytics.track("signed_in", { plan: user.plan });
```

## Marcas de tiempo {#timestamps}

El SDK marca cada evento con la hora en que llamas a `track`, no cuando se envía, así que un evento
encolado sin conexión conserva la hora en que ocurrió de verdad.

Los eventos se aceptan hasta **siete días** de diferencia con el reloj del servidor, en cualquier
dirección. Esa ventana cubre un portátil sin conexión, un service worker suspendido y un reloj del
dispositivo muy desajustado. Más allá, un evento se rechaza en lugar de archivarse en silencio en el
día equivocado.
