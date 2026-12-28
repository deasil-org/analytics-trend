import type { Catalog } from "../../catalog.ts";
import type en from "../en/projects.ts";

export default {
    projectIsOne: "Un proyecto es un sitio web o una extensión de navegador.",
    projectsCount: {
        one: "{count} proyecto · últimos 7 días",
        many: "{count} proyectos · últimos 7 días",
        other: "{count} proyectos · últimos 7 días",
    },
    noProjectsYet: "Todavía no hay proyectos",
    createFirst: "Crea tu primer proyecto",
    createFirstLead:
        "Ponle nombre, indica si es un sitio web o una extensión de navegador, y obtendrás una clave de escritura y un fragmento de instalación con la clave ya incluida. Los eventos aparecen aquí segundos después de la primera carga de página.",
    createAProject: "Crear un proyecto",
    noProjectsShared:
        "Todavía no se ha compartido contigo ningún proyecto de esta cuenta. Un Admin puede añadir algunos.",
    backToProjects: "Volver a tus proyectos",
    onePerProduct:
        "Un proyecto por sitio web, extensión o aplicación. Puedes crear tantos como necesites.",
    roleAskAdmin:
        "Tu rol en {account} es {role}. Pide a un admin el rol Escritura para crear proyectos.",
    projectName: "Nombre del proyecto",
    projectNameHint: "El nombre con el que tu equipo lo conoce. Puedes cambiarlo más tarde.",
    whatMeasuring: "¿Qué vas a medir?",
    aWebsite: "Un sitio web",
    websiteHint:
        "Vistas de página, fuentes y objetivos, con una etiqueta script, npm, WordPress o Google Tag Manager.",
    anExtension: "Una extensión de navegador",
    extensionHint:
        "Chrome y Firefox, compatible con Manifest V3, con las instalaciones y desinstalaciones contadas.",
    anApp: "Una aplicación",
    appHint: "Móvil, escritorio, servidor o juego, que envía sus eventos por HTTP.",
    createProject: "Crear proyecto",
    nextStep: "Después: la clave de escritura del proyecto y cómo instalarlo.",
    couldNotCreate: "No se pudo crear el proyecto.",
    writeKey: "Clave de escritura",
    public: "Pública",
    copyKey: "Copiar la clave",
    publicByDesign:
        "Pública por diseño: solo puede enviar eventos a este proyecto, nunca leerlos. Es segura en código del lado del cliente. Para reemplazarla, ve a <settings>Ajustes</settings>.",
    install: "Instalación",
    name: "Nombre",
    rename: "Cambiar nombre",
    kind: "Tipo",
    created: "Creado",
    projectId: "ID del proyecto",
    rotateConfirm: "Entiendo que los eventos enviados con la clave anterior dejarán de aceptarse",
    rotateKey: "Renovar la clave de escritura",
    rotateNeedsWrite: "Renovar la clave requiere el rol Escritura.",
    dataRetention: "Conservación de datos",
    retentionText:
        "Los eventos individuales se guardan {days} días y luego se eliminan. Los totales diarios y los recuentos de usuarios activos se guardan indefinidamente, así que tu historial sobrevive cuando el detalle caduca.",
    exportRaw: "Exportar eventos sin procesar",
    exportLead:
        "Todos los eventos de los últimos 7, 30 o 90 días, en CSV. Cada exportación reemplaza los identificadores de visitantes por tokens que solo coinciden dentro del archivo.",
    days: "Días",
    downloadRaw: "Descargar eventos sin procesar",
    deleteProject: "Eliminar proyecto",
    deleteLead:
        "Eliminar {name} borra sus eventos, sus totales y su clave de escritura. No se puede deshacer.",
    typeToConfirm: "Escribe <name>{name}</name> para confirmar",
    deleteThis: "Eliminar este proyecto",
    nameNotSaved: "No se pudo guardar ese nombre.",
    renamedTo: "Ahora se llama {name}.",
    confirmBeforeRotating: "Confirma el cambio antes de renovar la clave.",
    keyNotRotated: "No se pudo renovar la clave.",
    keyRotated:
        "Clave de escritura renovada. Actualiza tu fragmento de instalación para seguir enviando eventos.",
    originsNotSaved: "No se pudieron guardar los dominios permitidos.",
    originsSaved: "Dominios permitidos guardados.",
    uninstallPageHeading: "Después de una desinstalación",
    uninstallPageLabel: "Abrir esta página",
    uninstallPageHelp:
        "Cuando alguien quita tu extensión, su navegador abre esta página, si permite los datos de uso: si los desactivó, el SDK borra el enlace de desinstalación. AnalyticsTrend cuenta primero la desinstalación y luego lo envía aquí sin ningún identificador. Déjalo vacío para una página en blanco.",
    uninstallPageSaved: "Página de desinstalación guardada.",
    uninstallPageNotSaved: "No se pudo guardar la página de desinstalación.",
    uninstallPageNeedsWrite:
        "Solo los miembros que pueden cambiar el proyecto pueden elegir esta página.",
    storageHeading: "Almacenamiento",
    storageIsOff:
        "El almacenamiento está desactivado: no se guarda nada en los dispositivos de los visitantes. Un visitante solo se reconoce durante un día, así que la retención, los visitantes nuevos y recurrentes, y los recorridos y embudos que pasan la medianoche no lo incluyen.",
    storageIsOn:
        "El almacenamiento está activado: el script guarda un ID aleatorio en el navegador de cada visitante, así que la retención y todos los demás informes funcionan de un día a otro.",
    storageTurnOnEffect:
        'Con el almacenamiento activado se guarda un ID aleatorio en el navegador de cada visitante. En la UE y el Reino Unido, eso suele requerir antes el consentimiento del visitante: da data-storage="on" solo a los visitantes que aceptaron. Cada visitante empieza como nuevo, ya que no había nada guardado para reconocerlo.',
    storageTurnOffEffect:
        'Los visitantes de antes ya no se pueden relacionar con nadie después, así que las cohortes de retención dejan de crecer desde hoy. Quita también data-storage="on" del fragmento: el script borra entonces el ID anterior del navegador de cada visitante en su próxima visita.',
    storageWhenLink: "Cuándo activar el almacenamiento",
    storageConfirm: "Entiendo lo que cambia",
    storageTurnOn: "Activar el almacenamiento",
    storageTurnOff: "Desactivar el almacenamiento",
    confirmBeforeStorage: "Confirma el cambio antes de cambiar el almacenamiento.",
    storageSaved: "Almacenamiento guardado.",
    storageNotSaved: "No se pudo guardar el almacenamiento.",
    storageNeedsWrite:
        "Solo los miembros que pueden cambiar el proyecto pueden cambiar el almacenamiento.",
    storageSnippetStoresId:
        "El fragmento de este sitio todavía guarda un ID. Actualiza el script, o activa el almacenamiento en los ajustes del proyecto.",
    storageSnippetStoresNothing:
        'El almacenamiento está activado, pero el fragmento de este sitio no guarda nada. Añade data-storage="on" para mantener la retención.',
    originNotAllowed: "No se pudo permitir ese origen.",
    originAllowed: "{origin} está permitido.",
    typeExactly: "Escribe {name} exactamente para eliminarlo.",
    notDeleted: "No se pudo eliminar el proyecto.",
    warningUnlisted:
        "Llegaron eventos desde {count} dominios: {origins}. Si algunos no son tuyos, indica los que sí lo son.",
    warningRefused: "Se rechazaron {count} eventos de {origins}. Si alguno es tuyo, permítelo.",
    originNone: "Sin origen (no es un navegador)",
    originOther: "Otros orígenes (más allá de los 50 contados)",
    originFirefox: "Extensiones de Firefox",
    originSafari: "Extensiones de Safari",
    allowed: "Permitido",
    allowNamed: "Permitir {origin}",
    allow: "Permitir",
    turnedAway: "Rechazados",
    allowedExtensions: "Extensiones permitidas",
    allowedDomains: "Dominios permitidos",
    onlyThese: "Solo estos pueden enviar eventos a este proyecto:",
    anySite: "Cualquier sitio puede enviar eventos a este proyecto.",
    limitText:
        "Esto impide que tu fragmento se reutilice en el sitio de otra persona y el tráfico perdido de copias de tu extensión. No puede detener a quien envía eventos desde un script, porque un script puede decir que viene de cualquier dominio.",
    extensionIdsLabel: "ID de extensiones permitidas, uno por línea",
    domainsLabel: "Dominios permitidos, uno por línea",
    extensionIdsHint:
        "El ID de 32 letras de la dirección de Chrome Web Store o Edge Add-ons. Una misma extensión tiene un ID distinto en cada tienda, así que indica los dos.",
    domainsHint:
        "example.com permite ese host. *.example.com permite sus subdominios, pero no el propio example.com. Déjalo vacío para aceptar cualquier sitio.",
    acceptFirefoxSafari: "Aceptar eventos de Firefox y Safari",
    firefoxSafariHint:
        "Esto deja pasar cualquier extensión de Firefox o Safari, no solo la tuya, porque sus direcciones cambian en cada instalación.",
    save: "Guardar",
    seenCaption: "De dónde llegaron los eventos en los últimos 30 días",
    origin: "Origen",
    events: "Eventos",
    lastSeen: "Visto por última vez",
    status: "Estado",
    installWith: "Instalar con",
    npmPackage: "Paquete npm",
    scriptTag: "Etiqueta script",
    webGuide: "Guía de instalación para sitios web",
    chromeGuide: "Guía de instalación para Chrome",
    firefoxGuide: "Guía de instalación para Firefox",
    installPackage: "Instala el paquete",
    copyCommand: "Copiar el comando",
    addToSite: "Añádelo a tu sitio",
    addToBackground: "Añádelo a tu script en segundo plano",
    copyCode: "Copiar el código",
    singlePageApp:
        '¿Una aplicación de una sola página? Añade <code>pageViews: "history"</code> a <code>init</code> y los cambios de ruta cuentan como vistas de página.',
    callInitBackground:
        "Llama a initBackground en el nivel superior del script en segundo plano, antes de cualquier await.",
    checkItWorks: "Comprueba que funciona",
    loadAPage: "Carga una página de tu sitio.",
    runYourApp: "Ejecuta tu aplicación.",
    openExtension: "Abre tu extensión.",
    firstEventAppears: "Su primer evento aparece en Actividad reciente en segundos.",
    sendFromApp: "Envía eventos desde tu aplicación",
    anyApp: 'Cualquier aplicación que pueda enviar una solicitud HTTP: móvil, escritorio, servidor o juego. Guarda un id aleatorio por usuario, y pon <code>"location": false</code> cuando un servidor envíe en nombre de un usuario.',
    appGuide: "Guía de instalación para aplicaciones",
    addTag: "Añade la etiqueta a cada página",
    copyTag: "Copiar la etiqueta",
    inTheHead:
        "En el <code>{head}</code>. Cuenta una vista de página al cargar y en cada cambio de ruta por sí sola. Mantén la versión fijada: el hash de integridad solo coincide con este archivo.",
    declareManifest: "Decláralo en tu manifiesto",
    copyManifest: "Copiar el manifiesto",
    mergeManifest:
        "Combina esto con tu <code>manifest.json</code>. Reemplaza el id por el tuyo, como <code>name@yourdomain.com</code>: Firefox necesita uno que ningún otro complemento use. <code>storage</code> es el único permiso que necesita el SDK. Firefox pregunta al instalar si se quieren compartir estadísticas, y el SDK no envía nada si no se acepta.",
    preferScript: "¿Prefieres una etiqueta script?",
    useScript: "Usar la etiqueta script",
    // Installing from a platform.
    platformGuide: "Guía de instalación de {platform}",
    installPlugin: "Instala el plugin",
    wordpressUpload:
        "Descarga el zip del plugin desde la <link>última versión</link>. En WordPress, ve a Plugins → Añadir nuevo plugin → Subir plugin, elige el archivo y luego Instalar ahora y Activar.",
    wordpressFromStore:
        "En WordPress, ve a Plugins → Añadir nuevo plugin, busca AnalyticsTrend y elige Instalar ahora y Activar.",
    wordpressUploadInstead: "O sube el zip de la <link>última versión</link>.",
    pasteKey: "Pega tu clave de escritura",
    wordpressPasteKey:
        "Ve a Ajustes → AnalyticsTrend, pega esta clave y guarda. Los administradores y editores con sesión iniciada no se cuentan, así que compruébalo desde una ventana privada.",
    addTemplate: "Añade la plantilla",
    gtmImport:
        "Descarga <link>template.tpl</link>. En Tag Manager, ve a Plantillas → Plantillas de etiquetas → Nueva, abre el menú ⋮, elige Importar, selecciona el archivo y guarda.",
    gtmFromGallery:
        "En Tag Manager, ve a Plantillas → Plantillas de etiquetas → Buscar en la galería, busca AnalyticsTrend y añádela a tu espacio de trabajo.",
    gtmImportInstead: "O importa <link>template.tpl</link> a mano.",
    addGtmTag: "Añade la etiqueta",
    gtmTag: "Ve a Etiquetas → Nueva y elige AnalyticsTrend. Pega esta clave, pon el activador Inicialización - Todas las páginas y envía el contenedor.",
    addWebflowApp: "Añade la app de AnalyticsTrend",
    webflowFromApp:
        "En Webflow, abre el panel Apps, busca AnalyticsTrend en el Marketplace e instálala en tu sitio. Te pide esta clave, añade el script a cada página y lo quita si desinstalas la app.",
    webflowPaidPlan:
        "En Webflow, el código personalizado necesita un plan de sitio de pago o un plan de espacio de trabajo de pago.",
    publishSite: "Publica tu sitio",
    webflowPublish:
        "El código personalizado solo se ejecuta en el sitio publicado, así que publícalo antes de comprobarlo.",
    ghostHead: "En Ghost Admin, ve a Settings → Code injection, pega esto en Site header y guarda.",
    usingFramework: "¿Usas un framework?",
    codeLanguage: "Lenguaje",
    codeOf: "Código {language}",
    fullExample:
        "<link>Ver el ejemplo completo en {language}</link>, con la cola y los reintentos, en GitHub.",
    trend14: "Tendencia de 14 días",
    trendOf: "Tendencia de {name}",
    finishSetup: "Terminar la instalación",
    // Importing history.
    importHistory: "Importar historial",
    importPanelLead:
        "Trae tu historial de Google Analytics, Plausible o Fathom, para que tus gráficos sigan donde se quedó.",
    importNone: "Todavía no hay nada importado.",
    importSourceGa4: "Google Analytics",
    importSourcePlausible: "Plausible",
    importSourceFathom: "Fathom",
    importDays: "del {from} al {to}",
    importQueued: "Esperando para empezar",
    importRunning: "Importando, {percent} hecho",
    importDone: "Importado",
    importFailed: "Detenido",
    importWithheld: "Google omitió algunas cifras pequeñas para proteger la privacidad.",
    importDelete: "Eliminar",
    importDeleted: "La importación se eliminó, junto con sus días.",
    importNotDeleted: "No se pudo eliminar la importación.",
    importWhatTitle: "Qué se importa",
    importCarries:
        "Visitantes, páginas vistas, visitas, porcentaje de rebote y duración de las visitas; páginas y páginas de entrada; canales, fuentes y campañas; países, regiones, dispositivos e idiomas; y el total diario de cada evento.",
    importNotCarried:
        "No se pueden importar embudos, recorridos, retención, versiones ni ingresos, ni nada sobre una persona: los totales de las otras herramientas no los incluyen.",
    importNumbers:
        "Los días importados son totales diarios sumados. Un visitante que vino varios días importados cuenta una vez por día, así que un periodo de días importados muestra más visitantes que la otra herramienta. Los días son los de la zona horaria de la otra herramienta.",
    importStops:
        "El historial termina el día antes del primer evento propio de este proyecto, para que ningún día cuente dos veces.",
    importFree: "Las importaciones son gratis y nunca cuentan para tus eventos del mes.",
    importGoogleLead:
        "Inicia sesión con Google y elige una propiedad de GA4. AnalyticsTrend la lee una vez y luego olvida el acceso.",
    importGoogleButton: "Iniciar sesión con Google",
    importGoogleOff: "Todavía no está disponible en este servidor.",
    importProperty: "Propiedad de GA4",
    importHostname: "Sitio que importar",
    importHostnameLead: "Esta propiedad vio más de un sitio. Elige el que mide este proyecto.",
    importFirstDay: "Primer día que importar",
    importFirstDayHint: "Déjalo vacío para importar todo lo que haya.",
    importStart: "Empezar la importación",
    importPlausibleLead:
        "En Plausible, abre la configuración del sitio, luego Imports & Exports, y elige la exportación a CSV. Sube aquí el archivo zip que te envía, de hasta 50 MB.",
    importFile: "Archivo de exportación (.zip)",
    importUpload: "Subir e importar",
    importHostnames:
        "Esta exportación tiene más de un sitio ({hostnames}), y se importaron juntos.",
    importFathomLead:
        "Pega un token de API de Fathom (Settings, luego API) con acceso de lectura. Solo se guarda mientras dura la importación, y cada solicitud que hace cuenta para tus páginas vistas de Fathom.",
    importToken: "Token de API",
    importConnect: "Conectar",
    importSite: "Sitio de Fathom",
    importOverlap: "Estos días se solapan con tu importación de {source}. ¿Reemplazarla?",
    importReplace: "Reemplazarla",
    importReplaceUpload: "Reemplazar una importación con la que se solapen estos días",
    importStarted:
        "La importación empezó. Sigue en segundo plano, y cada admin recibe un correo cuando termina.",
    importBack: "Volver a la configuración",
    importChoose: "Elige una propiedad",
    importGoogleRefused: "Google no dio acceso, así que no se importó nada. Inténtalo de nuevo.",
    importDeleteNamed: "Eliminar la importación de {source}",
    importTooLarge:
        "Este archivo supera los 50 MB. Exporta un periodo más corto desde Plausible y sube cada parte.",
    importTruncated:
        "Fathom devuelve como máximo {rows} filas por día, así que en los días de más tráfico faltan las páginas o fuentes más pequeñas.",
    // The Webflow app's page; each refusal as the API words it.
    webflowPageTitle: "Añadir AnalyticsTrend a Webflow",
    webflowAddTitle: "Añadir AnalyticsTrend a {site}",
    webflowPasteLead:
        "Pega la clave de escritura de tu proyecto de sitio web. Está en la página de instalación del proyecto en AnalyticsTrend y empieza por wk_.",
    webflowKeyLabel: "Clave de escritura",
    webflowAdd: "Añadir a cada página",
    webflowLinkEvents: "Contar los clics en enlaces a otros sitios y las descargas de archivos",
    webflowInstalledTitle: "AnalyticsTrend está en {site}",
    webflowInstalledWith: "Añadido con <code>{key}</code>.",
    webflowInstalledLinks:
        "También cuenta los clics en enlaces a otros sitios y las descargas de archivos.",
    webflowChange: "Cambiar",
    webflowRemove: "Quitar",
    webflowDoneTitle: "Añadido a cada página",
    webflowDoneLead:
        "Publica tu sitio en Webflow para empezar a contar: el código personalizado solo se ejecuta en el sitio publicado. Para cambiarlo o quitarlo más adelante, vuelve a abrir la app desde el panel Apps de tu sitio.",
    webflowRemovedTitle: "Quitado de cada página",
    webflowRemovedLead:
        "Publica tu sitio en Webflow para quitar el script del sitio en vivo. AnalyticsTrend ya no tiene acceso a tu sitio.",
    webflowExpiredTitle: "Abre de nuevo la app desde Webflow",
    webflowExpiredLead:
        "Esta página puede cambiar tu sitio durante una hora después de que Webflow te envíe aquí. Abre la app desde el panel Apps de tu sitio para volver.",
    webflowOffTitle: "No se puede añadir desde Webflow",
    webflowRefusedTitle: "No se pudo conectar con Webflow",
    webflowOffRefusal:
        "Ahora mismo no se puede añadir AnalyticsTrend desde Webflow. Inténtalo más tarde o escribe a info@analyticstrend.com.",
    webflowRefusedRefusal:
        "Webflow no dio acceso a tu sitio. Abre de nuevo la app de AnalyticsTrend desde Webflow y permite el acceso.",
    webflowOneSiteRefusal:
        "Webflow dio acceso a más de un sitio. Abre de nuevo la app y permite el acceso a un solo sitio.",
    webflowExpiredRefusal:
        "Esta conexión con Webflow ha terminado. Abre de nuevo la app de AnalyticsTrend desde Webflow.",
    webflowBadKeyRefusal:
        "Esa no es una clave de escritura. Cópiala de la página de instalación de tu proyecto en AnalyticsTrend: empieza por wk_ seguido de 32 letras y números.",
    webflowNotWebsiteRefusal:
        "Esa clave de escritura es de un proyecto de extensión o de app. Pega la clave de un proyecto de sitio web.",
    webflowNoProjectRefusal:
        "Ningún proyecto tiene esa clave de escritura. Comprueba que la copiaste entera.",
    webflowFailedRefusal: "Webflow no aceptó el cambio. Inténtalo de nuevo en un momento.",
    webflowRateRefusal: "Demasiados intentos desde esta red en esta hora. Inténtalo más tarde.",
} satisfies Catalog<typeof en>;
