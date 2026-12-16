---
description: Registrarse, iniciar sesión y cómo encajan los inicios de sesión, las cuentas y los proyectos en AnalyticsTrend.
source: 3ff85fb62f445bf2
---

# Tu cuenta

AnalyticsTrend separa tres cosas:

- Un **inicio de sesión** eres tú: una dirección de correo y una contraseña.
- Una **cuenta** es quien es dueño de los datos: una empresa, un equipo o simplemente tú. Tiene
  proyectos y miembros.
- Un **proyecto** es una cosa que mides: un sitio web o una extensión de navegador. Pertenece a
  una cuenta.

Un mismo inicio de sesión puede pertenecer a varias cuentas, con un [rol](/es/guide/members-and-roles)
distinto en cada una. El desarrollador autónomo que instrumenta las extensiones de tres clientes
tiene un inicio de sesión y tres cuentas, y nunca ve las cifras de un cliente mientras trabaja en
la cuenta de otro.

## Registrarse {#signing-up}

Cualquiera puede registrarse en analyticstrend.com. Eliges una dirección de correo, una
contraseña de al menos 12 caracteres y un nombre para tu primera cuenta. Pasas a ser su admin.

Después llega un correo de confirmación. Hasta que abras su enlace y elijas **Confirmar**, puedes
usarlo todo salvo invitar a personas. Si no llega, el panel ofrece enviar otro: dos más al día,
tres contando el primero.

