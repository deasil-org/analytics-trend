---
description: "Qué hace el ajuste Almacenamiento de un proyecto de sitio web: desactivado por defecto, no se guarda nada en el dispositivo del visitante; cuándo activarlo y qué te pide."
source: 69afc10d0ad5b979
---

# Cuándo activar el almacenamiento

Cada proyecto de sitio web tiene un ajuste llamado Almacenamiento, en sus ajustes. Está
desactivado hasta que lo activas. Esta página dice qué hace, cuándo activarlo y qué te pide
activarlo.

## Qué hace el almacenamiento {#what-storage-does}

**Desactivado, por defecto: no se guarda nada en el dispositivo del visitante.**

- El script no guarda nada, no envía ningún ID y no necesita un banner de consentimiento para la
  analítica.
- AnalyticsTrend reconoce a un visitante durante un día, por un hash del secreto del día, el
  proyecto, la dirección IP y el User-Agent. El secreto se borra cuando termina el día.
- Los visitantes, las páginas, las fuentes, las campañas, los eventos, los objetivos, y los
  embudos y recorridos dentro de un día se cuentan como siempre.
- La retención, los visitantes nuevos y recurrentes, y los embudos y recorridos que pasan la
  medianoche dejan fuera a estos visitantes, y lo dicen.

**Activado: un ID aleatorio en el navegador del visitante.**

- El script guarda un ID aleatorio, `analyticstrend.anonymousId`, en el almacenamiento local del
  navegador.
- AnalyticsTrend reconoce al visitante de un día a otro, hasta que borra los datos del sitio.
- La retención, los visitantes nuevos y recurrentes, y los embudos y recorridos de varios días
  lo incluyen.
- Guardar el ID puede requerir antes el consentimiento del visitante (más abajo).

Activarlo lleva dos pasos: activa el almacenamiento en los ajustes del proyecto y díselo al
script de tu sitio. En la etiqueta de script es `data-storage="on"`; con `init` es
`storage: "on"`. Solo el valor exacto `on` guarda un ID: cualquier otro valor, o ninguno, no
guarda nada. Ambos necesitan `@analyticstrend/web` 0.10.0 o posterior. La página de instalación
en AnalyticsTrend da la etiqueta con el atributo una vez que el almacenamiento está activado, y
las [guías de instalación](/es/guide/install-web) la muestran completa.

## Déjalo desactivado cuando {#leave-it-off-when}

- no quieres un banner de consentimiento para la analítica;
- los visitantes, las páginas, las fuentes, las campañas, los eventos, los objetivos y los
  embudos dentro de un día son lo que necesitas.

Eso sirve para la mayoría de los sitios de marketing, blogs, documentación y sitios que creas
para clientes.

## Actívalo cuando {#turn-it-on-when}

necesitas la retención, los visitantes nuevos y recurrentes, o embudos y recorridos de varios
días, **y** tu sitio ya pide el consentimiento a los visitantes, o tus visitantes están donde
guardar un ID de analítica no lo necesita. Las aplicaciones web en las que la gente inicia sesión
una y otra vez son el caso habitual.

## Qué te pide activarlo {#what-turning-it-on-asks-of-you}

1. **Consentimiento donde la ley lo pide.** En la UE, el EEE y el Reino Unido, guardar en el
   dispositivo de un visitante cualquier cosa que no sea estrictamente necesaria para lo que
   pidió requiere antes su consentimiento: el artículo 5(3) de la Directiva ePrivacy, y el
   artículo 6 de las PECR del Reino Unido. La analítica no suele ser estrictamente necesaria;
   algunas autoridades eximen la medición de audiencia con condiciones estrictas. En otros
   lugares, revisa las normas de donde están tus visitantes.
2. **Pregunta antes de guardar.** Da `on` al script solo cuando el visitante acepte; mira
   [pedir el consentimiento](#asking-for-consent).
3. **Decláralo en tu herramienta de consentimiento y en la declaración de almacenamiento de tu
   sitio**, en estadísticas o analítica, aunque no sea una cookie: `analyticstrend.anonymousId`,
   un ID aleatorio que se guarda en el almacenamiento local hasta que el visitante borra los
   datos del sitio. Es lo único que guarda el script.
4. **Dilo en tu política de privacidad:** AnalyticsTrend como tu encargado del tratamiento, lo
   que recoge, el ID guardado y cómo borrarlo, y que se respeta
   [Global Privacy Control](/es/reference/web-sdk#global-privacy-control). En analyticstrend.com,
   puedes remitir al [acuerdo de tratamiento de datos](https://analyticstrend.com/es/dpa).
5. **Respeta una retirada.** Carga el script sin `on`, y borra el ID en esa carga.

Esto no es asesoramiento legal: pregunta a alguien que conozca la ley donde están tus visitantes.

## Pedir el consentimiento {#asking-for-consent}

Activa el almacenamiento en el proyecto y da `on` solo a los visitantes que aceptaron, al cargar
la página. Todos los demás se cuentan igual, sin guardar nada.

Con la etiqueta de script, cárgala cuando tu herramienta de consentimiento conozca la elección
del visitante. Toma el `src`, el valor de `integrity` y tu clave de escritura de la página de
instalación de tu proyecto:

```html
<script>
    function loadAnalyticsTrend(agreed) {
        const script = document.createElement("script");
        script.src = "https://cdn.jsdelivr.net/npm/@analyticstrend/web@0.10.0/dist/script.js";
        script.integrity = "sha384-…";
        script.crossOrigin = "anonymous";
        script.dataset.writeKey = "wk_your_key_here";
        if (agreed) script.dataset.storage = "on";
        document.head.append(script);
    }
</script>
```

Con el paquete, pasa la elección a `init`:

```js
import { init } from "@analyticstrend/web";

init({ writeKey: "wk_your_key_here", storage: agreed ? "on" : "off" });
```

- **Un visitante que acepta a mitad de una página** se guarda desde su siguiente carga de página.
- **Un visitante que retira su consentimiento** se carga sin `on`, y el script borra el ID en esa
  carga.
- **La retención y los visitantes nuevos y recurrentes** cubren a los visitantes que aceptaron.
  Los informes dicen qué parte de los visitantes dejan fuera.

Esto no es asesoramiento legal: pregunta a alguien que conozca la ley donde están tus visitantes.

## Con el almacenamiento desactivado {#with-storage-off}

No se guarda nada, pero tu política de privacidad sigue diciendo que AnalyticsTrend cuenta las
visitas por ti, y que la dirección IP y el User-Agent de cada visitante se usan para el hash del
día y para saber su región, y luego se descartan.
[Qué recoge](/es/guide/what-is-analyticstrend) enumera el resto.

Esto no es asesoramiento legal: pregunta a alguien que conozca la ley donde están tus visitantes.

## Cambiar de modo {#switching}

- **El historial se queda como estaba.** Nada de lo ya contado cambia.
- **De activado a desactivado:** los visitantes de antes no se pueden vincular a nadie después,
  así que la retención deja de crecer desde ese día. El script borra el ID antiguo del navegador
  de cada visitante en su siguiente visita.
- **De desactivado a activado:** cada visitante empieza como nuevo, porque no había nada guardado
  para reconocerlo.

El ajuste te pide confirmar antes de cambiar, y dice cuál de estos casos se aplica.

Esto no es asesoramiento legal: pregunta a alguien que conozca la ley donde están tus visitantes.
