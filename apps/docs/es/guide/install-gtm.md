---
description: "Añade AnalyticsTrend con Google Tag Manager: agrega la plantilla de etiqueta desde la galería, cuenta páginas vistas y envía eventos como los registros."
source: e4dc1f266b0f907b
---

# Instalar con Google Tag Manager

La plantilla de etiqueta de AnalyticsTrend añade AnalyticsTrend a cada página en la que está tu
contenedor de Tag Manager. Una etiqueta cuenta las vistas de página, navegación de una sola
página incluida; otra envía un evento, como un registro. Necesitas la clave de escritura de tu
proyecto, de su página de instalación en AnalyticsTrend.

## Instalar {#install}

**Desde la galería.** En Tag Manager, ve a **Plantillas → Plantillas de etiquetas → Buscar en la
galería**, busca AnalyticsTrend en la Community Template Gallery y elige **Añadir al espacio de
trabajo**.

**A mano.** Si la galería no la encuentra, descarga
[template.tpl](https://github.com/deasil-org/analytics-trend-gtm/blob/main/template.tpl) de su
[repositorio](https://github.com/deasil-org/analytics-trend-gtm). En Tag Manager, ve a
**Plantillas → Plantillas de etiquetas → Nueva**, abre el menú **⋮**, elige **Importar**,
selecciona el archivo y guarda.

Después añade la etiqueta que cuenta las vistas de página:

1. Ve a **Etiquetas → Nueva**, elige **Configuración de la etiqueta** y selecciona
   **AnalyticsTrend**.
2. Deja **What this tag does** en **Count page views** y pega tu clave de escritura.
3. Pon como activador **Inicialización - Todas las páginas**. Actívala una vez por página: el
   script cuenta por sí mismo cada página a la que pasa el visitante, así que no necesita ningún
   activador de cambio de historial.
4. Guarda y **Envía** el contenedor para publicarlo.

**Count clicks on links to other sites** y **Count file downloads** están desactivadas hasta que
las actives. Envían `outbound_click` con el nombre del otro sitio y `file_download` con el nombre
del archivo; consulta [los eventos de enlaces](/es/reference/web-sdk#link-events), y dilo donde tu
sitio explique lo que mide. La plantilla está en inglés, como todas las de Tag Manager.

La plantilla carga el script desde jsDelivr, en una versión fija, y Tag Manager no le permite
ninguna otra dirección. Tag Manager no puede añadir atributos a un script que carga, así que la
plantilla le pasa sus opciones al script con una variable global de la página; consulta
[las opciones desde una variable global](/es/reference/web-sdk#options-from-a-page-global).

### Consentimiento {#consent}

AnalyticsTrend no guarda cookies y omite los navegadores que envían Global Privacy Control, así
que la plantilla no pide ningún consentimiento propio. Si tu sitio espera un consentimiento antes
de cualquier medición, abre **Configuración avanzada → Configuración de consentimiento** (Consent
Settings) de la etiqueta, elige **Requerir consentimiento adicional para que se active la
etiqueta** y añade `analytics_storage`. Las dos etiquetas lo esperan entonces.

## Dejarte fuera {#leave-yourself-out}

Un navegador que envía Global Privacy Control nunca se cuenta; consulta
[la opción](/es/reference/web-sdk#global-privacy-control). Para dejar fuera también un sitio de
pruebas o de staging, añade una excepción a la etiqueta: un activador con **Page Hostname** que
coincida con él. O indica solo tu dominio real en el proyecto; consulta
[Limitar qué sitios pueden enviar eventos](/es/guide/projects#limit-which-sites-can-send-events).

## Enviar un evento {#send-an-event}

Añade una segunda etiqueta de AnalyticsTrend y pon **What this tag does** en **Send an event**:

1. Dale un **Event name**, como `signup`: palabras en minúscula unidas por guiones bajos;
   consulta [cómo nombrarlos](/es/guide/naming).
2. Añade **Event properties** si las necesitas, como `plan` con `free`. No pongas nunca ahí el
   nombre de una persona, su correo ni nada más que la identifique.
3. Pon como activador lo que quieras contar, como un activador **Envío de formulario** o un
   **Evento personalizado** que tu sitio envía a la capa de datos.

Un evento que se activa antes de que la etiqueta de vistas de página haya cargado el script lo
espera, así que el orden de las etiquetas no importa. Después crea un [objetivo](/es/guide/goals)
con el evento.

## Comprobar que funciona {#check-it-works}

Elige **Vista previa** en Tag Manager y abre tu sitio: la etiqueta de AnalyticsTrend aparece en
**Etiquetas activadas**. Después abre la página de instalación de tu proyecto en AnalyticsTrend:
en cuanto llega la vista de página, el paso de instalación indica que está recibiendo eventos.
Las visitas en vista previa se cuentan como las demás.

## Actualizar {#update}

Cuando la galería tiene una versión más reciente, **Plantillas** marca AnalyticsTrend con una
actualización. Ábrela, revisa el cambio y acéptalo, y después **Envía** el contenedor. Una
plantilla importada a mano se actualiza importando encima el `template.tpl` más reciente.

## Quitar {#remove}

Borra las etiquetas de AnalyticsTrend en **Etiquetas**, después la plantilla en **Plantillas**, y
**Envía** el contenedor. No queda nada en tus páginas.
