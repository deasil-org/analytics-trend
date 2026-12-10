// The API's errors a person reads on the site, in
// English, the source. Errors only developers see, from the collector and MCP,
// stay English in the code, as people search for them verbatim.

export default {
    notSignedIn: "Not signed in",
    signupFieldsWithCode: "Invite code, email and account name are required",
    signupFields: "Email and account name are required",
    notAnEmail: "That does not look like an email address",
    passwordTooShort: "Password must be at least {min} characters",
    accountExists: "An account already exists for that email",
    inviteInvalid: "That invite code is not valid",
    signupClosed: "Signing up is closed here. Ask an admin of your team for an invitation.",
    setupCodeInvalid:
        "That setup code is not right. The server printed it in its log when it started.",
    wrongEmailOrPassword: "Email or password is incorrect",
    tooManySignIns: "Too many attempts to sign in. Try again in 15 minutes.",
    enterSignupEmail: "Enter the email address you signed up with",
    resetLinkExpired: "This reset link has expired or has already been used. Request a new one.",
    sendOnBoolean: "Send on: true or false",
    wrongCode: "That code is not right. Codes change every 30 seconds.",
    signInAgain: "Sign in again",
    tooManyCodes: "Too many codes. Try again later.",
    setUpFirst: "Set up two-factor sign-in first",
    alreadySetUp: "Two-factor sign-in is already set up",
    scanFirst: "Scan the code first",
    tooManyEmails: "Too many emails. Try again in an hour.",
    linkExpired: "This link has expired or was already used.",
    startAgain: "Start again from Account → General",
    notALanguage: "Choose English, French, Spanish, Portuguese or German",
    notFound: "Not found",

    // Who may do what (accounts/access.ts). A role names itself as the
    // dashboard's role labels do.
    noSuchProject: "No such project",
    noSuchAccount: "No such account",
    notInAnyAccount: "You're not in any account",
    roleIsRead: "Your role in {account} is Read",
    roleIsWrite: "Your role in {account} is Write",
    roleIsAdmin: "Your role in {account} is Admin",

    // A login and its account.
    confirmLinkDead: "This link has expired or has already been used.",
    threeLinksToday:
        "Three links have been sent today. Check your spam folder, or try again tomorrow.",
    emailNotSent: "The email could not be sent. Try again in a few minutes.",
    noSuchLogin: "No such login",
    typeEmailToDelete: "Type your email exactly to delete your login",
    deleteAccountsFirst: "Delete these accounts first: you are their only admin",
    noSuchMember: "No such member",
    resetOwnOnGeneral: "Reset your own on Account → General",
    memberOfOtherAccounts:
        "This person also belongs to an account you don't administer. They can reset their authenticator themselves from the sign-in page.",
    nameRequired: "Name is required, up to {max} characters",
    inviteCodeRequired: "An invite code is required while AnalyticsTrend is in beta",
    chooseTimeZone: "Choose a time zone from the list",
    typeAccountToDelete: "Type {account} exactly to delete it",
    accountNotDeletedNow:
        "The account could not be deleted just now. Nothing was removed. Try again in a few minutes.",
    sendRoleOrTokens: "Send a role or tokensAllowed.",
    roleChoice: "Role must be read, write or admin",
    mustBeBoolean: "{field} must be true or false",
    lastAdmin: "{account} needs at least one admin. Make someone else an admin first.",
    unsubscribeInvalid: "This unsubscribe link is not valid",

    // Invitations.
    noSuchInvitation: "No such invitation",
    addressHasLogin: "This address already has a login. Sign in to join.",
    invitationClosed: "This invitation has expired or been withdrawn. Ask for a new one.",
    invitationIsFor: "This invitation is for {email}",
    confirmBeforeInviting: "Confirm your email address before inviting anyone.",
    markedExternal: "{email} is outside {domains} and will be marked External.",
    alreadyMember: "{email} is already a member",
    betaFull:
        "On the free trial an account holds {limit} people, counting open invitations. Revoke an invitation or remove a member first.",
    teamFull:
        "This account holds at most {limit} people, counting open invitations. Revoke an invitation or remove a member first.",

    // An organization's domains.
    noSuchDomain: "No such domain",
    checkedMomentsAgo: {
        one: "Checked moments ago. Try again in {count} second.",
        other: "Checked moments ago. Try again in {count} seconds.",
    },
    enterDomain: "Enter a domain, like acme.com",
    justTheDomain: "Enter just the domain, like acme.com",
    ipNotDomain: "An IP address is not a domain",
    domainNeedsDot: "A domain has at least one dot, like acme.com",
    domainOnAccount: "{domain} is already on this account",
    domainVerified: "{domain} is already verified",
    domainPending: "{domain} is already waiting for approval",
    publicProvider: "{domain} is a public email provider and can't belong to an organization.",

    // Billing.
    choosePlan: "Choose starter, growth, pro or scale",
    chooseInterval: "Choose month or year",
    chooseBillingCurrency: "Choose usd, cad or eur",
    billingNotOpen: "Billing is not open yet",
    noSubscription: "This account has no subscription to manage",
    signatureMismatch: "The signature does not match",

    // Projects, their allowed origins and their tokens.
    projectKind: "Kind must be 'web', 'extension' or 'app'",
    originsList: "allowedOrigins must be a list",
    uninstallPageInvalid: "The page must be an https address, such as https://example.com/goodbye",
    uninstallPageKind: "Only an extension project has an uninstall page",
    appAnyOrigin: "An app accepts requests from anywhere: its write key is its credential",
    originExtensionId:
        "{entry}: An extension ID is 32 letters from a to p, as shown in the store's address for it",
    originDomainRule: "{entry}: Enter a domain such as example.com or *.example.com",
    originWildcard: "{entry}: A wildcard needs a domain after it, such as *.example.com",
    originsAtMost: "At most {max} entries",
    originNotListable: "That origin cannot be listed; use the Firefox and Safari setting",
    noSuchToken: "No such token",
    tokensNotAllowed: "An Admin has not allowed you access tokens in this account.",
    tokenKind: "The kind must be read or manage.",
    manageTokenRole:
        "Only Write and Admin members can make a token that creates projects and changes goals and funnels.",
    tokenExpiry: "Expiry must be 1w, 2w, 1m or 6m.",
    maxTokens: "You can have at most {max} tokens in this account. Revoke one first.",
    // Approving an app that asked to connect.
    oauthInvalidClient: "This app could not be identified, so it cannot connect.",
    oauthInvalidRedirect:
        "This app asked to send you back to an address it did not register, so it cannot connect.",
    oauthBadRequest: "This sign-in link is not complete. Start again from your app.",
    oauthTooMany: "Too many requests to connect an app. Try again later.",
    demoBusy: "The demo is busy. Try again in a moment.",
    exportRunning: "An export is already running.",

    // Goals and funnels.
    noSuchGoal: "No such goal",
    noSuchFunnel: "No such funnel",
    nameLength: "The name must be 1 to {max} characters.",
    maxGoals: "A project can have at most {max} goals.",
    goalExists: "A goal named “{name}” already exists.",
    goalInFunnel: "This goal is a step in the funnel “{name}”.",
    revenueBoth: "Revenue needs both a property and a currency.",
    revenueOwnProperty: "Revenue comes from a property of your own, not one starting with $.",
    propertyNameLength: "A property name is at most {max} characters.",
    chooseCurrency: "Choose a currency from the list.",
    goalNeedsNameRule: "A goal needs a name and a rule.",
    revenueEventOnly: "Only an event goal can have revenue.",
    pagesWebsiteOnly: "Only a website has pages to make a goal of.",
    pageStartsSlash: "A page starts with /.",
    pageLength: "A page is at most {max} characters.",
    pageStar: "A * may only end a page, to match everything under it.",
    screensAppOnly: "Only an app has screens to make a goal of.",
    screenNeedsName: "A screen goal needs a screen's name.",
    screenLength: "A screen is at most {max} characters.",
    screenStar: "A * may only end a screen, to match every screen starting with it.",
    goalKinds: "A goal is an event, a page or a screen.",
    eventNameRule: "An event name is 1 to 64 lowercase letters, digits and underscores.",
    engagementNotGoal:
        "page_engagement is the SDK's own signal of visible time, so it cannot be a goal.",
    propertyBoth: "A property needs both a name and a value.",
    reservedProperties:
        "Of the properties AnalyticsTrend adds, only $host, $file and $form can be matched.",
    propertyValueLength: "A property value is at most {max} characters.",
    funnelWindow: "The window must be 1h, 1d or 7d.",
    funnelSteps: "A funnel has {min} to {max} steps.",
    differentGoals: "Each step must be a different goal.",
    projectGoals: "Every step must be one of this project's goals.",
    maxFunnels: "A project can have at most {max} funnels.",
    funnelExists: "A funnel named “{name}” already exists.",

    // A report's query. Its parameters' names (from, to, range, filter…) are
    // the API's own and stay as they are in every language.
    limitRange: "limit must be 1 to {max}",
    dimensionOneOf: "dimension must be one of {dimensions}",
    dimensionRegion: "dimension region needs a filter on country",
    funnelRequired: "funnel is required",
    modeChoice: "mode must be entry, after or before",
    depthRange: "depth must be {min} to {max}",
    rowsRange: "rows must be {min} to {max}",
    hideAtMost: "hide takes at most {max} steps",
    hiddenStepLength: "each hidden step is 1 to {max} characters",
    throughAtMost: "through takes at most {max} steps",
    modeNeedsAnchor: "mode {mode} needs a step or a goal",
    anchorHidden: "the step a journey starts or ends at cannot be hidden",
    weeksPositive: "weeks must be a positive integer",
    filterShape: "filter must be dimension:value, with a dimension of {dimensions}",
    filterValueLength: "filter values must be 1 to {max} characters",
    filterNotSet: "filter value (not set) applies to channel, source and campaign tags only",
    filterOnce: "filter may name each dimension once",
    filterRegion: "filter on region needs a filter on country",
    fromToTogether: "from and to must be given together",
    fromDate: "from must be a date (YYYY-MM-DD)",
    toDate: "to must be a date (YYYY-MM-DD)",
    fromAfterTo: "from must not be after to",
    fromBeforeCreated: "from must not be before the project was created",
    toAfterToday: "to must not be after today",
    rangeChoice: "range must be 7, 30, 90, 365 or all",
    // Importing history.
    importWebOnly: "Only a website project can import history",
    importGoogleOff: "Importing from Google Analytics is not set up on this server",
    importGoogleDenied: "Google did not give access, so nothing was imported. Try again.",
    importNoSuch: "No such import",
    importOverlaps: "These days overlap an import already there",
    importFathomToken: "Fathom refused this API token. Check it and paste it again.",
    importNotPlausible: "This is not a Plausible export: it has no visitors file",
    importTooLarge: "This file is larger than 50 MB, or would unzip to more than 150 MB",
    importUnreadable: "This file could not be read. Download the export from Plausible again.",
    importRate: "Too many imports were started this hour. Try again later.",
    importTooMany: "A project holds at most 5 imports. Delete one first.",
    importBusy: "An import is already running for this project. Wait for it to finish.",
    importProperty: "This sign-in cannot read that property or site",
    importBadDay: "The first day must be a date such as 2023-01-31",
    importNoDays:
        "There is nothing to import from that first day: it is after the last day this project can import",
    // Adding the script from Webflow.
    webflowOff:
        "Adding AnalyticsTrend from Webflow isn’t available right now. Try again later, or write to info@analyticstrend.com.",
    webflowRefused:
        "Webflow didn’t give access to your site. Open the AnalyticsTrend app from Webflow again and allow access.",
    webflowOneSite:
        "Webflow gave access to more than one site. Open the app again and allow access to one site only.",
    webflowExpired:
        "This connection to Webflow has ended. Open the AnalyticsTrend app from Webflow again.",
    webflowBadKey:
        "That isn’t a write key. Copy it from your project’s setup page in AnalyticsTrend: it starts with wk_ followed by 32 letters and numbers.",
    webflowNotWebsite:
        "That write key belongs to an extension or app project. Paste the key of a website project.",
    webflowNoProject: "No project has that write key. Check that you copied all of it.",
    webflowFailed: "Webflow didn’t take the change. Try again in a moment.",
    webflowRate: "Too many tries from this network this hour. Try again later.",
} as const;
