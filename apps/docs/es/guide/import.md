---
description: "Cómo importar el historial de un sitio desde Google Analytics, Plausible o Fathom, qué se importa y qué no, y cómo leer las cifras importadas junto a las tuyas."
source: d1fb01b6eb9a0579
---

# Importar historial

Pasarte a AnalyticsTrend desde otra herramienta no significa empezar con un gráfico vacío.
Puedes traer el historial de un sitio desde **Google Analytics 4**, **Plausible** o **Fathom**,
y tus gráficos siguen justo donde se quedó.

Solo los admins importan, desde **Configuración → Importar historial** del proyecto. Las
importaciones son gratis en todos los planes y durante la prueba, y nunca cuentan para tus
eventos del mes.

## Qué se importa {#what-comes-in}

Para cada día importado:

- visitantes, visitantes nuevos, páginas vistas, visitas, porcentaje de rebote y duración de las
  visitas;
- páginas principales y páginas de entrada;
- canales, fuentes, medios, campañas y sitios de referencia;
- países, regiones (cuando AnalyticsTrend conoce su nombre), dispositivos, navegadores, sistemas
  operativos e idiomas;
- el total diario de cada evento, así que un [objetivo](/es/guide/goals) sobre un evento o una
  página importados muestra su historial.

Cada día conserva sus 1.000 páginas, fuentes, etc. más visitadas; el resto se cuenta junto bajo
**(other)**, como los totales diarios propios de AnalyticsTrend.

## Qué no se puede importar {#what-cannot-come-in}

No se pueden importar embudos, recorridos, retención, versiones ni ingresos, y nunca se importa
nada sobre una persona: los totales diarios de las otras herramientas no los incluyen. Esos
informes empiezan con tus propios datos.

## Cómo leer los días importados {#how-imported-days-read}

- **Sombreados y marcados.** En cada gráfico, los días importados aparecen sombreados y marcados
  con su procedencia, por ejemplo *Importado de Google Analytics*.
- **Totales diarios sumados.** AnalyticsTrend cuenta a un visitante una sola vez en cualquier
  periodo de sus propios días. Los días importados solo traen el total de cada día, así que un
  visitante que vino tres días importados cuenta tres veces. Por eso, un periodo de días
  importados muestra más visitantes que la otra herramienta para el mismo periodo. Además, Google
  Analytics cuenta *usuarios* en parte con cookies, mientras que AnalyticsTrend cuenta
  navegadores.
- **Sin filtros.** Los totales importados llegan de un desglose en uno, así que no se pueden
  dividir por otro. Con un filtro, un informe deja fuera los días importados y lo indica.
- **Los días de la otra herramienta.** Los días se toman en la zona horaria en que la otra
  herramienta los contó.
- **Ningún día dos veces.** El historial termina el día antes del primer evento propio de tu
  proyecto. Si llega con retraso un evento de un día importado, ese día pasa a ser tuyo.

Las comparaciones con el periodo anterior, y el día habitual de la
[alerta de pico de tráfico](/es/guide/accounts#email-notifications), también usan los días
importados.

## Desde Google Analytics {#from-google-analytics}

1. Elige **Iniciar sesión con Google** y permite que AnalyticsTrend lea tus datos de Analytics.
2. Elige la propiedad de GA4. Si vio más de un sitio, elige el que mide este proyecto.
3. Elige el primer día que importar, o déjalo vacío para importar todo, y empieza.

AnalyticsTrend lee la propiedad una vez, en segundo plano, y luego elimina el acceso que le dio
Google. Cada admin recibe un correo cuando termina la importación.

::: info La revisión de Google
Para leer datos de Google Analytics, Google tiene que verificar la aplicación de AnalyticsTrend.
Hasta entonces, como máximo 100 personas pueden conectarse, y Google muestra una pantalla de
«aplicación no verificada» antes del inicio de sesión.
:::

## Desde Plausible {#from-plausible}

1. En Plausible, abre la configuración de tu sitio, luego **Imports & Exports**, y elige la
   exportación a CSV. Plausible te envía un archivo zip por correo.
2. Sube ese archivo zip, de hasta 50 MB, y empieza.

Plausible da las regiones como códigos y no como nombres, así que no se importan desde
Plausible.

## Desde Fathom {#from-fathom}

1. En Fathom, crea un token de API con acceso de lectura (**Settings → API**).
2. Pégalo, elige el sitio y el primer día que importar, y empieza.

El token solo se guarda, cifrado, mientras dura la importación. Cada solicitud que hace la
importación cuenta para tus páginas vistas de Fathom, como toda solicitud a la API de Fathom.

## Dos importaciones, y eliminar una {#two-imports-and-deleting-one}

Un proyecto admite hasta 5 importaciones, y solo una se ejecuta a la vez. Dos importaciones
pueden convivir si sus días no se solapan, por ejemplo Google Analytics hasta 2024 y Plausible
después. Una importación que se solaparía con otra ofrece reemplazarla.

Eliminar una importación, desde la misma página, quita sus días de todos los informes a la vez.
