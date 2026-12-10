import type { Catalog } from "../../catalog.ts";
import type en from "../en/errors.ts";

export default {
    notSignedIn: "No has iniciado sesión",
    signupFieldsWithCode:
        "El código de invitación, el correo y el nombre de la cuenta son obligatorios",
    signupFields: "El correo y el nombre de la cuenta son obligatorios",
    notAnEmail: "Eso no parece una dirección de correo",
    passwordTooShort: "La contraseña debe tener al menos {min} caracteres",
    accountExists: "Ya existe una cuenta con ese correo",
    inviteInvalid: "Ese código de invitación no es válido",
    signupClosed: "El registro está cerrado aquí. Pide una invitación a un admin de tu equipo.",
    setupCodeInvalid:
        "Ese código de configuración no es correcto. El servidor lo mostró en su registro al arrancar.",
    wrongEmailOrPassword: "El correo o la contraseña no son correctos",
    tooManySignIns: "Demasiados intentos de iniciar sesión. Inténtalo dentro de 15 minutos.",
    enterSignupEmail: "Escribe la dirección de correo con la que te registraste",
    resetLinkExpired:
        "Este enlace de restablecimiento ha caducado o ya se ha usado. Pide uno nuevo.",
    sendOnBoolean: "Envía on: true o false",
    wrongCode: "Ese código no es correcto. Los códigos cambian cada 30 segundos.",
    signInAgain: "Vuelve a iniciar sesión",
    tooManyCodes: "Demasiados códigos. Inténtalo más tarde.",
    setUpFirst: "Configura primero el inicio de sesión en dos pasos",
    alreadySetUp: "El inicio de sesión en dos pasos ya está configurado",
    scanFirst: "Escanea primero el código",
    tooManyEmails: "Demasiados correos. Inténtalo dentro de una hora.",
    linkExpired: "Este enlace ha caducado o ya se usó.",
    startAgain: "Empieza de nuevo desde Cuenta → General",
    notALanguage: "Elige inglés, francés, español, portugués o alemán",
    notFound: "No encontrado",

    noSuchProject: "No existe ese proyecto",
    noSuchAccount: "No existe esa cuenta",
    notInAnyAccount: "No perteneces a ninguna cuenta",
    roleIsRead: "Tu rol en {account} es Lectura",
    roleIsWrite: "Tu rol en {account} es Escritura",
    roleIsAdmin: "Tu rol en {account} es Admin",

    confirmLinkDead: "Este enlace ha caducado o ya se ha usado.",
    threeLinksToday:
        "Hoy ya se han enviado tres enlaces. Revisa tu carpeta de spam, o inténtalo mañana.",
    emailNotSent: "No se pudo enviar el correo. Inténtalo dentro de unos minutos.",
    noSuchLogin: "No existe ese inicio de sesión",
    typeEmailToDelete: "Escribe tu correo exactamente para eliminar tu inicio de sesión",
    deleteAccountsFirst: "Elimina primero estas cuentas: eres su único admin",
    noSuchMember: "No existe ese miembro",
    resetOwnOnGeneral: "Restablece el tuyo en Cuenta → General",
    memberOfOtherAccounts:
        "Esta persona también pertenece a una cuenta que no administras. Puede restablecer su autenticador desde la página de inicio de sesión.",
    nameRequired: "El nombre es obligatorio, hasta {max} caracteres",
    inviteCodeRequired: "Hace falta un código de invitación mientras AnalyticsTrend esté en beta",
    chooseTimeZone: "Elige una zona horaria de la lista",
    typeAccountToDelete: "Escribe {account} exactamente para eliminarla",
    accountNotDeletedNow:
        "No se pudo eliminar la cuenta en este momento. No se quitó nada. Vuelve a intentarlo en unos minutos.",
    sendRoleOrTokens: "Envía un role o tokensAllowed.",
    roleChoice: "El rol debe ser read, write o admin",
    mustBeBoolean: "{field} debe ser true o false",
    lastAdmin: "{account} necesita al menos un admin. Haz admin a otra persona primero.",
    unsubscribeInvalid: "Este enlace para darse de baja no es válido",

    noSuchInvitation: "No existe esa invitación",
    addressHasLogin: "Esta dirección ya tiene un inicio de sesión. Inicia sesión para unirte.",
    invitationClosed: "Esta invitación ha caducado o se ha retirado. Pide una nueva.",
    invitationIsFor: "Esta invitación es para {email}",
    confirmBeforeInviting: "Confirma tu dirección de correo antes de invitar a nadie.",
    markedExternal: "{email} está fuera de {domains} y se marcará como Externo.",
    alreadyMember: "{email} ya es miembro",
    betaFull:
        "Con la prueba gratuita, una cuenta reúne a {limit} personas como máximo, contando las invitaciones abiertas. Retira una invitación o quita a un miembro primero.",
    teamFull:
        "Esta cuenta reúne a {limit} personas como máximo, contando las invitaciones abiertas. Retira una invitación o quita a un miembro primero.",

    noSuchDomain: "No existe ese dominio",
    checkedMomentsAgo: {
        one: "Se comprobó hace un momento. Vuelve a intentarlo dentro de {count} segundo.",
        many: "Se comprobó hace un momento. Vuelve a intentarlo dentro de {count} segundos.",
        other: "Se comprobó hace un momento. Vuelve a intentarlo dentro de {count} segundos.",
    },
    enterDomain: "Escribe un dominio, como acme.com",
    justTheDomain: "Escribe solo el dominio, como acme.com",
    ipNotDomain: "Una dirección IP no es un dominio",
    domainNeedsDot: "Un dominio tiene al menos un punto, como acme.com",
    domainOnAccount: "{domain} ya está en esta cuenta",
    domainVerified: "{domain} ya está verificado",
    domainPending: "{domain} ya está esperando aprobación",
    publicProvider:
        "{domain} es un proveedor de correo público y no puede pertenecer a una organización.",

    choosePlan: "Elige starter, growth, pro o scale",
    chooseInterval: "Elige month o year",
    chooseBillingCurrency: "Elige usd, cad o eur",
    billingNotOpen: "La facturación aún no está abierta",
    noSubscription: "Esta cuenta no tiene ninguna suscripción que gestionar",
    signatureMismatch: "La firma no coincide",

    projectKind: "El tipo debe ser 'web', 'extension' o 'app'",
    originsList: "allowedOrigins debe ser una lista",
    uninstallPageInvalid: "La página debe ser una dirección https, como https://example.com/adios",
    uninstallPageKind: "Solo un proyecto de extensión tiene página de desinstalación",
    appAnyOrigin:
        "Una app acepta solicitudes desde cualquier lugar: su clave de escritura es su credencial",
    originExtensionId:
        "{entry}: un ID de extensión tiene 32 letras de la a a la p, como aparece en la dirección de su página en la tienda",
    originDomainRule: "{entry}: escribe un dominio como example.com o *.example.com",
    originWildcard: "{entry}: un comodín necesita un dominio detrás, como *.example.com",
    originsAtMost: "Como máximo {max} entradas",
    originNotListable:
        "Ese origen no se puede añadir a la lista; usa el ajuste de Firefox y Safari",
    noSuchToken: "No existe ese token",
    tokensNotAllowed: "Ningún Admin te ha permitido tokens de acceso en esta cuenta.",
    tokenKind: "El tipo debe ser read o manage.",
    manageTokenRole:
        "Solo los miembros con Escritura y Admin pueden crear un token que cree proyectos y cambie objetivos y embudos.",
    tokenExpiry: "La caducidad debe ser 1w, 2w, 1m o 6m.",
    maxTokens: "Puedes tener como máximo {max} tokens en esta cuenta. Revoca uno primero.",
    oauthInvalidClient: "No se ha podido identificar esta aplicación, así que no puede conectarse.",
    oauthInvalidRedirect:
        "Esta aplicación pidió devolverte a una dirección que no registró, así que no puede conectarse.",
    oauthBadRequest:
        "Este enlace de inicio de sesión está incompleto. Empieza de nuevo desde tu aplicación.",
    oauthTooMany: "Demasiadas solicitudes para conectar una aplicación. Inténtalo más tarde.",
    demoBusy: "La demo está ocupada. Inténtalo dentro de un momento.",
    exportRunning: "Ya hay una exportación en curso.",

    noSuchGoal: "No existe ese objetivo",
    noSuchFunnel: "No existe ese embudo",
    nameLength: "El nombre debe tener de 1 a {max} caracteres.",
    maxGoals: "Un proyecto puede tener como máximo {max} objetivos.",
    goalExists: "Ya existe un objetivo llamado «{name}».",
    goalInFunnel: "Este objetivo es un paso del embudo «{name}».",
    revenueBoth: "Los ingresos necesitan una propiedad y una moneda.",
    revenueOwnProperty: "Los ingresos salen de una propiedad tuya, no de una que empiece por $.",
    propertyNameLength: "Un nombre de propiedad tiene como máximo {max} caracteres.",
    chooseCurrency: "Elige una moneda de la lista.",
    goalNeedsNameRule: "Un objetivo necesita un nombre y una regla.",
    revenueEventOnly: "Solo un objetivo de evento puede tener ingresos.",
    pagesWebsiteOnly: "Solo un sitio web tiene páginas con las que crear un objetivo.",
    pageStartsSlash: "Una página empieza por /.",
    pageLength: "Una página tiene como máximo {max} caracteres.",
    pageStar: "Un * solo puede ir al final de una página, para incluir todo lo que hay debajo.",
    screensAppOnly: "Solo una app tiene pantallas con las que crear un objetivo.",
    screenNeedsName: "Un objetivo de pantalla necesita el nombre de una pantalla.",
    screenLength: "Una pantalla tiene como máximo {max} caracteres.",
    screenStar:
        "Un * solo puede ir al final de una pantalla, para incluir todas las pantallas que empiezan así.",
    goalKinds: "Un objetivo es un evento, una página o una pantalla.",
    eventNameRule:
        "Un nombre de evento tiene de 1 a 64 letras minúsculas, dígitos y guiones bajos.",
    engagementNotGoal:
        "page_engagement es la señal propia del SDK para el tiempo visible, así que no puede ser un objetivo.",
    propertyBoth: "Una propiedad necesita un nombre y un valor.",
    reservedProperties:
        "De las propiedades que añade AnalyticsTrend, solo se pueden usar $host, $file y $form.",
    propertyValueLength: "Un valor de propiedad tiene como máximo {max} caracteres.",
    funnelWindow: "La ventana debe ser 1h, 1d o 7d.",
    funnelSteps: "Un embudo tiene de {min} a {max} pasos.",
    differentGoals: "Cada paso debe ser un objetivo distinto.",
    projectGoals: "Cada paso debe ser uno de los objetivos de este proyecto.",
    maxFunnels: "Un proyecto puede tener como máximo {max} embudos.",
    funnelExists: "Ya existe un embudo llamado «{name}».",

    limitRange: "limit debe estar entre 1 y {max}",
    dimensionOneOf: "dimension debe ser una de {dimensions}",
    dimensionRegion: "la dimensión region necesita un filtro por country",
    funnelRequired: "funnel es obligatorio",
    modeChoice: "mode debe ser entry, after o before",
    depthRange: "depth debe estar entre {min} y {max}",
    rowsRange: "rows debe estar entre {min} y {max}",
    hideAtMost: "hide admite como máximo {max} pasos",
    hiddenStepLength: "cada paso oculto tiene de 1 a {max} caracteres",
    throughAtMost: "through admite como máximo {max} pasos",
    modeNeedsAnchor: "el modo {mode} necesita un paso o un objetivo",
    anchorHidden: "el paso en el que empieza o acaba un recorrido no se puede ocultar",
    weeksPositive: "weeks debe ser un número entero positivo",
    filterShape: "filter debe ser dimensión:valor, con una dimensión de {dimensions}",
    filterValueLength: "los valores de filter tienen de 1 a {max} caracteres",
    filterNotSet:
        "el valor de filter (not set) solo se aplica a las etiquetas channel, source y campaign",
    filterOnce: "filter solo puede nombrar cada dimensión una vez",
    filterRegion: "un filtro por region necesita un filtro por country",
    fromToTogether: "from y to deben darse juntos",
    fromDate: "from debe ser una fecha (AAAA-MM-DD)",
    toDate: "to debe ser una fecha (AAAA-MM-DD)",
    fromAfterTo: "from no debe ser posterior a to",
    fromBeforeCreated: "from no debe ser anterior a la creación del proyecto",
    toAfterToday: "to no debe ser posterior a hoy",
    rangeChoice: "range debe ser 7, 30, 90, 365 o all",
    // Importing history.
    importWebOnly: "Solo un proyecto de sitio web puede importar historial",
    importGoogleOff: "La importación desde Google Analytics no está configurada en este servidor",
    importGoogleDenied: "Google no dio acceso, así que no se importó nada. Inténtalo de nuevo.",
    importNoSuch: "Esa importación no existe",
    importOverlaps: "Estos días se solapan con una importación que ya existe",
    importFathomToken: "Fathom rechazó este token de API. Revísalo y pégalo de nuevo.",
    importNotPlausible: "Esto no es una exportación de Plausible: no tiene archivo de visitantes",
    importTooLarge: "Este archivo supera los 50 MB, o superaría los 150 MB al descomprimirlo",
    importUnreadable:
        "No se pudo leer este archivo. Vuelve a descargar la exportación desde Plausible.",
    importRate: "Se iniciaron demasiadas importaciones en esta hora. Inténtalo más tarde.",
    importTooMany: "Un proyecto admite como máximo 5 importaciones. Elimina una primero.",
    importBusy: "Ya hay una importación en curso para este proyecto. Espera a que termine.",
    importProperty: "Esta sesión no puede leer esa propiedad o ese sitio",
    importBadDay: "El primer día debe ser una fecha como 2023-01-31",
    importNoDays:
        "No hay nada que importar desde ese primer día: es posterior al último día que este proyecto puede importar",
    // Adding the script from Webflow.
    webflowOff:
        "Ahora mismo no se puede añadir AnalyticsTrend desde Webflow. Inténtalo más tarde o escribe a info@analyticstrend.com.",
    webflowRefused:
        "Webflow no dio acceso a tu sitio. Abre de nuevo la app de AnalyticsTrend desde Webflow y permite el acceso.",
    webflowOneSite:
        "Webflow dio acceso a más de un sitio. Abre de nuevo la app y permite el acceso a un solo sitio.",
    webflowExpired:
        "Esta conexión con Webflow ha terminado. Abre de nuevo la app de AnalyticsTrend desde Webflow.",
    webflowBadKey:
        "Esa no es una clave de escritura. Cópiala de la página de instalación de tu proyecto en AnalyticsTrend: empieza por wk_ seguido de 32 letras y números.",
    webflowNotWebsite:
        "Esa clave de escritura es de un proyecto de extensión o de app. Pega la clave de un proyecto de sitio web.",
    webflowNoProject:
        "Ningún proyecto tiene esa clave de escritura. Comprueba que la copiaste entera.",
    webflowFailed: "Webflow no aceptó el cambio. Inténtalo de nuevo en un momento.",
    webflowRate: "Demasiados intentos desde esta red en esta hora. Inténtalo más tarde.",
} satisfies Catalog<typeof en>;
