// Projects: the list, a new project, Setup with its install
// guide, and Settings with its allowed origins.

export default {
    projectIsOne: "A project is one website or one browser extension.",
    projectsCount: {
        one: "{count} project · last 7 days",
        other: "{count} projects · last 7 days",
    },
    noProjectsYet: "No projects yet",
    createFirst: "Create your first project",
    createFirstLead:
        "Name it, say whether it is a website or a browser extension, and you get a write key and an install snippet with the key already in it. Events show up here within seconds of your first page load.",
    createAProject: "Create a project",
    noProjectsShared:
        "No projects have been shared with you in this account yet. An Admin can add some.",
    backToProjects: "Back to your projects",
    onePerProduct: "One project per website, extension or app. You can create as many as you need.",
    roleAskAdmin:
        "Your role in {account} is {role}. Ask an admin for the Write role to create projects.",
    projectName: "Project name",
    projectNameHint: "The name your team knows it by. You can change it later.",
    whatMeasuring: "What are you measuring?",
    aWebsite: "A website",
    websiteHint:
        "Page views, sources and goals, from one script tag, npm, WordPress or Google Tag Manager.",
    anExtension: "A browser extension",
    extensionHint:
        "Chrome and Firefox, safe for Manifest V3, with installs and uninstalls counted.",
    anApp: "An app",
    appHint: "Mobile, desktop, server or game, sending its events over HTTP.",
    createProject: "Create project",
    nextStep: "Next: the project's write key and how to install it.",
    couldNotCreate: "That project could not be created.",
    writeKey: "Write key",
    public: "Public",
    copyKey: "Copy key",
    publicByDesign:
        "Public by design: it can only send events to this project, never read them. It is safe in client-side code. To replace it, go to <settings>Settings</settings>.",
    install: "Install",
    name: "Name",
    rename: "Rename",
    kind: "Kind",
    created: "Created",
    projectId: "Project ID",
    rotateConfirm: "I understand that events sent with the old key will stop being accepted",
    rotateKey: "Rotate write key",
    rotateNeedsWrite: "Rotating the key needs the Write role.",
    dataRetention: "Data retention",
    retentionText:
        "Individual events are kept for {days} days and then deleted. Daily totals and active-user counts are kept indefinitely, so your history survives after the detail ages out.",
    exportRaw: "Export raw events",
    exportLead:
        "Every event of the last 7, 30 or 90 days, as a CSV. Each export replaces visitor ids with tokens that match within the file only.",
    days: "Days",
    downloadRaw: "Download raw events",
    deleteProject: "Delete project",
    deleteLead:
        "Deleting {name} removes its events, its totals and its write key. This cannot be undone.",
    typeToConfirm: "Type <name>{name}</name> to confirm",
    deleteThis: "Delete this project",
    nameNotSaved: "That name could not be saved.",
    renamedTo: "Renamed to {name}.",
    confirmBeforeRotating: "Confirm the change before rotating.",
    keyNotRotated: "That key could not be rotated.",
    keyRotated: "Write key rotated. Update your install snippet to keep sending events.",
    originsNotSaved: "The allowed domains could not be saved.",
    originsSaved: "Allowed domains saved.",
    uninstallPageHeading: "After an uninstall",
    uninstallPageLabel: "Open this page",
    uninstallPageHelp:
        "When someone removes your extension, their browser opens this page, if they allow usage data: when they have turned it off, the SDK clears the uninstall link. AnalyticsTrend counts the uninstall first, then sends them here with no identifier. Leave it empty for a blank page.",
    uninstallPageSaved: "Uninstall page saved.",
    uninstallPageNotSaved: "The uninstall page could not be saved.",
    uninstallPageNeedsWrite: "Only members who can change the project can set this page.",
    storageHeading: "Storage",
    storageIsOff:
        "Storage is off: nothing is stored on visitors' devices. A visitor is recognised for one day only, so retention, new vs returning visitors, and journeys and funnels that cross midnight don't include them.",
    storageIsOn:
        "Storage is on: the script keeps a random ID in each visitor's browser, so retention and every other report work across days.",
    storageTurnOnEffect:
        "Storage on keeps a random ID in each visitor's browser. In the EU and the UK, that usually needs the visitor's consent first: give data-storage=\"on\" only to visitors who agreed. Every visitor starts as new, since nothing was stored to recognise them by.",
    storageTurnOffEffect:
        "Visitors from before can't be linked to anyone after, so retention cohorts stop growing from today. Take data-storage=\"on\" out of the snippet too: the script then removes the old ID from each visitor's browser on their next visit.",
    storageWhenLink: "When to turn Storage on",
    storageConfirm: "I understand what changes",
    storageTurnOn: "Turn Storage on",
    storageTurnOff: "Turn Storage off",
    confirmBeforeStorage: "Confirm the change before changing Storage.",
    storageSaved: "Storage saved.",
    storageNotSaved: "Storage could not be saved.",
    storageNeedsWrite: "Only members who can change the project can change Storage.",
    storageSnippetStoresId:
        "This site's snippet still stores an ID. Update the script, or turn Storage on in the project's settings.",
    storageSnippetStoresNothing:
        'Storage is on, but this site\'s snippet stores nothing. Add data-storage="on" to keep retention.',
    originNotAllowed: "That origin could not be allowed.",
    originAllowed: "{origin} is allowed.",
    typeExactly: "Type {name} exactly to delete it.",
    notDeleted: "That project could not be deleted.",
    warningUnlisted:
        "Events arrived from {count} domains: {origins}. If some of these are not yours, list the ones that are.",
    warningRefused:
        "{count} events from {origins} were turned away. If one of these is yours, allow it.",
    originNone: "No origin (not a browser)",
    originOther: "Other origins (past the 50 counted)",
    originFirefox: "Firefox extensions",
    originSafari: "Safari extensions",
    allowed: "Allowed",
    allowNamed: "Allow {origin}",
    allow: "Allow",
    turnedAway: "Turned away",
    allowedExtensions: "Allowed extensions",
    allowedDomains: "Allowed domains",
    onlyThese: "Only these can send events to this project:",
    anySite: "Any site can send events to this project.",
    limitText:
        "This stops your snippet being reused on someone else's site, and stray traffic from copies of your extension. It cannot stop someone who sends events from a script, because a script can claim to come from any domain.",
    extensionIdsLabel: "Allowed extension IDs, one per line",
    domainsLabel: "Allowed domains, one per line",
    extensionIdsHint:
        "The 32-letter ID from the Chrome Web Store or Edge Add-ons address. One extension has a different ID in each store, so list both.",
    domainsHint:
        "example.com allows that host. *.example.com allows its subdomains, but not example.com itself. Leave empty to accept any site.",
    acceptFirefoxSafari: "Accept events from Firefox and Safari",
    firefoxSafariHint:
        "This lets in any Firefox or Safari extension, not only yours, because their addresses change on every install.",
    save: "Save",
    seenCaption: "Where events came from in the last 30 days",
    origin: "Origin",
    events: "Events",
    lastSeen: "Last seen",
    status: "Status",
    installWith: "Install with",
    npmPackage: "npm package",
    scriptTag: "Script tag",
    webGuide: "Website install guide",
    chromeGuide: "Chrome install guide",
    firefoxGuide: "Firefox install guide",
    installPackage: "Install the package",
    copyCommand: "Copy command",
    addToSite: "Add it to your site",
    addToBackground: "Add it to your background script",
    copyCode: "Copy code",
    singlePageApp:
        'A single-page app? Add <code>pageViews: "history"</code> to <code>init</code> and route changes count as page views.',
    callInitBackground:
        "Call initBackground at the top level of the background script, before any await.",
    checkItWorks: "Check that it works",
    loadAPage: "Load a page of your site.",
    runYourApp: "Run your app.",
    openExtension: "Open your extension.",
    firstEventAppears: "Its first event appears under Recent activity within seconds.",
    sendFromApp: "Send events from your app",
    anyApp: 'Any app that can send an HTTP request: mobile, desktop, server or game. Keep one random id per user, and set <code>"location": false</code> when a server sends on a user\'s behalf.',
    appGuide: "App install guide",
    addTag: "Add the tag to every page",
    copyTag: "Copy tag",
    inTheHead:
        "In the <code>{head}</code>. It counts a page view on load and on every route change by itself. Keep the version pinned: the integrity hash matches only this file.",
    declareManifest: "Declare it in your manifest",
    copyManifest: "Copy manifest",
    mergeManifest:
        "Merge these into your <code>manifest.json</code>. Replace the id with your own, such as <code>name@yourdomain.com</code>: Firefox needs one that no other add-on uses. <code>storage</code> is the only permission the SDK needs. Firefox asks people at install whether to share analytics, and the SDK sends nothing unless they agree.",
    preferScript: "Prefer a script tag?",
    useScript: "Use the script tag",
    // Installing from a platform.
    platformGuide: "{platform} install guide",
    installPlugin: "Install the plugin",
    wordpressUpload:
        "Download the plugin’s zip from the <link>latest release</link>. In WordPress, go to Plugins → Add New Plugin → Upload Plugin, choose the file, then Install Now and Activate.",
    wordpressFromStore:
        "In WordPress, go to Plugins → Add New Plugin, search for AnalyticsTrend, then choose Install Now and Activate.",
    wordpressUploadInstead: "Or upload the zip from the <link>latest release</link>.",
    pasteKey: "Paste your write key",
    wordpressPasteKey:
        "Go to Settings → AnalyticsTrend, paste this key and save. Logged-in administrators and editors aren’t counted, so check from a private window.",
    addTemplate: "Add the template",
    gtmImport:
        "Download <link>template.tpl</link>. In Tag Manager, go to Templates → Tag Templates → New, open the ⋮ menu, choose Import, pick the file and save.",
    gtmFromGallery:
        "In Tag Manager, go to Templates → Tag Templates → Search Gallery, search for AnalyticsTrend and add it to your workspace.",
    gtmImportInstead: "Or import <link>template.tpl</link> by hand.",
    addGtmTag: "Add the tag",
    gtmTag: "Go to Tags → New and choose AnalyticsTrend. Paste this key, set the trigger to Initialization - All Pages, then submit the container.",
    addWebflowApp: "Add the AnalyticsTrend app",
    webflowFromApp:
        "In Webflow, open the Apps panel, find AnalyticsTrend in the Marketplace and install it on your site. It asks for this key, adds the script to every page and takes it off again if you uninstall the app.",
    webflowPaidPlan: "Custom code needs a paid site plan or a paid workspace plan on Webflow.",
    publishSite: "Publish your site",
    webflowPublish: "Custom code runs only on the published site, so publish it before you check.",
    ghostHead:
        "In Ghost Admin, go to Settings → Code injection, paste this in Site header and save.",
    usingFramework: "Using a framework?",
    codeLanguage: "Language",
    codeOf: "{language} code",
    fullExample:
        "<link>See the full {language} example</link>, with the queue and the retry, on GitHub.",
    trend14: "14-day trend",
    trendOf: "{name} trend",
    finishSetup: "Finish setup",
    // Importing history.
    importHistory: "Import history",
    importPanelLead:
        "Bring your history from Google Analytics, Plausible or Fathom, so your charts carry on from where it left off.",
    importNone: "Nothing imported yet.",
    importSourceGa4: "Google Analytics",
    importSourcePlausible: "Plausible",
    importSourceFathom: "Fathom",
    importDays: "{from} to {to}",
    importQueued: "Waiting to start",
    importRunning: "Importing, {percent} done",
    importDone: "Imported",
    importFailed: "Stopped",
    importWithheld: "Google left out some small numbers to protect privacy.",
    importDelete: "Delete",
    importDeleted: "The import was deleted, and its days with it.",
    importNotDeleted: "The import could not be deleted.",
    importWhatTitle: "What comes in",
    importCarries:
        "Visitors, page views, visits, bounce rate and visit duration; pages and entry pages; channels, sources and campaigns; countries, regions, devices and languages; and each event's daily total.",
    importNotCarried:
        "Funnels, journeys, retention, versions and revenue cannot be imported, nor anything about one person: the other tools' totals do not carry them.",
    importNumbers:
        "Imported days are daily totals added up. A visitor who came on several imported days counts once a day, so a range of imported days shows more visitors than the other tool does. Days are taken in the other tool's time zone.",
    importStops:
        "History stops the day before this project's first own event, so no day is counted twice.",
    importFree: "Imports are free and never count toward your monthly events.",
    importGoogleLead:
        "Sign in with Google and pick a GA4 property. AnalyticsTrend reads it once, then forgets the access.",
    importGoogleButton: "Sign in with Google",
    importGoogleOff: "Not available on this server yet.",
    importProperty: "GA4 property",
    importHostname: "Site to import",
    importHostnameLead: "This property saw more than one site. Pick the one this project measures.",
    importFirstDay: "First day to import",
    importFirstDayHint: "Leave it empty to import everything there is.",
    importStart: "Start the import",
    importPlausibleLead:
        "In Plausible, open Site settings, then Imports & Exports, and choose Export to CSV. Upload the zip file it sends you, up to 50 MB.",
    importFile: "Export file (.zip)",
    importUpload: "Upload and import",
    importHostnames:
        "This export holds more than one site ({hostnames}), and they were imported together.",
    importFathomLead:
        "Paste an API token from Fathom (Settings, then API), with read access. It is kept only while the import runs, and each request the import makes counts toward your Fathom pageviews.",
    importToken: "API token",
    importConnect: "Connect",
    importSite: "Fathom site",
    importOverlap: "These days overlap your {source} import. Replace it?",
    importReplace: "Replace it",
    importReplaceUpload: "Replace an import these days overlap",
    importStarted:
        "The import has started. It runs in the background, and every Admin gets an email when it ends.",
    importBack: "Back to settings",
    importChoose: "Choose a property",
    importGoogleRefused: "Google did not give access, so nothing was imported. Try again.",
    importDeleteNamed: "Delete the {source} import",
    importTooLarge:
        "This file is larger than 50 MB. Export a shorter range from Plausible and upload each part.",
    importTruncated:
        "Fathom answers at most {rows} rows a day, so on the busiest days the smallest pages or sources are missing.",
    // The Webflow app's page; each refusal as the API words it.
    webflowPageTitle: "Add AnalyticsTrend to Webflow",
    webflowAddTitle: "Add AnalyticsTrend to {site}",
    webflowPasteLead:
        "Paste the write key of your website project. It’s on the project’s setup page in AnalyticsTrend, and starts with wk_.",
    webflowKeyLabel: "Write key",
    webflowAdd: "Add to every page",
    webflowLinkEvents: "Count clicks on links to other sites, and file downloads",
    webflowInstalledTitle: "AnalyticsTrend is on {site}",
    webflowInstalledWith: "Added with <code>{key}</code>.",
    webflowInstalledLinks: "It also counts clicks on links to other sites, and file downloads.",
    webflowChange: "Change",
    webflowRemove: "Remove",
    webflowDoneTitle: "Added to every page",
    webflowDoneLead:
        "Publish your site in Webflow to start counting: custom code runs only on the published site. To change or remove it later, open the app again from your site’s Apps panel.",
    webflowRemovedTitle: "Removed from every page",
    webflowRemovedLead:
        "Publish your site in Webflow to take the script off the live site. AnalyticsTrend no longer has access to your site.",
    webflowExpiredTitle: "Open the app again from Webflow",
    webflowExpiredLead:
        "This page can change your site for an hour after Webflow sends you here. Open the app from your site’s Apps panel to come back.",
    webflowOffTitle: "Adding from Webflow isn’t available",
    webflowRefusedTitle: "Couldn’t connect to Webflow",
    webflowOffRefusal:
        "Adding AnalyticsTrend from Webflow isn’t available right now. Try again later, or write to info@analyticstrend.com.",
    webflowRefusedRefusal:
        "Webflow didn’t give access to your site. Open the AnalyticsTrend app from Webflow again and allow access.",
    webflowOneSiteRefusal:
        "Webflow gave access to more than one site. Open the app again and allow access to one site only.",
    webflowExpiredRefusal:
        "This connection to Webflow has ended. Open the AnalyticsTrend app from Webflow again.",
    webflowBadKeyRefusal:
        "That isn’t a write key. Copy it from your project’s setup page in AnalyticsTrend: it starts with wk_ followed by 32 letters and numbers.",
    webflowNotWebsiteRefusal:
        "That write key belongs to an extension or app project. Paste the key of a website project.",
    webflowNoProjectRefusal: "No project has that write key. Check that you copied all of it.",
    webflowFailedRefusal: "Webflow didn’t take the change. Try again in a moment.",
    webflowRateRefusal: "Too many tries from this network this hour. Try again later.",
} as const;
