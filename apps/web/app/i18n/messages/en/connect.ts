// The page where a person approves an app's connection.
export default {
    title: "Connect an app to AnalyticsTrend",
    wantsAccess: "<strong>{app}</strong> wants to connect to your AnalyticsTrend account.",
    sendsBackTo: "Whatever you choose, it sends you back to <strong>{host}</strong>.",
    localWarning:
        "This app runs on your own computer, where any program can use any name. Allow it only if you just started it.",
    account: "Account",
    access: "Access",
    accessRead: "Read reports",
    accessManage: "Read reports, create projects, and create and change goals and funnels",
    staysConnected: "Stays connected for",
    allow: "Allow",
    cancel: "Cancel",
    notAllowed: "None of your accounts lets you connect apps yet.",
    invalidTitle: "This connection cannot be made",
    appRequestRefused: "The app's request could not be accepted.",
    backTo: "Back to {host}",
} as const;
