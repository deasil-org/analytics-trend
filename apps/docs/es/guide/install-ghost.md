---
description: "Añade AnalyticsTrend a un sitio de Ghost con Code injection: pega la etiqueta script con tu clave de escritura en el encabezado del sitio para contar cada página."
source: 608b10c28c89c22f
---

# Instalar en Ghost

Ghost añade la etiqueta de AnalyticsTrend a cada página de tu sitio con la inyección de código.
Necesitas la clave de escritura de tu proyecto, de su página de instalación en AnalyticsTrend.

## Instalar {#install}

En Ghost Admin, ve a **Settings → Code injection**, pega esto en **Site header** con tu propia
clave y guarda:

```html
<script
  src="https://cdn.jsdelivr.net/npm/@analyticstrend/web@0.10.0/dist/script.js"
  integrity="sha384-5QS+miBy7721HtPI3ukijwJsNF84f2N+wFIS2TOgLSsV5l8d45RKicW1EHqDFp4i"
  crossorigin="anonymous"
  data-write-key="wk_your_key_here"
  defer
></script>
```

La página de instalación de tu proyecto da la misma etiqueta con la clave ya puesta. Cuenta cada
página, entradas y páginas por igual. Qué significa cargarla desde jsDelivr, y cómo alojar el
archivo tú mismo, está en la [guía para sitios web](/es/guide/install-web#without-a-build-step).

## Dejarte fuera {#leave-yourself-out}

Ghost Admin es una app aparte, así que trabajar en ella nunca se cuenta. Tus propias visitas al
sitio sí, salvo que tu navegador envíe Global Privacy Control; consulta
[la opción](/es/reference/web-sdk#global-privacy-control). Una copia de staging del sitio se deja
fuera indicando solo tu dominio real en el proyecto; consulta
[Limitar qué sitios pueden enviar eventos](/es/guide/projects#limit-which-sites-can-send-events).

## Enviar un evento {#send-an-event}

Cuando alguien se registra como miembro, Ghost le envía un enlace por correo, y cuando lo sigue,
Ghost lo devuelve a tu sitio con `?action=signup&success=true` en la dirección. Pasa con el
registro de Portal y con un formulario de registro de tu tema, así que cuenta a los miembros que
de verdad se unieron. Añade esto a **Site footer** en **Settings → Code injection**:

```html
<script>
  document.addEventListener("DOMContentLoaded", () => {
    const query = new URLSearchParams(location.search);
    if (query.get("action") === "signup" && query.get("success") === "true") {
      window.analyticsTrend?.track("member_signup");
    }
  });
</script>
```

Después crea un [objetivo](/es/guide/goals) con `member_signup`. Los miembros que vuelven a
iniciar sesión regresan con `action=signin`, así que no se cuentan como nuevos.

## Comprobar que funciona {#check-it-works}

Abre tu sitio en una ventana privada y después la página de instalación de tu proyecto en
AnalyticsTrend: en cuanto llega la vista de página, el paso de instalación indica que está
recibiendo eventos.

## Actualizar {#update}

La página de instalación de tu proyecto siempre da la etiqueta actual. Para pasar a ella,
sustituye con ella la etiqueta de **Site header** y guarda.

## Quitar {#remove}

Borra la etiqueta de **Site header**, y el script de registro de **Site footer** si lo añadiste,
y guarda. No queda nada en tus páginas.
