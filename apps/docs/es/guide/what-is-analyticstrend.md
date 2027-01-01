---
description: "Qué es AnalyticsTrend: analítica de producto centrada en la privacidad para sitios web, extensiones y aplicaciones, con eventos, embudos y retención, sin cookies."
source: 71cb03ca89b55af4
---

# Qué es AnalyticsTrend

Analítica de producto centrada en la privacidad para sitios web, extensiones de navegador y
aplicaciones móviles, de escritorio y de servidor. Responde a qué hace realmente la gente en tu
producto, qué caminos sigue y cuántos vuelven, sin recopilar nada sobre quiénes son. Un sitio
web instala el SDK web o una sola etiqueta script, una extensión de navegador instala el SDK de
extensión, y una aplicación de iOS, Android, de escritorio, de servidor o un juego envía los
mismos eventos por HTTP, sin SDK: consulta [Instalar en una aplicación](/es/guide/install-app).
Todos informan al mismo panel, así que un producto y el sitio que lo vende pueden estar en una
misma cuenta.

## Por qué no una herramienta de analítica general {#why-not-a-general-analytics-tool}

Dos razones, y la primera solo afecta a las extensiones. Un fragmento de analítica convencional
carga más JavaScript desde los servidores del proveedor en tiempo de ejecución, lo que equivale
a ejecutar código remoto. El Manifest V3 de Chrome lo prohíbe de plano, y los revisores de
complementos de Mozilla lo rechazan a mano. Una extensión que incluye uno no solo tarda más en
aprobarse: se rechaza, y el motivo suele comunicarse en términos que no nombran la causa.

Este SDK es un paquete que incluyes en tu build. No se descarga nada en tiempo de ejecución.

La segunda razón vale para ambos. Las herramientas de analítica generales identifican a las
personas —con una cookie, una huella del dispositivo o ambas—, y eso es lo que pone un banner de
cookies en un sitio web y lo que hace que los revisores lean dos veces la declaración de
privacidad de una extensión. Aquí nada identifica a nadie, y no hay cookies. Por defecto, un
sitio web ni siquiera guarda nada en el dispositivo. Una extensión o una aplicación, o un sitio
web con el almacenamiento activado, guarda el identificador aleatorio descrito abajo, y en
algunos lugares, entre ellos la UE, eso puede requerir consentimiento por sí solo; consulta
[Cuándo activar el almacenamiento](/es/guide/storage) y [Analítica sin
cookies](/es/articles/cookieless-analytics).

## Lo que recopila {#what-it-collects}

- En un sitio web, por defecto, ningún identificador: cada visitante se cuenta por un hash del
  secreto del día, el proyecto, la dirección IP y el User-Agent. El secreto se borra al terminar
  el día, así que un visitante solo se conoce durante un día y no se le puede seguir a otro día
  ni a otro sitio. Consulta [Cuándo activar el almacenamiento](/es/guide/storage).
- En una extensión o una aplicación, o en un sitio web con el almacenamiento activado, un
  identificador aleatorio generado en el primer uso y guardado en su propio almacenamiento. No
  se deriva de nada sobre el dispositivo ni la persona, y es solo tuyo, así que no puede unirse
  con ninguna otra extensión ni ningún otro sitio.
- Los nombres de eventos que decidas enviar, con las propiedades que les adjuntes.
- Un país, deducido de la dirección IP de la solicitud, tras lo cual la dirección se descarta
  en lugar de guardarse. En 21 países también registra la región: un estado, provincia o
  territorio de una lista fija. Nunca una ciudad. Las únicas ciudades que aparecen son las pocas
  que son estados o provincias por sí mismas, como Washington, D.C., Berlín o Ciudad de México.
  Los países son Argentina, Australia, Austria, Bélgica, Brasil, Canadá, Dinamarca, Francia,
  Alemania, India, Irlanda, Italia, Japón, México, los Países Bajos, Noruega, Polonia, España,
  Suecia, el Reino Unido y los Estados Unidos. En el resto, solo el país.
- La familia del navegador, la familia del sistema operativo y el tipo de dispositivo, como
  Firefox en Android en un teléfono, leídos del User-Agent de la solicitud, que luego se
  descarta. Una aplicación nativa, cuyo User-Agent no nombra ninguno de ellos, declara ella misma
  su familia de sistema operativo y su tipo de dispositivo, de las mismas listas. Nunca una
  versión: cada detalle extra haría más fácil distinguir un navegador.
