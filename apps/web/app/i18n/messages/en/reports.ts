// The report screens: Overview, Pages and Screens,
// Sources, Referrals, Events, Locations, Devices and Versions, and the live
// activity table. Their frame and shared words are in the dashboard catalog.

export default {
    // Overview
    getFirstEvent: "Get your first event in",
    perDay: "{people} per day",
    perWeek: "{people} per week",
    perMonth: "{people} per month",
    noEventFigures:
        "Under a filter, events are kept for 90 days, so this range has no event figures.",
    eventFiguresFrom:
        "Event figures count from {day}: under a filter, events are kept for 90 days.",
    events: "Events",
    notKept: "Not kept for this range",
    since: "Since {day}",
    newVisitors: "New visitors",
    dayOnlyOnceADay: "Visitors counted without storing anything are counted once a day.",
    newNeedsStoredId: "Only visitors with a stored ID can be new.",
    installsFirstOpens: "Installs (first opens)",
    installs: "Installs",
    activeToday: "Active today",
    soFarUtc: "so far · {day}, UTC",
    activeLastDay: "Active on the last day",
    dayUtc: "{day}, UTC",
    uninstalls: "Uninstalls",
    average: "Average",
    topEvents: "Top events",
    eventsKeptRecent: "Under a filter, events are kept for the last 90 days only.",
    event: "Event",
    seeAllEvents: "See all events",
    recentActivity: "Recent activity",
    live: "Live",
    filtersDoNotApply: "Every visitor's latest events: filters do not apply here.",
    noEventsYet: "No events yet.",
    latestCaption: "The latest events received, newest first",
    seeEveryEvent: "See every event",
    topCountries: "Top countries",
    country: "Country",
    wordCountry: "country",
    seeAllCountries: "See all countries",
    topScreens: "Top screens",
    screen: "Screen",
    screenViews: "Screen views",
    seeAllScreens: "See all screens",
    topPages: "Top pages",
    page: "Page",
    pageViews: "Page views",
    seeAllPages: "See all pages",
    liveFootnote:
        "Visitor figures and recent activity are live. Event counts are totalled every hour, so the newest events can take up to an hour to show there.",
    noDeviceData: "No device data in this range yet.",
    browser: "Browser",
    operatingSystem: "Operating system",
    device: "Device",
    wordBrowser: "browser",
    wordSystem: "system",
    wordDeviceType: "device type",
    wordDevice: "device",
    whyDeviceApp: "their app declared none, they came before it was, or were sent from a server",
    whyDeviceWeb: "they came before it was, or were sent from a server",
    seeAllDevices: "See all devices",
    noVersionsRecorded: "No versions recorded in this range.",
    howToSendVersion: "How to send a version",
    version: "Version",
    wordVersion: "version",
    seeAllVersions: "See all versions",

    // Pages and screens
    pagesNotKept:
        "Under a filter, page views are kept for 90 days, so none can be counted for this range.",
    screensNotKept:
        "Under a filter, screen views are kept for 90 days, so none can be counted for this range.",
    pagesNothingYet:
        "Nothing in this range yet. Page views are counted every hour, so the last hour’s appear later.",
    screensNothingYet:
        "Nothing in this range yet. Screen views are counted every hour, so the last hour’s appear later.",
    pagesMore: {
        one: "And {count} more page, with {views} page views between them.",
        other: "And {count} more pages, with {views} page views between them.",
    },
    screensMore: {
        one: "And {count} more screen, with {views} screen views between them.",
        other: "And {count} more screens, with {views} screen views between them.",
    },
    pagesPeopleFrom: "{people} are counted from {day}: who saw which page is kept for 90 days.",
    screensPeopleFrom: "{people} are counted from {day}: who saw which screen is kept for 90 days.",
    pagesCountedFrom: "Counted from {day}: under a filter, page views are kept for 90 days.",
    screensCountedFrom: "Counted from {day}: under a filter, screen views are kept for 90 days.",

    // Sources
    groupBy: "Group by",
    channels: "Channels",
    sources: "Sources",
    mediums: "Mediums",
    campaigns: "Campaigns",
    contents: "Content",
    terms: "Terms",
    wordChannel: "channel",
    wordSource: "source",
    wordMedium: "medium",
    wordCampaign: "campaign",
    wordContent: "content",
    wordTerm: "term",
    wordChannels: "channels",
    wordSources: "sources",
    wordMediums: "mediums",
    wordCampaigns: "campaigns",
    wordContents: "content",
    wordTerms: "terms",
    eventNotCounted:
        "Under a filter, events are kept for 90 days, so {event} cannot be counted for this range.",
    noVisitorsYet: "No visitors in this range yet.",
    visitorsBy: "Visitors by {dimension}",
    sourcesCaption: "Visitors by {dimension}, most visitors first",
    sourcesCaptionEvent: "Visitors and {event} by {dimension}, most visitors first",
    versus: "vs {previous}",
    pagesOf: "Pages of {list}",
    conversionRateDefinition:
        "Conversion rate is the share of daily visits in which {event} happened: of the days a visitor arrived this way, the proportion on which they did it.",
    directMeans:
        "<strong>(direct)</strong> means the visit came with nothing pointing elsewhere — typed, bookmarked, or from an app that hides where its links lead.",
    notSetTag:
        "<strong>(not set)</strong> means the link had no utm_{tag} tag, the visit came before tags were recorded, or automatic capture was turned off.",
    notSetSource:
        "<strong>(not set)</strong> means the source is unknown: the visit came before sources were recorded, or with automatic capture turned off.",
    visitDefinition:
        "A visit is one visitor's activity until 30 minutes pass with nothing. Bounce rate is the share of visits that saw one page, did nothing else and, where the page reported it, stayed under 10 seconds.",
    sourcesFootnote:
        "Visitors are live. Event totals and conversion rates are counted every hour, so the newest events can take up to an hour to show here.",

    // Referrals
    referringSites: "Referring sites",
    site: "Site",
    wordSite: "site",
    noReferrerNote:
        "Visits with no referring site — typed in, bookmarked, or from a tagged link alone — are in <sources>Sources</sources>.",
    landingPages: "Landing pages",

    // Events
    everyEvent: "Every event",
    noEventsSetup: "No events yet. <setup>Finish setup</setup> to start sending them.",
    noneCounted:
        "Under a filter, events are kept for 90 days, so none can be counted for this range.",
    busiestEvents: "Busiest events",
    wordEvents: "events",
    nothingYetHourly:
        "Nothing in this range yet. Totals are counted every hour, so events received in the last hour appear in the latest events below first.",
    moreNames: {
        one: "And {count} more name, with {events} events between them.",
        other: "And {count} more names, with {events} events between them.",
    },
    eventsCountedFrom: "Counted from {day}: under a filter, events are kept for 90 days.",
    latestEvents: "Latest events",
    nothingReceived: "Nothing received yet.",
    latestCaptionCount: "The latest {count} events received, newest first",

    // Locations
    locationReports: "Location reports",
    countries: "Countries",
    languages: "Languages",
    language: "Language",
    wordLanguage: "language",
    whyLocation: "they came before it was, declined to share it, or were sent from a server",
    whyLanguage: "they came before languages were recorded, or their browser sent none",
    languagesFrom: "Languages are recorded from {day}.",
    mapByCountry: "Map of {people} by country",
    mapByRegion: "Map of {people} by region",
    world: "← World",
    regionsOf: "Regions of {country}",
    region: "Region",
    wordRegion: "region",
    regionsListed:
        "Regions are recorded for 21 countries, where the location database names states, provinces and territories reliably. <link>Which countries</link>",

    // Devices
    browsers: "Browsers",
    operatingSystems: "Operating systems",
    deviceType: "Device type",
    deviceTypes: "Device types",
    deviceReports: "Device reports",

    // Versions
    shareByVersion: "Share of {people} by version",
    lastDay: "{title}, the last day: {values}",
    lastWeek: "{title}, the last week: {values}",
    lastMonth: "{title}, the last month: {values}",
    versionShare: "{version} {value}",
    versionNoData: "{version} no data",
    otherVersions: "Other versions",
    newest: "Newest",
    newestVersion: "{version} (newest)",
    noVersionsInRange: "No versions in this range.",
    whyVersion: "their app sent none, or they came before versions were kept",
    theGoal: "the goal",
    shareOfPeople: "% of {people}",

    // The live activity table
    when: "When",
    details: "Details",
    visitor: "Visitor",
    unknown: "Unknown",
    pagesOfLatest: "Pages of the latest events",
    // The Locations map. {unit} is the visitors or users word.
    mapLoading: "Loading the map",
    mapFailed: "The map could not be loaded.",
    mapNone: "None",
    mapLegend: "{title} legend",
    mapNothing: "No {unit} in this range to map.",
    mapCredit: "Shapes: Natural Earth",
    mapSummary: "{title}: {places}; {top} most, with {count}",
    mapEmpty: "{title}: no {unit} in this range",
    mapCountries: { one: "{count} country", other: "{count} countries" },
    mapRegions: { one: "{count} region", other: "{count} regions" },
    mapCountriesMissing: {
        one: "{count} country with {unit} is too small to draw at this scale; it is in the table.",
        other: "{count} countries with {unit} are too small to draw at this scale; they are in the table.",
    },
    mapRegionsMissing: {
        one: "{count} region with {unit} has no shape on this map; it is in the table.",
        other: "{count} regions with {unit} have no shape on this map; they are in the table.",
    },
} as const;
