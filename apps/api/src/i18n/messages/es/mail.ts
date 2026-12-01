import type { Catalog } from "../../catalog.ts";
import type en from "../en/mail.ts";

export default {
    "frame.buttonNotWorking": "¿El botón no funciona? Pega este enlace en tu navegador:",
    "frame.sentBy": "Enviado por AnalyticsTrend",
    "frame.because": "Recibes este correo porque {because}.",
    "frame.turnOff": "Desactivarlo",
    "frame.chooseEmails": "Elegir tus correos",
    "late.preview": "Lo sentimos, este correo nunca te llegó.",

    "confirmation.subject": "Confirma tu correo para AnalyticsTrend",
    "confirmation.title": "Confirma tu correo",
    "confirmation.preview": "Confírmalo en 7 días para invitar a otras personas.",
    "confirmation.created":
        "Alguien creó un inicio de sesión de AnalyticsTrend con esta dirección.",
    "confirmation.createdLate":
        "Se creó un inicio de sesión de AnalyticsTrend con esta dirección el {day}, pero el correo nunca te llegó. Lo sentimos.",
    "confirmation.ifYou": "Si fuiste tú, confírmalo en 7 días.",
    "confirmation.button": "Confirmar mi correo",
    "confirmation.until": "Hasta entonces, puedes usar el panel, pero no puedes invitar a nadie.",
    "confirmation.notYou": "Si no fuiste tú, ignora este correo.",

    "reset.subject": "Restablece tu contraseña de AnalyticsTrend",
    "reset.title": "Restablece tu contraseña",
    "reset.previewHour": "El enlace funciona durante la próxima hora.",
    "reset.previewDay": "El enlace funciona durante las próximas 24 horas.",
    "reset.asked": "Alguien pidió restablecer la contraseña de esta cuenta de AnalyticsTrend.",
    "reset.withinHour": "Para elegir una contraseña nueva, abre este enlace en la próxima hora.",
    "reset.withinDay":
        "Para elegir una contraseña nueva, abre este enlace en las próximas 24 horas.",
    "reset.askedLate":
        "Alguien pidió restablecer la contraseña de esta cuenta de AnalyticsTrend el {day}, pero el correo nunca te llegó. Lo sentimos.",
    "reset.stillNeed":
        "Si todavía lo necesitas, abre este enlace en las próximas 24 horas para elegir una contraseña nueva.",
    "reset.button": "Elegir una contraseña nueva",
    "reset.notYou":
        "Si no fuiste tú, ignora este correo. Tu contraseña no ha cambiado, y el enlace dejará de funcionar por sí solo.",
    "reset.notYouLate":
        "Si ya lo has resuelto, o si no fuiste tú, ignora este correo. Tu contraseña no ha cambiado, y el enlace dejará de funcionar por sí solo.",

    "twoFactor.wasReset": "Se restableció tu inicio de sesión en dos pasos",
    "twoFactor.setUpAgain":
        "En tu próximo inicio de sesión, después de tu contraseña, volverás a configurar una aplicación de autenticación.",
    "twoFactor.adminReset.lead":
        "Un Admin de {account} restableció el inicio de sesión en dos pasos de esta cuenta de AnalyticsTrend, y se cerró tu sesión en todas partes.",
    "twoFactor.adminReset.note": "Si no lo esperabas, pregunta a los Admins de esa cuenta por qué.",
    "twoFactor.link.subject": "Restablece el inicio de sesión en dos pasos de AnalyticsTrend",
    "twoFactor.link.heading": "¿Perdiste tu aplicación de autenticación?",
    "twoFactor.link.lead":
        "Alguien inició sesión en esta cuenta de AnalyticsTrend con su contraseña y dijo que había perdido la aplicación de autenticación.",
    "twoFactor.link.how":
        "Para restablecer el inicio de sesión en dos pasos, abre este enlace en la próxima hora. Después, el restablecimiento espera 7 días antes de aplicarse, y se avisa a los Admins de tus cuentas, para que cualquiera de ellos pueda detenerlo.",
    "twoFactor.link.button": "Restablecer el inicio de sesión en dos pasos",
    "twoFactor.link.note":
        "Si no fuiste tú, ignora este correo y cambia tu contraseña: alguien más la conoce.",
    "twoFactor.scheduled.subject":
        "El inicio de sesión en dos pasos de {login} se restablecerá el {day}",
    "twoFactor.scheduled.heading": "Hay un restablecimiento en dos pasos pendiente",
    "twoFactor.scheduled.lead":
        "{login} dijo que perdió su aplicación de autenticación y pidió restablecer el inicio de sesión en dos pasos. Se quitará el {day}, y volverá a configurarlo en su próximo inicio de sesión.",
    "twoFactor.scheduled.cancel":
        "Si eso no te parece bien, cancélalo en Miembros antes de esa fecha.",
    "twoFactor.scheduled.button": "Abrir Miembros",
    "twoFactor.cancelled.subject": "Se canceló tu restablecimiento en dos pasos",
    "twoFactor.cancelled.lead":
        "Se canceló el restablecimiento del inicio de sesión en dos pasos que estaba pendiente para esta cuenta de AnalyticsTrend, por un inicio de sesión con un código válido o por un Admin de tu cuenta.",
    "twoFactor.cancelled.nothing":
        "No ha cambiado nada: inicia sesión con tu aplicación de autenticación como antes.",
    "twoFactor.done.subjectFor": "Se restableció el inicio de sesión en dos pasos de {login}",
    "twoFactor.done.heading": "Se restableció el inicio de sesión en dos pasos",
    "twoFactor.done.leadFor":
        "Se restableció el inicio de sesión en dos pasos de {login}. Volverá a configurarlo en su próximo inicio de sesión.",
    "twoFactor.done.lead":
        "Se restableció el inicio de sesión en dos pasos de esta cuenta de AnalyticsTrend, y se cerró tu sesión en todas partes.",

    "domainDecision.approved.subject": "{domain} está verificado para {account}",
    "domainDecision.approved.title": "{domain} está verificado",
    "domainDecision.approved.preview": "{account} ya es una organización.",
    "domainDecision.approved.lead":
        "Un operador de AnalyticsTrend aprobó {domain}, así que {account} ya es una organización.",
    "domainDecision.approved.external":
        "Los miembros y las invitaciones con cualquier otra dirección se marcan como Externo.",
    "domainDecision.declined.subject": "{domain} no se aprobó para {account}",
    "domainDecision.declined.title": "{domain} no se aprobó",
    "domainDecision.declined.preview": "{domain} para {account}",
    "domainDecision.declined.lead":
        "Un operador de AnalyticsTrend rechazó {domain} para {account}, por este motivo:",
    "domainDecision.declined.dns":
        "Todavía puedes verificarlo sin aprobación publicando su registro DNS.",
    "domainDecision.button": "Abrir Dominios",

    "invitation.subject": "Únete a {account} en AnalyticsTrend",
    "invitation.title": "Únete a {account}",
    "invitation.previewRead": "{inviter} te invitó, con acceso de Lectura.",
    "invitation.previewWrite": "{inviter} te invitó, con acceso de Escritura.",
    "invitation.previewAdmin": "{inviter} te invitó, con acceso de Admin.",
    "invitation.leadRead":
        "{inviter} te invitó a {account} en AnalyticsTrend, con acceso de Lectura, para que puedas ver todos los informes.",
    "invitation.leadWrite":
        "{inviter} te invitó a {account} en AnalyticsTrend, con acceso de Escritura, para que puedas ver todos los informes y crear proyectos.",
    "invitation.leadAdmin":
        "{inviter} te invitó a {account} en AnalyticsTrend, con acceso de Admin, para que puedas ver todos los informes, crear proyectos y gestionar la cuenta y sus miembros.",
    "invitation.within": "Para aceptar, abre este enlace en 7 días.",
    "invitation.button": "Aceptar la invitación",
    "invitation.once":
        "Funciona una sola vez, y solo para {email}. Si aún no tienes un inicio de sesión de AnalyticsTrend, elegirás una contraseña al abrirlo.",
    "invitation.notExpecting":
        "Si no lo esperabas, ignora este correo. No pasa nada a menos que abras el enlace.",

    "billing.page": "Facturación",
    "billing.button": "Abrir Facturación",
    "billing.keep":
        "Tus proyectos y tus claves de escritura se mantienen, así que las mismas instalaciones siguen apuntando a ellos.",
    "billing.again": "Elige un plan y la recopilación vuelve a empezar en los mismos proyectos.",
    "billing.trialEnding.title": "La prueba gratuita de {account} termina el {day}",
    "billing.trialEnding.lead":
        "La prueba gratuita de {account} termina el {day}. Elige un plan en Facturación para seguir recopilando eventos.",
    "billing.trialEnding.time":
        "Después de la prueba todo sigue funcionando durante 30 días, así que hay tiempo para decidir.",
    "billing.trialEnded.title": "La prueba gratuita de {account} ha terminado",
    "billing.trialEnded.lead":
        "La prueba gratuita de {account} terminó sin un plan. Todo sigue funcionando hasta el {day}.",
    "billing.trialEnded.after":
        "Después, los eventos nuevos ya no se guardan. Elige un plan en Facturación para seguir recopilando.",
    "billing.stopped.title": "{account} ha dejado de recopilar eventos",
    "billing.stopped.lead": "{account} no tiene plan, así que los eventos nuevos ya no se guardan.",
    "billing.stopped.kept":
        "Tus informes conservan todo lo recopilado hasta ahora. Elige un plan y la recopilación vuelve a empezar en los mismos proyectos.",
    "billing.stopped.removal": "Si no se elige un plan, los datos se eliminarán el {day}.",
    "billing.finalWarning.title": "Los datos de {account} se eliminarán el {day}",
    "billing.finalWarning.lead":
        "{account} sigue sin plan, así que sus eventos e informes se eliminarán el {day}.",
    "billing.finalWarning.before": "Elige un plan antes de esa fecha para conservarlo todo.",
    "billing.removed.title": "Los datos de {account} se han eliminado",
    "billing.removed.lead":
        "{account} estuvo 60 días sin plan, así que sus eventos e informes se han eliminado.",
    "billing.welcomeBack.title": "{account} sigue enviando eventos",
    "billing.welcomeBack.lead":
        "Siguen llegando eventos de {account}, pero no tiene plan, así que no se guardan.",
    "billing.welcomeBack.again":
        "Elige un plan y la recopilación vuelve a empezar en los mismos proyectos, sin reinstalar nada.",
    "billing.paymentFailed.title": "Un pago de {account} no se completó",
    "billing.paymentFailed.lead":
        "El último pago del plan de {account} no se completó. Todavía no ha cambiado nada.",
    "billing.paymentFailed.card":
        "Actualiza la tarjeta en Facturación. El proveedor de pagos lo volverá a intentar.",

    "usage.page": "Plan y uso",
    "usage.button": "Abrir Plan y uso",
    "usage.paused.title": "{account} ha pausado la recopilación de eventos",
    "usage.paused.trialLead":
        "{account} ha enviado {events} eventos este mes, por encima de los {pause} en los que la prueba gratuita pausa la recopilación.",
    "usage.paused.planLead":
        "{account} ha enviado {events} eventos este mes, por encima de los {pause} en los que su plan {plan} pausa la recopilación.",
    "usage.paused.trialUntil":
        "Los eventos nuevos no se guardan hasta el {day}. Todo lo ya recopilado se conserva.",
    "usage.paused.planUntil":
        "Los eventos nuevos no se guardan hasta el {day}, o hasta que la cuenta pase a un plan mayor. Todo lo ya recopilado se conserva.",
    "usage.over.title": "{account} ha superado los eventos de su plan {plan}",
    "usage.over.lead":
        "{account} ha enviado {events} eventos este mes, más de los {limit} que incluye su plan {plan}.",
    "usage.over.still":
        "Los eventos se siguen recopilando hasta {pause}. A partir de ahí, la recopilación se pausa hasta el {day}, o hasta que la cuenta pase a un plan mayor.",
    "usage.over.fits":
        "También lo superó el mes pasado. A este ritmo encaja el plan {fits}, con {fitsEvents} eventos al mes.",
    "usage.over.largest":
        "También lo superó el mes pasado, y usa más de los {largest} eventos al mes que incluye el plan más grande.",
    "usage.near.title": "{account} ha usado el 80 % de sus eventos este mes",
    "usage.near.lead":
        "{account} ha enviado {events} eventos este mes, el 80 % de los {limit} que incluye su plan {plan}.",
    "usage.near.nothing":
        "Todavía no cambia nada. Pasados {limit}, los eventos se siguen recopilando hasta {pause}, y después la recopilación se pausa hasta el {day}.",

    "kind.web": "Sitio web",
    "kind.extension": "Extensión de navegador",
    "kind.app": "Aplicación",
    "kindText.web": "sitio web",
    "kindText.extension": "extensión de navegador",
    "kindText.app": "aplicación",
    "duration.hours": { one: "{count} hora", many: "{count} horas", other: "{count} horas" },
    "duration.days": { one: "{count} día", many: "{count} días", other: "{count} días" },
    "duration.both": "{days} y {hours}",

    "noEvents.because": "tienes activada la alerta de falta de eventos en {account}",
    "noEvents.subject": "Ningún evento de {project} en 24 horas",
    "noEvents.title": "Ningún evento de {project}",
    "noEvents.preview": "Ningún evento desde el {when}.",
    "noEvents.lead": "{project}, en {account}, no ha recibido ningún evento desde el {when}.",
    "noEvents.causes":
        "Antes recibía eventos cada pocos días. Las causas habituales son una versión que dejó de enviarlos, una clave de escritura que se cambió sin actualizar la instalación, o una ficha que se retiró de una tienda.",
    "noEvents.button": "Ver los últimos eventos",
    "noEvents.eventsPage": "Los últimos eventos",
    "noEvents.setup": "Configuración y clave de escritura",
    "noEvents.onceMore": "Te avisaremos una vez más, cuando vuelvan a llegar eventos.",
    "resumed.subject": "Vuelven a llegar eventos de {project}",
    "resumed.title": "Vuelven a llegar eventos",
    "resumed.preview": "Tras {duration} sin ninguno.",
    "resumed.lead":
        "{project}, en {account}, vuelve a recibir eventos, tras {duration} sin ninguno.",
    "resumed.button": "Abrir el resumen de {project}",
    "resumed.overviewPage": "Su resumen",

    "spike.because": "tienes activada la alerta de pico de tráfico en {account}",
    "spike.subjectVisitors": {
        one: "{project} tiene {count} visitante hoy, {times} veces su día habitual",
        many: "{project} tiene {count} visitantes hoy, {times} veces su día habitual",
        other: "{project} tiene {count} visitantes hoy, {times} veces su día habitual",
    },
    "spike.subjectUsers": {
        one: "{project} tiene {count} usuario hoy, {times} veces su día habitual",
        many: "{project} tiene {count} usuarios hoy, {times} veces su día habitual",
        other: "{project} tiene {count} usuarios hoy, {times} veces su día habitual",
    },
    "spike.titleVisitors": {
        one: "{project} tiene {count} visitante hoy",
        many: "{project} tiene {count} visitantes hoy",
        other: "{project} tiene {count} visitantes hoy",
    },
    "spike.titleUsers": {
        one: "{project} tiene {count} usuario hoy",
        many: "{project} tiene {count} usuarios hoy",
        other: "{project} tiene {count} usuarios hoy",
    },
    "spike.leadVisitors": {
        one: "{project}, en {account}, lleva {count} visitante hoy, en UTC: {times} veces su día habitual de {usual} en las últimas cuatro semanas.",
        many: "{project}, en {account}, lleva {count} visitantes hoy, en UTC: {times} veces su día habitual de {usual} en las últimas cuatro semanas.",
        other: "{project}, en {account}, lleva {count} visitantes hoy, en UTC: {times} veces su día habitual de {usual} en las últimas cuatro semanas.",
    },
    "spike.leadUsers": {
        one: "{project}, en {account}, lleva {count} usuario hoy, en UTC: {times} veces su día habitual de {usual} en las últimas cuatro semanas.",
        many: "{project}, en {account}, lleva {count} usuarios hoy, en UTC: {times} veces su día habitual de {usual} en las últimas cuatro semanas.",
        other: "{project}, en {account}, lleva {count} usuarios hoy, en UTC: {times} veces su día habitual de {usual} en las últimas cuatro semanas.",
    },
    "spike.preview": "{times} veces su día habitual.",
    "spike.cameFrom": "De dónde vinieron: {list}.",
    "spike.landed": "Dónde llegaron: {list}.",
    "spike.button": "Ver hoy en el panel",
    "spike.dashboardPage": "Hoy en el panel",
    "spike.bots":
        "Un pico que sale de la nada también puede ser tráfico automatizado. Te avisaremos como mucho una vez al día.",

    "weekly.because": "activaste el informe semanal de {account}",
    "weekly.subject": "{account}: tu semana en AnalyticsTrend",
    "weekly.title": "Tu semana en {account}",
    "weekly.preview": {
        one: "{count} proyecto, {range}",
        many: "{count} proyectos, {range}",
        other: "{count} proyectos, {range}",
    },
    "weekly.range": "del {from} al {to}",
    "weekly.textHeading": "{account}, la semana {range}",
    "weekly.days": "días en UTC, como en tu panel",
    "weekly.quiet": "Ningún evento esta semana.",
    "weekly.visitors": "Visitantes",
    "weekly.users": "Usuarios",
    "weekly.events": "Eventos",
    "weekly.topEvents": "Eventos principales",
    "weekly.topSources": "Fuentes principales",
    "weekly.installs": "Instalaciones",
    "weekly.installsApp": "Instalaciones (primeras aperturas)",
    "weekly.uninstalls": "Desinstalaciones",
    "weekly.same": "igual que la semana anterior",
    "weekly.up": "un {percent} más que la semana anterior",
    "weekly.down": "un {percent} menos que la semana anterior",
    "weekly.open": "Abrir la semana de {project} →",
    "weekly.direct": "Directo",
    // An import's end, to every Admin of the account.
    "import.source.ga4": "Google Analytics",
    "import.source.plausible": "Plausible",
    "import.source.fathom": "Fathom",
    "import.done.subject": "Tu historial de {source} ya está en {project}",
    "import.done.heading": "Historial importado",
    "import.done.lead":
        "AnalyticsTrend importó el historial de {project} desde {source}, del {from} al {until}. Aparece en todos los informes, sombreado y marcado con su procedencia.",
    "import.done.numbers":
        "Los días importados son totales diarios sumados, así que los visitantes de varios días importados suman más de lo que {source} muestra para esos mismos días.",
    "import.done.withheld":
        "Google omitió algunas cifras pequeñas para proteger la privacidad, así que faltan algunas filas del historial importado.",
    "import.button": "Abrir la importación",
    "import.failed.subject": "La importación desde {source} a {project} no terminó",
    "import.failed.heading": "La importación se detuvo",
    "import.failed.importSignedOut":
        "{source} dejó de permitir que AnalyticsTrend leyera los datos, así que no se guardó nada. Vuelve a iniciar sesión y empieza la importación otra vez.",
    "import.failed.importQuota":
        "{source} nos pidió que fuéramos más despacio demasiadas veces y la importación no pudo terminar, así que no se guardó nada. Inténtalo más tarde.",
    "import.failed.importInterrupted":
        "Una actualización de AnalyticsTrend interrumpió la importación, así que no se guardó nada. Vuelve a subir el archivo.",
    "import.failed.importFailed":
        "Algo falló al leer de {source}, así que no se guardó nada. Inténtalo más tarde.",
    "import.failed.importNoDays":
        "{source} no tenía nada para los días pedidos, así que no se importó nada. Revisa la propiedad o el sitio, o elige un primer día anterior.",
} satisfies Catalog<typeof en>;