- El idioma en que el navegador pide las páginas, como idioma principal, por ejemplo portugués,
  leído de la cabecera Accept-Language de la solicitud, que luego se descarta. Nunca la parte de
  región (el BR de pt-BR) ni el resto de la lista de preferencias.
- La versión de tu extensión, sitio o aplicación, cuando se envía una: una extensión envía la
  versión de su manifiesto. Es tu propio número de versión, nunca nada sobre el dispositivo ni
  la persona.

Desde una aplicación, el nombre de cada pantalla que muestra, tal como la aplicación la llama,
cuando envía un `screen_view`: nunca nada sobre la persona.

El tráfico de los rastreadores de los buscadores y de los navegadores sin interfaz se descarta
antes de guardarse, así que nunca cuenta como visitante. En los sitios web, un navegador que
envía Global Privacy Control no se cuenta en absoluto, salvo que lo desactives. Las extensiones
también lo respetan, donde el navegador deja que una extensión vea la señal.

En los sitios web, desde `@analyticstrend/web` 0.2.0, el SDK también registra de dónde vino una
visita y entre qué páginas se movió, para que las fuentes de tráfico y el flujo de páginas
funcionen sin que escribas código:

- El **nombre de host** del sitio de referencia —`thatblog.com`, nunca una URL completa—. Los
  navegadores, de todos modos, solo envían el nombre de host entre orígenes.
- Los parámetros de campaña de la URL de llegada: `utm_source`, `utm_medium`, `utm_campaign`,
  `utm_content`, `utm_term`, y `ref` o `source`.
- El **nombre** de un parámetro de clic publicitario (`gclid`, `msclkid`, `fbclid`) cuando hay
  uno —nunca su valor, que es un token propio de cada clic que no dice nada útil sobre la
  fuente—.
- La ruta de la página actual y, en una vista de página, la ruta de la página anterior.
- Desde 0.6.0, cuánto tiempo estuvo visible una página: un número de milisegundos, enviado
  cuando la página se oculta o se cierra, o cuando una aplicación de una sola página pasa a otra
  página. No lleva más identidad que la que ya lleva cada evento, y es de donde se cuentan la
  duración de la visita y la tasa de rebote. Nunca desde una extensión.

