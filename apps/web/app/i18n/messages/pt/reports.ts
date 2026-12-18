import type { Catalog } from "../../catalog.ts";
import type en from "../en/reports.ts";

export default {
    getFirstEvent: "Receba seu primeiro evento",
    perDay: "{people} por dia",
    perWeek: "{people} por semana",
    perMonth: "{people} por mês",
    noEventFigures:
        "Com um filtro, os eventos são mantidos por 90 dias, então este período não tem números de eventos.",
    eventFiguresFrom:
        "Os números de eventos são contados a partir de {day}: com um filtro, os eventos são mantidos por 90 dias.",
    events: "Eventos",
    notKept: "Não mantidos para este período",
    since: "Desde {day}",
    newVisitors: "Novos visitantes",
    dayOnlyOnceADay: "Os visitantes contados sem guardar nada são contados uma vez por dia.",
    newNeedsStoredId: "Só os visitantes com um ID guardado podem ser novos.",
    installsFirstOpens: "Instalações (primeiras aberturas)",
    installs: "Instalações",
    activeToday: "Ativos hoje",
    soFarUtc: "até agora · {day}, UTC",
    activeLastDay: "Ativos no último dia",
    dayUtc: "{day}, UTC",
    uninstalls: "Desinstalações",
    average: "Média",
    topEvents: "Principais eventos",
    eventsKeptRecent: "Com um filtro, os eventos são mantidos apenas pelos últimos 90 dias.",
    event: "Evento",
    seeAllEvents: "Ver todos os eventos",
    recentActivity: "Atividade recente",
    live: "Ao vivo",
    filtersDoNotApply: "Os últimos eventos de todos os visitantes: os filtros não se aplicam aqui.",
    noEventsYet: "Ainda não há eventos.",
    latestCaption: "Os últimos eventos recebidos, do mais recente para o mais antigo",
    seeEveryEvent: "Ver cada evento",
    topCountries: "Principais países",
    country: "País",
    wordCountry: "país",
    seeAllCountries: "Ver todos os países",
    topScreens: "Principais telas",
    screen: "Tela",
    screenViews: "Visualizações de tela",
    seeAllScreens: "Ver todas as telas",
    topPages: "Principais páginas",
    page: "Página",
    pageViews: "Visualizações de página",
    seeAllPages: "Ver todas as páginas",
    liveFootnote:
        "Os números de visitantes e a atividade recente são ao vivo. Os eventos são totalizados a cada hora, então os mais recentes podem levar até uma hora para aparecer.",
    noDeviceData: "Ainda não há dados de dispositivos neste período.",
    browser: "Navegador",
    operatingSystem: "Sistema operacional",
    device: "Dispositivo",
    wordBrowser: "navegador",
    wordSystem: "sistema",
    wordDeviceType: "tipo de dispositivo",
    wordDevice: "dispositivo",
    whyDeviceApp:
        "o aplicativo não declarou nenhum, chegaram antes de ele ser registrado ou foram enviados de um servidor",
    whyDeviceWeb: "chegaram antes de ele ser registrado ou foram enviados de um servidor",
    seeAllDevices: "Ver todos os dispositivos",
    noVersionsRecorded: "Nenhuma versão registrada neste período.",
    howToSendVersion: "Como enviar uma versão",
    version: "Versão",
    wordVersion: "versão",
    seeAllVersions: "Ver todas as versões",

    pagesNotKept:
        "Com um filtro, as visualizações de página são mantidas por 90 dias, então nenhuma pode ser contada neste período.",
    screensNotKept:
        "Com um filtro, as visualizações de tela são mantidas por 90 dias, então nenhuma pode ser contada neste período.",
    pagesNothingYet:
        "Ainda não há nada neste período. As visualizações de página são contadas a cada hora, então as da última hora aparecem depois.",
    screensNothingYet:
        "Ainda não há nada neste período. As visualizações de tela são contadas a cada hora, então as da última hora aparecem depois.",
    pagesMore: {
        one: "E mais {count} página, com {views} visualizações de página no total.",
        many: "E mais {count} páginas, com {views} visualizações de página no total.",
        other: "E mais {count} páginas, com {views} visualizações de página no total.",
    },
    screensMore: {
        one: "E mais {count} tela, com {views} visualizações de tela no total.",
        many: "E mais {count} telas, com {views} visualizações de tela no total.",
        other: "E mais {count} telas, com {views} visualizações de tela no total.",
    },
    pagesPeopleFrom:
        "Os {people} são contados a partir de {day}: quem viu cada página é mantido por 90 dias.",
    screensPeopleFrom:
        "Os {people} são contados a partir de {day}: quem viu cada tela é mantido por 90 dias.",
    pagesCountedFrom:
        "Contadas a partir de {day}: com um filtro, as visualizações de página são mantidas por 90 dias.",
    screensCountedFrom:
        "Contadas a partir de {day}: com um filtro, as visualizações de tela são mantidas por 90 dias.",

    groupBy: "Agrupar por",
    channels: "Canais",
    sources: "Origens",
    mediums: "Mídias",
    campaigns: "Campanhas",
    contents: "Conteúdos",
    terms: "Termos",
    wordChannel: "canal",
    wordSource: "origem",
    wordMedium: "mídia",
    wordCampaign: "campanha",
    wordContent: "conteúdo",
    wordTerm: "termo",
    wordChannels: "canais",
    wordSources: "origens",
    wordMediums: "mídias",
    wordCampaigns: "campanhas",
    wordContents: "conteúdos",
    wordTerms: "termos",
    eventNotCounted:
        "Com um filtro, os eventos são mantidos por 90 dias, então {event} não pode ser contado neste período.",
    noVisitorsYet: "Ainda não há visitantes neste período.",
    visitorsBy: "Visitantes por {dimension}",
    sourcesCaption: "Visitantes por {dimension}, do maior para o menor número de visitantes",
    sourcesCaptionEvent:
        "Visitantes e {event} por {dimension}, do maior para o menor número de visitantes",
    versus: "em relação {previous}",
    pagesOf: "Páginas de {list}",
    conversionRateDefinition:
        "A taxa de conversão é a proporção de visitas diárias em que {event} aconteceu: dos dias em que um visitante chegou por este caminho, a proporção em que ele fez isso.",
    directMeans:
        "<strong>(direct)</strong> significa que a visita chegou sem nada indicando outra origem: digitada, de um favorito ou de um aplicativo que esconde para onde seus links levam.",
    notSetTag:
        "<strong>(not set)</strong> significa que o link não tinha a tag utm_{tag}, que a visita veio antes de as tags serem registradas ou que a captura automática estava desativada.",
    notSetSource:
        "<strong>(not set)</strong> significa que a origem é desconhecida: a visita veio antes de as origens serem registradas ou com a captura automática desativada.",
    visitDefinition:
        "Uma visita é a atividade de um visitante até passarem 30 minutos sem nada. A taxa de rejeição é a proporção de visitas que viram uma página, não fizeram mais nada e, quando a página informou, ficaram menos de 10 segundos.",
    sourcesFootnote:
        "Os visitantes são ao vivo. Os totais de eventos e as taxas de conversão são contados a cada hora, então os eventos mais recentes podem levar até uma hora para aparecer aqui.",

    referringSites: "Sites de referência",
    site: "Site",
    wordSite: "site",
    noReferrerNote:
        "As visitas sem site de referência (digitadas, de um favorito ou só de um link com tags) estão em <sources>Origens</sources>.",
    landingPages: "Páginas de chegada",

    everyEvent: "Todos os eventos",
    noEventsSetup:
        "Ainda não há eventos. <setup>Conclua a instalação</setup> para começar a enviá-los.",
    noneCounted:
        "Com um filtro, os eventos são mantidos por 90 dias, então nenhum pode ser contado neste período.",
    busiestEvents: "Eventos mais frequentes",
    wordEvents: "eventos",
    nothingYetHourly:
        "Ainda não há nada neste período. Os totais são contados a cada hora, então os eventos recebidos na última hora aparecem primeiro nos últimos eventos abaixo.",
    moreNames: {
        one: "E mais {count} nome, com {events} eventos no total.",
        many: "E mais {count} nomes, com {events} eventos no total.",
        other: "E mais {count} nomes, com {events} eventos no total.",
    },
    eventsCountedFrom:
        "Contados a partir de {day}: com um filtro, os eventos são mantidos por 90 dias.",
    latestEvents: "Últimos eventos",
    nothingReceived: "Nada recebido ainda.",
    latestCaptionCount: "Os últimos {count} eventos recebidos, do mais recente para o mais antigo",

    locationReports: "Relatórios de localização",
    countries: "Países",
    languages: "Idiomas",
    language: "Idioma",
    wordLanguage: "idioma",
    whyLocation:
        "chegaram antes de ela ser registrada, recusaram compartilhá-la ou foram enviados de um servidor",
    whyLanguage: "chegaram antes de os idiomas serem registrados, ou o navegador não enviou nenhum",
    languagesFrom: "Os idiomas são registrados desde {day}.",
    mapByCountry: "Mapa de {people} por país",
    mapByRegion: "Mapa de {people} por região",
    world: "← Mundo",
    regionsOf: "Regiões de {country}",
    region: "Região",
    wordRegion: "região",
    regionsListed:
        "As regiões são registradas em 21 países, onde a base de localização nomeia estados, províncias e territórios com confiabilidade. <link>Quais países</link>",

    browsers: "Navegadores",
    operatingSystems: "Sistemas operacionais",
    deviceType: "Tipo de dispositivo",
    deviceTypes: "Tipos de dispositivo",
    deviceReports: "Relatórios de dispositivos",

    shareByVersion: "Proporção de {people} por versão",
    lastDay: "{title}, no último dia: {values}",
    lastWeek: "{title}, na última semana: {values}",
    lastMonth: "{title}, no último mês: {values}",
    versionShare: "{version} {value}",
    versionNoData: "{version} sem dados",
    otherVersions: "Outras versões",
    newest: "Mais recente",
    newestVersion: "{version} (mais recente)",
    noVersionsInRange: "Nenhuma versão neste período.",
    whyVersion: "o aplicativo não enviou nenhuma, ou chegaram antes de as versões serem mantidas",
    theGoal: "a meta",
    shareOfPeople: "% de {people}",

    when: "Quando",
    details: "Detalhes",
    visitor: "Visitante",
    unknown: "Desconhecido",
    pagesOfLatest: "Páginas dos últimos eventos",
    mapLoading: "Carregando o mapa",
    mapFailed: "Não foi possível carregar o mapa.",
    mapNone: "Nenhum",
    mapLegend: "Legenda de {title}",
    mapNothing: "Não há {unit} para mostrar no mapa neste período.",
    mapCredit: "Formas: Natural Earth",
    mapSummary: "{title}: {places}; {top} na frente, com {count}",
    mapEmpty: "{title}: nenhum {unit} neste período",
    mapCountries: { one: "{count} país", many: "{count} países", other: "{count} países" },
    mapRegions: { one: "{count} região", many: "{count} regiões", other: "{count} regiões" },
    mapCountriesMissing: {
        one: "{count} país com {unit} é pequeno demais para aparecer nesta escala; ele está na tabela.",
        many: "{count} países com {unit} são pequenos demais para aparecer nesta escala; eles estão na tabela.",
        other: "{count} países com {unit} são pequenos demais para aparecer nesta escala; eles estão na tabela.",
    },
    mapRegionsMissing: {
        one: "{count} região com {unit} não tem forma neste mapa; ela está na tabela.",
        many: "{count} regiões com {unit} não têm forma neste mapa; elas estão na tabela.",
        other: "{count} regiões com {unit} não têm forma neste mapa; elas estão na tabela.",
    },
} satisfies Catalog<typeof en>;
