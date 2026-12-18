import type { Catalog } from "../../catalog.ts";
import type en from "../en/reports.ts";

export default {
    getFirstEvent: "Recibe tu primer evento",
    perDay: "{people} por día",
    perWeek: "{people} por semana",
    perMonth: "{people} por mes",
    noEventFigures:
        "Con un filtro, los eventos se guardan 90 días, así que este periodo no tiene cifras de eventos.",
    eventFiguresFrom:
        "Las cifras de eventos se cuentan desde el {day}: con un filtro, los eventos se guardan 90 días.",
    events: "Eventos",
    notKept: "No se guardan para este periodo",
    since: "Desde el {day}",
    newVisitors: "Visitantes nuevos",
    dayOnlyOnceADay: "Los visitantes contados sin guardar nada se cuentan una vez al día.",
    newNeedsStoredId: "Solo los visitantes con un ID guardado pueden ser nuevos.",
    installsFirstOpens: "Instalaciones (primeras aperturas)",
    installs: "Instalaciones",
    activeToday: "Activos hoy",
    soFarUtc: "hasta ahora · {day}, UTC",
    activeLastDay: "Activos el último día",
    dayUtc: "{day}, UTC",
    uninstalls: "Desinstalaciones",
    average: "Promedio",
    topEvents: "Eventos principales",
    eventsKeptRecent: "Con un filtro, los eventos solo se guardan durante los últimos 90 días.",
    event: "Evento",
    seeAllEvents: "Ver todos los eventos",
    recentActivity: "Actividad reciente",
    live: "En vivo",
    filtersDoNotApply:
        "Los últimos eventos de todos los visitantes: los filtros no se aplican aquí.",
    noEventsYet: "Todavía no hay eventos.",
    latestCaption: "Los últimos eventos recibidos, del más reciente al más antiguo",
    seeEveryEvent: "Ver cada evento",
    topCountries: "Países principales",
    country: "País",
    wordCountry: "país",
    seeAllCountries: "Ver todos los países",
    topScreens: "Pantallas principales",
    screen: "Pantalla",
    screenViews: "Vistas de pantalla",
    seeAllScreens: "Ver todas las pantallas",
    topPages: "Páginas principales",
    page: "Página",
    pageViews: "Vistas de página",
    seeAllPages: "Ver todas las páginas",
    liveFootnote:
        "Las cifras de visitantes y la actividad reciente son en vivo. Los eventos se totalizan cada hora, así que los más recientes pueden tardar hasta una hora en aparecer.",
    noDeviceData: "Todavía no hay datos de dispositivos en este periodo.",
    browser: "Navegador",
    operatingSystem: "Sistema operativo",
    device: "Dispositivo",
    wordBrowser: "navegador",
    wordSystem: "sistema",
    wordDeviceType: "tipo de dispositivo",
    wordDevice: "dispositivo",
    whyDeviceApp:
        "su aplicación no declaró ninguno, llegaron antes de que se registrara o se enviaron desde un servidor",
    whyDeviceWeb: "llegaron antes de que se registrara o se enviaron desde un servidor",
    seeAllDevices: "Ver todos los dispositivos",
    noVersionsRecorded: "No hay versiones registradas en este periodo.",
    howToSendVersion: "Cómo enviar una versión",
    version: "Versión",
    wordVersion: "versión",
    seeAllVersions: "Ver todas las versiones",

    pagesNotKept:
        "Con un filtro, las vistas de página se guardan 90 días, así que no se puede contar ninguna en este periodo.",
    screensNotKept:
        "Con un filtro, las vistas de pantalla se guardan 90 días, así que no se puede contar ninguna en este periodo.",
    pagesNothingYet:
        "Todavía no hay nada en este periodo. Las vistas de página se cuentan cada hora, así que las de la última hora aparecen más tarde.",
    screensNothingYet:
        "Todavía no hay nada en este periodo. Las vistas de pantalla se cuentan cada hora, así que las de la última hora aparecen más tarde.",
    pagesMore: {
        one: "Y {count} página más, con {views} vistas de página entre todas.",
        many: "Y {count} páginas más, con {views} vistas de página entre todas.",
        other: "Y {count} páginas más, con {views} vistas de página entre todas.",
    },
    screensMore: {
        one: "Y {count} pantalla más, con {views} vistas de pantalla entre todas.",
        many: "Y {count} pantallas más, con {views} vistas de pantalla entre todas.",
        other: "Y {count} pantallas más, con {views} vistas de pantalla entre todas.",
    },
    pagesPeopleFrom:
        "Los {people} se cuentan desde el {day}: quién vio cada página se guarda 90 días.",
    screensPeopleFrom:
        "Los {people} se cuentan desde el {day}: quién vio cada pantalla se guarda 90 días.",
    pagesCountedFrom:
        "Contadas desde el {day}: con un filtro, las vistas de página se guardan 90 días.",
    screensCountedFrom:
        "Contadas desde el {day}: con un filtro, las vistas de pantalla se guardan 90 días.",

    groupBy: "Agrupar por",
    channels: "Canales",
    sources: "Fuentes",
    mediums: "Medios",
    campaigns: "Campañas",
    contents: "Contenidos",
    terms: "Términos",
    wordChannel: "canal",
    wordSource: "fuente",
    wordMedium: "medio",
    wordCampaign: "campaña",
    wordContent: "contenido",
    wordTerm: "término",
    wordChannels: "canales",
    wordSources: "fuentes",
    wordMediums: "medios",
    wordCampaigns: "campañas",
    wordContents: "contenidos",
    wordTerms: "términos",
    eventNotCounted:
        "Con un filtro, los eventos se guardan 90 días, así que {event} no se puede contar en este periodo.",
    noVisitorsYet: "Todavía no hay visitantes en este periodo.",
    visitorsBy: "Visitantes por {dimension}",
    sourcesCaption: "Visitantes por {dimension}, de más a menos visitantes",
    sourcesCaptionEvent: "Visitantes y {event} por {dimension}, de más a menos visitantes",
    versus: "en comparación con {previous}",
    pagesOf: "Páginas de {list}",
    conversionRateDefinition:
        "La tasa de conversión es la proporción de visitas diarias en las que ocurrió {event}: de los días en que un visitante llegó por esta vía, la proporción en la que lo hizo.",
    directMeans:
        "<strong>(direct)</strong> significa que la visita llegó sin nada que indicara otro origen: escrita, desde un marcador o desde una app que oculta adónde llevan sus enlaces.",
    notSetTag:
        "<strong>(not set)</strong> significa que el enlace no tenía la etiqueta utm_{tag}, que la visita llegó antes de que se registraran las etiquetas o que la captura automática estaba desactivada.",
    notSetSource:
        "<strong>(not set)</strong> significa que la fuente es desconocida: la visita llegó antes de que se registraran las fuentes o con la captura automática desactivada.",
    visitDefinition:
        "Una visita es la actividad de un visitante hasta que pasan 30 minutos sin nada. La tasa de rebote es la proporción de visitas que vieron una página, no hicieron nada más y, cuando la página lo indicó, se quedaron menos de 10 segundos.",
    sourcesFootnote:
        "Los visitantes son en vivo. Los totales de eventos y las tasas de conversión se cuentan cada hora, así que los eventos más recientes pueden tardar hasta una hora en aparecer aquí.",

    referringSites: "Sitios de referencia",
    site: "Sitio",
    wordSite: "sitio",
    noReferrerNote:
        "Las visitas sin sitio de referencia (escritas, desde un marcador o solo desde un enlace etiquetado) están en <sources>Fuentes</sources>.",
    landingPages: "Páginas de llegada",

    everyEvent: "Todos los eventos",
    noEventsSetup:
        "Todavía no hay eventos. <setup>Termina la instalación</setup> para empezar a enviarlos.",
    noneCounted:
        "Con un filtro, los eventos se guardan 90 días, así que no se puede contar ninguno en este periodo.",
    busiestEvents: "Eventos más frecuentes",
    wordEvents: "eventos",
    nothingYetHourly:
        "Todavía no hay nada en este periodo. Los totales se cuentan cada hora, así que los eventos recibidos en la última hora aparecen primero en los últimos eventos de abajo.",
    moreNames: {
        one: "Y {count} nombre más, con {events} eventos entre todos.",
        many: "Y {count} nombres más, con {events} eventos entre todos.",
        other: "Y {count} nombres más, con {events} eventos entre todos.",
    },
    eventsCountedFrom: "Contados desde el {day}: con un filtro, los eventos se guardan 90 días.",
    latestEvents: "Últimos eventos",
    nothingReceived: "Todavía no se ha recibido nada.",
    latestCaptionCount: "Los últimos {count} eventos recibidos, del más reciente al más antiguo",

    locationReports: "Informes de ubicación",
    countries: "Países",
    languages: "Idiomas",
    language: "Idioma",
    wordLanguage: "idioma",
    whyLocation:
        "llegaron antes de que se registrara, se negaron a compartirlo o se enviaron desde un servidor",
    whyLanguage:
        "llegaron antes de que se registraran los idiomas, o su navegador no envió ninguno",
    languagesFrom: "Los idiomas se registran desde el {day}.",
    mapByCountry: "Mapa de {people} por país",
    mapByRegion: "Mapa de {people} por región",
    world: "← Mundo",
    regionsOf: "Regiones de {country}",
    region: "Región",
    wordRegion: "región",
    regionsListed:
        "Las regiones se registran en 21 países, donde la base de ubicaciones nombra con fiabilidad estados, provincias y territorios. <link>Qué países</link>",

    browsers: "Navegadores",
    operatingSystems: "Sistemas operativos",
    deviceType: "Tipo de dispositivo",
    deviceTypes: "Tipos de dispositivo",
    deviceReports: "Informes de dispositivos",

    shareByVersion: "Proporción de {people} por versión",
    lastDay: "{title}, el último día: {values}",
    lastWeek: "{title}, la última semana: {values}",
    lastMonth: "{title}, el último mes: {values}",
    versionShare: "{version} {value}",
    versionNoData: "{version} sin datos",
    otherVersions: "Otras versiones",
    newest: "Más reciente",
    newestVersion: "{version} (más reciente)",
    noVersionsInRange: "No hay versiones en este periodo.",
    whyVersion:
        "su aplicación no envió ninguna, o llegaron antes de que se guardaran las versiones",
    theGoal: "el objetivo",
    shareOfPeople: "% de {people}",

    when: "Cuándo",
    details: "Detalles",
    visitor: "Visitante",
    unknown: "Desconocido",
    pagesOfLatest: "Páginas de los últimos eventos",
    mapLoading: "Cargando el mapa",
    mapFailed: "No se pudo cargar el mapa.",
    mapNone: "Ninguno",
    mapLegend: "Leyenda de {title}",
    mapNothing: "No hay {unit} que mostrar en el mapa en este periodo.",
    mapCredit: "Formas: Natural Earth",
    mapSummary: "{title}: {places}; {top} encabeza, con {count}",
    mapEmpty: "{title}: no hay {unit} en este periodo",
    mapCountries: { one: "{count} país", many: "{count} países", other: "{count} países" },
    mapRegions: { one: "{count} región", many: "{count} regiones", other: "{count} regiones" },
    mapCountriesMissing: {
        one: "{count} país con {unit} es demasiado pequeño para dibujarse a esta escala; está en la tabla.",
        many: "{count} países con {unit} son demasiado pequeños para dibujarse a esta escala; están en la tabla.",
        other: "{count} países con {unit} son demasiado pequeños para dibujarse a esta escala; están en la tabla.",
    },
    mapRegionsMissing: {
        one: "{count} región con {unit} no tiene forma en este mapa; está en la tabla.",
        many: "{count} regiones con {unit} no tienen forma en este mapa; están en la tabla.",
        other: "{count} regiones con {unit} no tienen forma en este mapa; están en la tabla.",
    },
} satisfies Catalog<typeof en>;