Solo se leen esos nombres de parámetros. El resto de la cadena de consulta nunca se mira, lo
cual importa porque las cadenas de consulta suelen llevar direcciones de correo y tokens de un
solo uso. Si prefieres no tener nada de esto, `init({ autoCapture: false })` lo desactiva
todo; consulta la [referencia del SDK web](/es/reference/web-sdk#what-is-captured-automatically).

Desde 0.5.0, un sitio también puede activar los eventos de enlace, cada uno desactivado hasta que
lo haga: el **nombre de host** de otro sitio al que un visitante sigue un enlace, nunca la
dirección de la página; el **nombre** de un archivo que descarga; y que tocó un enlace de correo
o de teléfono, nunca la dirección ni el número. Consulta
[los eventos de enlace](/es/reference/web-sdk#link-events).

Desde 0.7.0, un sitio también puede activar los envíos de formulario, desactivados hasta que lo
haga: un evento `form_submit` cada vez que se envía un formulario, con `$form`, el `id` o el
`name` propio del formulario. Nunca un campo, lo que se escribió ni a dónde se envía el
formulario. Consulta [los envíos de formulario](/es/reference/web-sdk#form-submissions).

Los objetivos y los embudos cuentan lo que ya se recopila y no recopilan nada más. Un embudo
muestra solo totales por paso y oculta cualquier paso al que llegaron menos de 5 visitantes.

Cada tabla de informe se descarga como CSV. Un Admin también puede descargar los eventos en
bruto de los últimos 90 días, con el identificador de cada visitante sustituido por un token que
solo coincide dentro de ese archivo.

Un asistente de IA puede leer los informes por MCP, conectado al iniciar sesión o con un token de
acceso personal, ambos permitidos por un Admin y con caducidad en 6 meses como máximo: obtiene los
totales que muestran las pantallas, nunca eventos en bruto ni un identificador. Un valor de
propiedad solo se le nombra si al menos 5 visitantes lo enviaron, y puede preguntar si llegaron
eventos en los últimos minutos, con una respuesta que solo contiene nombres de eventos y números.
Para una aplicación conectada al iniciar sesión, AnalyticsTrend guarda el nombre de la aplicación y
el host al que devuelve, los hashes de sus tokens de acceso y de renovación, el acceso elegido, la caducidad y cuándo se usó por última vez, hasta que tú o un Admin la revoquéis, la misma aplicación se conecte de nuevo, se desactiven los tokens de acceso para ti o dejes la cuenta. Una conexión caducada sigue en la lista como caducada hasta que se elimina. Consulta
[conectar un asistente de IA](/es/guide/connect-ai).

Sin cookies. Sin huella duradera. Sin guardar direcciones IP. Nada sobre quién es la gente,
salvo que tú lo pongas en una propiedad de evento, cosa que la [guía de
nombres](/es/guide/naming) te pide no hacer.

## Lo que mide este sitio {#what-this-site-measures}

analyticstrend.com cuenta sus propias visitas con AnalyticsTrend, con las mismas reglas que el
sitio de cualquier cliente: sin cookies para los visitantes, nada que identifique a nadie y
rutas de página con cada identificador y token sustituido por su nombre. Además de las vistas
de página, envía estos eventos, ninguno de los cuales lleva una cuenta, un proyecto, una
dirección de correo ni nada escrito:

- `signed_up`: se creó una cuenta.
- `signup_failed`: se rechazó el formulario de registro, solo con un motivo general: datos no válidos, una dirección ya en uso, el límite diario o un error de nuestra parte. No se cuenta un formulario con el campo pensado para bots relleno.
- `signed_in`: alguien inició sesión.
- `sign_in_failed`: se rechazó un inicio de sesión, solo con un motivo general: una dirección o contraseña incorrecta (nunca cuál), demasiados intentos o el campo pensado para bots. Nunca dice si la dirección tiene una cuenta.
- `password_reset_requested`: se envió el formulario de contraseña olvidada. No se cuenta un formulario con el campo pensado para bots relleno.
- `password_reset_completed`: se cambió una contraseña con un enlace de restablecimiento.
- `email_confirmed`: se confirmó la dirección de correo de un inicio de sesión.
- `project_created`: se creó un proyecto, con su tipo, sitio web o extensión.
- `install_code_copied`: se copió el comando de instalación, el código o la clave de escritura, con el tipo del proyecto.
- `first_event_received`: llegó el primer evento de un proyecto mientras su resumen estaba abierto.
- `cta_clicked`: se hizo clic en un botón de registro o de demo, con dónde estaba.
- `disclosure_copied`: se copió el manifiesto, el borrador o el enlace del asistente de declaración para las tiendas.
- `outbound_link_clicked`: se siguió un enlace a otro sitio, nombrando el sitio solo si es uno de una lista corta.
- `docs_code_copied`: se copió un bloque de código de esta documentación.
- `article_finished`: se llegó al final de un artículo.

Registrarse, iniciar sesión o crear un proyecto establece una cookie, `at_just`, que dice cuál
de esas cosas acaba de ocurrir. Dura un minuto y se elimina en cuanto la página siguiente la ha
leído.

## Trabajar en equipo {#working-as-a-team}

Una cuenta reúne tus proyectos y a las personas que pueden verlos, cada una con un rol de
Lectura, Escritura o Admin, y un mismo inicio de sesión puede pertenecer a varias cuentas.
Verifica el dominio de correo de tu empresa y la cuenta se convierte en una organización, donde
cualquiera de fuera del dominio aparece como Externo. Consulta [tu cuenta](/es/guide/accounts),
[miembros y roles](/es/guide/members-and-roles) y [organizaciones](/es/guide/organizations).

## Cuánto cuesta {#what-it-costs}

Una prueba gratuita de tres meses para cada cuenta nueva, sin tarjeta. Los planes empiezan en 9 US$,
12 CAD o 9 € al mes; consulta [Planes y uso](/es/guide/plans-and-usage).

## Dónde están los datos {#where-the-data-lives}

En Canadá, en una infraestructura que gestionamos nosotros.