Alguien invitado a una cuenta existente se registra con el [enlace de
invitación](/es/guide/members-and-roles#accepting-an-invitation), que crea su inicio de sesión al
unirse. También le llega un correo de confirmación, porque quien envió la invitación también vio
el enlace.

## Iniciar y cerrar sesión {#signing-in-and-out}

Cada inicio de sesión entra con su contraseña y un código de 6 dígitos de una aplicación de
autenticación, como Google Authenticator, 1Password o Authy. La configuras al registrarte o al
aceptar una invitación; un inicio de sesión creado antes de que existiera el inicio de sesión en
dos pasos la configura en su siguiente acceso. La configuración muestra un código QR y la misma
clave en texto, para que una aplicación o un gestor de contraseñas tome cualquiera de los dos, y
después diez **códigos de recuperación**: guárdalos en un lugar seguro, porque cada uno te deja
entrar una vez si pierdes la aplicación. Un gestor de contraseñas que guarde la clave puede
rellenar el código, y el formulario se envía solo.

Marcar **Confiar en este navegador durante 30 días** deja que ese navegador omita el código
hasta entonces. Cambiar tu contraseña, pasar a un nuevo autenticador o elegir **Olvidar los
navegadores de confianza** en **Cuenta → General** termina esa confianza en todas partes. Déjalo
sin marcar en un ordenador compartido.

En **Cuenta → General**, el panel **Inicio de sesión en dos pasos** muestra cuántos códigos de
recuperación quedan, crea otros nuevos y te pasa a un nuevo autenticador; cada acción pide un
código actual. El inicio de sesión en dos pasos no se puede desactivar.

**¿Perdiste tu autenticador?** Usa un código de recuperación. Si tampoco te quedan, un Admin de
tu cuenta puede restablecerlo desde **Miembros**, y lo vuelves a configurar en tu siguiente
acceso. Sin un Admin al que pedírselo, elige **¿Perdiste tu autenticador?** después de tu
contraseña: te enviamos un enlace por correo y, una vez que lo confirmas, el inicio de sesión en
dos pasos se elimina al cabo de 7 días. Se avisa a cada Admin de tus cuentas y cualquiera de
ellos puede cancelarlo, y tú también, iniciando sesión con un código. La espera es lo que frena
a alguien que solo tiene tu contraseña y tu bandeja de entrada. Si tampoco puedes entrar en tu
correo, recupera primero tu dirección de correo.

Una sesión dura 24 horas desde el inicio de sesión, por mucho que se use. Tras 10 contraseñas
incorrectas para un mismo correo, o 30 desde una misma dirección, iniciar sesión espera 15 minutos.

Si olvidas tu contraseña, elige **¿Olvidaste tu contraseña?** en la página de inicio de sesión.
El correo trae un enlace que funciona una vez, durante una hora. Se envían como mucho tres
enlaces a una dirección por hora, y la página responde igual tenga o no la dirección un inicio de
sesión, así que no sirve para averiguar quién lo tiene.

Poner una contraseña nueva de este modo cierra todas las sesiones que entraron con la anterior,
lo que también la convierte en la forma de dejar fuera un portátil que hayas perdido.

## Trabajar en varias cuentas {#working-in-several-accounts}

La cuenta en la que trabajas aparece en la parte superior de la barra lateral. Elígela para
cambiar a otra o para crear una cuenta nueva. Una cuenta con un dominio de correo verificado
aparece ahí marcada como **Organización**; consulta
[organizaciones y dominios](/es/guide/organizations).

Una cuenta nueva empieza vacía, contigo como admin. En una instalación donde el registro es por
código de invitación, crear una también necesita un código.

Un enlace a un proyecto se abre en la cuenta de ese proyecto, así que un enlace que te envía un
compañero funciona aunque estuvieras trabajando en otra cuenta, siempre que seas miembro de la
suya.

## Notificaciones por correo {#email-notifications}

Tres correos pueden traerte noticias de tus proyectos, cada uno elegido por ti para cada cuenta a
la que perteneces, en **Cuenta → Notificaciones**:

- **El informe semanal.** Un resumen breve de cada proyecto que ves en la cuenta, los lunes por la
  mañana en la zona horaria de la cuenta: visitantes o usuarios frente a la semana anterior,
  eventos y los tres principales, instalaciones y desinstalaciones para una extensión, fuentes
  principales para un sitio web, y un enlace a cada proyecto. Está desactivado hasta que lo
  actives, y la página de proyectos lo ofrece.
- **La alerta de falta de eventos.** Un correo cuando un proyecto que recibía eventos deja de
  recibirlos durante 24 horas, lo que suele significar que una versión rompió el envío, y otro
  cuando vuelven a llegar. Está activada para los admins y los miembros con el rol Escritura, y
  desactivada para los lectores, hasta que elijas.
- **La alerta de pico de tráfico.** Un correo el día en que los visitantes de un proyecto, o sus
  usuarios, llegan al doble de su día habitual de las últimas cuatro semanas, y al menos a 100,
  comprobado cada hora en días UTC. Para un sitio web dice de dónde vinieron y dónde llegaron.
  Como mucho uno al día por proyecto, y ninguno para un proyecto con menos de una semana de
  historial. Activada para los admins y los miembros con Escritura, desactivada para los lectores,
  hasta que elijas.

Los tres van solo a una dirección confirmada y contienen cifras y nombres de proyectos, nada
sobre las personas que miden tus proyectos. Cada uno tiene un enlace que desactiva ese correo
para esa cuenta, sin iniciar sesión, y las aplicaciones de correo que muestran su propio botón
para darse de baja usan el mismo enlace.

## Cambiar el nombre, salir y eliminar {#renaming-leaving-and-deleting}

Todo esto está en **Cuenta → General**.

- **Cambiar nombre** de la cuenta. Solo admins. Los miembros ven el nombre nuevo al instante.
- **Salir** de la cuenta. Cualquiera puede, salvo el último admin, que primero tiene que hacer
  admin a otra persona. Una cuenta nunca se queda sin uno.
- **Eliminar** la cuenta. Solo admins, y escribes su nombre para confirmar. Todos los proyectos
  se van con ella, con todos sus eventos e historial. Los miembros conservan sus inicios de
  sesión y sus otras cuentas. Cada admin recibe un correo cuando ya se eliminó. No se puede
  deshacer.

## Lo que AnalyticsTrend guarda sobre ti {#what-analyticstrend-keeps-about-you}

Tu dirección de correo, un hash de tu contraseña, la clave de tu autenticador, cifrada, tus
códigos de recuperación, en hash, las cuentas a las que perteneces y el idioma en que lees el
panel y sus correos. Nada sobre las personas que miden tus proyectos las identifica; consulta
[lo que recopila](/es/guide/what-is-analyticstrend#what-it-collects).
