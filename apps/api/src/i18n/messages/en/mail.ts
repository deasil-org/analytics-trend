// The emails' words, in English, the source. Each email
// has its group of keys; the shared frame (footer, button) has its own. An
// email's plain text is made of the same sentences as its designed version.

export default {
    "frame.buttonNotWorking": "Button not working? Paste this link into your browser:",
    "frame.sentBy": "Sent by AnalyticsTrend",
    "frame.because": "You get this because {because}.",
    "frame.turnOff": "Turn it off",
    "frame.chooseEmails": "Choose your emails",
    // Said first by an email sent days late, when its first one never arrived.
    "late.preview": "Sorry, this email never reached you.",

    "confirmation.subject": "Confirm your email for AnalyticsTrend",
    "confirmation.title": "Confirm your email",
    "confirmation.preview": "Confirm it within 7 days to invite people.",
    "confirmation.created": "Someone created an AnalyticsTrend login with this address.",
    "confirmation.createdLate":
        "An AnalyticsTrend login was created with this address on {day}, but the email never reached you. Sorry about that.",
    "confirmation.ifYou": "If it was you, confirm it within 7 days.",
    "confirmation.button": "Confirm my email",
    "confirmation.until": "Until you do, you can use the dashboard, but you cannot invite anyone.",
    "confirmation.notYou": "If it was not you, ignore this email.",

    "reset.subject": "Reset your AnalyticsTrend password",
    "reset.title": "Reset your password",
    "reset.previewHour": "The link works for the next hour.",
    "reset.previewDay": "The link works for the next 24 hours.",
    "reset.asked": "Someone asked to reset the password for this AnalyticsTrend account.",
    "reset.withinHour": "To choose a new password, open this link within the next hour.",
    "reset.withinDay": "To choose a new password, open this link within the next 24 hours.",
    "reset.askedLate":
        "Someone asked to reset the password for this AnalyticsTrend account on {day}, but the email never reached you. Sorry about that.",
    "reset.stillNeed":
        "If you still need it, open this link within the next 24 hours to choose a new password.",
    "reset.button": "Choose a new password",
    "reset.notYou":
        "If that was not you, ignore this email. Your password has not changed, and the link stops working on its own.",
    "reset.notYouLate":
        "If you have sorted it out since, or that was not you, ignore this email. Your password has not changed, and the link stops working on its own.",

    "twoFactor.wasReset": "Your two-factor sign-in was reset",
    "twoFactor.setUpAgain":
        "At your next sign-in, after your password, you will set up an authenticator app again.",
    "twoFactor.adminReset.lead":
        "An Admin of {account} reset two-factor sign-in for this AnalyticsTrend login, and you were signed out everywhere.",
    "twoFactor.adminReset.note": "If you did not expect this, ask the Admins of that account why.",
    "twoFactor.link.subject": "Reset two-factor sign-in for AnalyticsTrend",
    "twoFactor.link.heading": "Lost your authenticator?",
    "twoFactor.link.lead":
        "Someone signed in to this AnalyticsTrend login with its password and said the authenticator was lost.",
    "twoFactor.link.how":
        "To reset two-factor sign-in, open this link within the next hour. The reset then waits 7 days before it takes effect, and the Admins of your accounts are told, so any of them can stop it.",
    "twoFactor.link.button": "Reset two-factor sign-in",
    "twoFactor.link.note":
        "If that was not you, ignore this email and change your password: someone else knows it.",
    "twoFactor.scheduled.subject": "Two-factor sign-in for {login} will be reset on {day}",
    "twoFactor.scheduled.heading": "A two-factor reset is waiting",
    "twoFactor.scheduled.lead":
        "{login} said they lost their authenticator and asked to reset two-factor sign-in. It will be removed on {day}, and they will set it up again at their next sign-in.",
    "twoFactor.scheduled.cancel": "If that does not sound right, cancel it on Members before then.",
    "twoFactor.scheduled.button": "Open Members",
    "twoFactor.cancelled.subject": "Your two-factor reset was cancelled",
    "twoFactor.cancelled.lead":
        "The reset of two-factor sign-in that was waiting for this AnalyticsTrend login was cancelled, by a sign-in with a working code or by an Admin of your account.",
    "twoFactor.cancelled.nothing":
        "Nothing has changed: sign in with your authenticator as before.",
    "twoFactor.done.subjectFor": "Two-factor sign-in for {login} was reset",
    "twoFactor.done.heading": "Two-factor sign-in was reset",
    "twoFactor.done.leadFor":
        "Two-factor sign-in for {login} was reset. They will set it up again at their next sign-in.",
    "twoFactor.done.lead":
        "Two-factor sign-in for this AnalyticsTrend login was reset, and you were signed out everywhere.",

    "domainDecision.approved.subject": "{domain} is verified for {account}",
    "domainDecision.approved.title": "{domain} is verified",
    "domainDecision.approved.preview": "{account} is now an organization.",
    "domainDecision.approved.lead":
        "An AnalyticsTrend operator approved {domain}, so {account} is now an organization.",
    "domainDecision.approved.external":
        "Members and invitations at any other address are labelled External.",
    "domainDecision.declined.subject": "{domain} was not approved for {account}",
    "domainDecision.declined.title": "{domain} was not approved",
    "domainDecision.declined.preview": "{domain} for {account}",
    "domainDecision.declined.lead":
        "An AnalyticsTrend operator declined {domain} for {account}, with this reason:",
    "domainDecision.declined.dns":
        "You can still verify it without approval by publishing its DNS record.",
    "domainDecision.button": "Open Domains",

    "invitation.subject": "Join {account} on AnalyticsTrend",
    "invitation.title": "Join {account}",
    "invitation.previewRead": "{inviter} invited you, with Read access.",
    "invitation.previewWrite": "{inviter} invited you, with Write access.",
    "invitation.previewAdmin": "{inviter} invited you, with Admin access.",
    "invitation.leadRead":
        "{inviter} invited you to {account} on AnalyticsTrend, with Read access, so you can view every report.",
    "invitation.leadWrite":
        "{inviter} invited you to {account} on AnalyticsTrend, with Write access, so you can view every report and create projects.",
    "invitation.leadAdmin":
        "{inviter} invited you to {account} on AnalyticsTrend, with Admin access, so you can view every report, create projects, and manage the account and its members.",
    "invitation.within": "To accept, open this link within 7 days.",
    "invitation.button": "Accept the invitation",
    "invitation.once":
        "It works once, and only for {email}. If you have no AnalyticsTrend login yet, you will choose a password when you open it.",
    "invitation.notExpecting":
        "If you were not expecting this, ignore this email. Nothing happens unless you open the link.",

    // Billing. {day} is the day the email is about.
    "billing.page": "Billing",
    "billing.button": "Open Billing",
    "billing.keep":
        "Your projects and write keys stay, so the same installs keep pointing at them.",
    "billing.again": "Choose a plan and collection starts again in the same projects.",
    "billing.trialEnding.title": "{account}'s free trial ends on {day}",
    "billing.trialEnding.lead":
        "{account}'s free trial ends on {day}. Choose a plan in Billing to keep collecting events.",
    "billing.trialEnding.time":
        "After the trial everything keeps working for 30 days, so there is time to decide.",
    "billing.trialEnded.title": "{account}'s free trial has ended",
    "billing.trialEnded.lead":
        "{account}'s free trial has ended without a plan. Everything keeps working until {day}.",
    "billing.trialEnded.after":
        "After that, new events are no longer stored. Choose a plan in Billing to keep collecting.",
    "billing.stopped.title": "{account} has stopped collecting events",
    "billing.stopped.lead": "{account} has no plan, so new events are no longer stored.",
    "billing.stopped.kept":
        "Your reports keep everything collected so far. Choose a plan and collection starts again in the same projects.",
    "billing.stopped.removal": "If no plan is chosen, the data is removed on {day}.",
    "billing.finalWarning.title": "{account}'s data will be removed on {day}",
    "billing.finalWarning.lead":
        "{account} still has no plan, so its events and reports will be removed on {day}.",
    "billing.finalWarning.before": "Choose a plan before then to keep everything.",
    "billing.removed.title": "{account}'s data has been removed",
    "billing.removed.lead":
        "{account} had no plan for 60 days, so its events and reports have been removed.",
    "billing.welcomeBack.title": "{account} is still sending events",
    "billing.welcomeBack.lead":
        "Events are still arriving for {account}, but it has no plan, so they are not stored.",
    "billing.welcomeBack.again":
        "Choose a plan and collection starts again in the same projects, with nothing to reinstall.",
    "billing.paymentFailed.title": "A payment for {account} did not go through",
    "billing.paymentFailed.lead":
        "The latest payment for {account}'s plan did not go through. Nothing has changed yet.",
    "billing.paymentFailed.card":
        "Update the card in Billing. The payment provider will try again.",

    // Usage. {plan} is a plan's own name (Starter,
    // Growth…); {day} is when a paused account collects again.
    "usage.page": "Plan and usage",
    "usage.button": "Open Plan and usage",
    "usage.paused.title": "{account} has paused collecting events",
    "usage.paused.trialLead":
        "{account} has sent {events} events this month, past the {pause} where the free trial pauses collection.",
    "usage.paused.planLead":
        "{account} has sent {events} events this month, past the {pause} where its {plan} plan pauses collection.",
    "usage.paused.trialUntil":
        "New events are not stored until {day}. Everything already collected is kept.",
    "usage.paused.planUntil":
        "New events are not stored until {day}, or until the account moves to a larger plan. Everything already collected is kept.",
    "usage.over.title": "{account} is over its {plan} plan's events",
    "usage.over.lead":
        "{account} has sent {events} events this month, more than the {limit} its {plan} plan includes.",
    "usage.over.still":
        "Events are still collected until {pause}. Past that, collection pauses until {day}, or until the account moves to a larger plan.",
    "usage.over.fits":
        "It went over last month too. At this rate the {fits} plan fits, with {fitsEvents} events a month.",
    "usage.over.largest":
        "It went over last month too, and uses more than the {largest} events a month the largest plan includes.",
    "usage.near.title": "{account} has used 80% of its events this month",
    "usage.near.lead":
        "{account} has sent {events} events this month, 80% of the {limit} its {plan} plan includes.",
    "usage.near.nothing":
        "Nothing changes yet. Past {limit}, events are still collected until {pause}, and then collection pauses until {day}.",

    // A project's kind, as the dashboard names it, and as a sentence says it.
    "kind.web": "Website",
    "kind.extension": "Browser extension",
    "kind.app": "App",
    "kindText.web": "website",
    "kindText.extension": "browser extension",
    "kindText.app": "app",
    "duration.hours": { one: "{count} hour", other: "{count} hours" },
    "duration.days": { one: "{count} day", other: "{count} days" },
    "duration.both": "{days} and {hours}",

    // The no-events alert and its follow-up.
    "noEvents.because": "the no-events alert is on for you in {account}",
    "noEvents.subject": "No events from {project} for 24 hours",
    "noEvents.title": "No events from {project}",
    "noEvents.preview": "No events since {when}.",
    "noEvents.lead": "{project}, in {account}, has received no events since {when}.",
    "noEvents.causes":
        "It was receiving them every few days before that. The usual causes are a release that stopped sending, a write key that was rotated without updating the install, or a store listing that was taken down.",
    "noEvents.button": "See the latest events",
    "noEvents.eventsPage": "The latest events",
    "noEvents.setup": "Setup and the write key",
    "noEvents.onceMore": "You will hear once more, when events arrive again.",
    "resumed.subject": "Events are arriving again for {project}",
    "resumed.title": "Events are arriving again",
    "resumed.preview": "After {duration} without any.",
    "resumed.lead":
        "{project}, in {account}, is receiving events again, after {duration} without any.",
    "resumed.button": "Open {project}'s overview",
    "resumed.overviewPage": "Its overview",

    // The traffic-spike alert. {times} is how many
    // times the usual day, such as 2.5.
    "spike.because": "the traffic-spike alert is on for you in {account}",
    "spike.subjectVisitors": {
        one: "{project} has {count} visitor today, {times} times its usual day",
        other: "{project} has {count} visitors today, {times} times its usual day",
    },
    "spike.subjectUsers": {
        one: "{project} has {count} user today, {times} times its usual day",
        other: "{project} has {count} users today, {times} times its usual day",
    },
    "spike.titleVisitors": {
        one: "{project} has {count} visitor today",
        other: "{project} has {count} visitors today",
    },
    "spike.titleUsers": {
        one: "{project} has {count} user today",
        other: "{project} has {count} users today",
    },
    "spike.leadVisitors": {
        one: "{project}, in {account}, has had {count} visitor so far today, UTC: {times} times its usual day of {usual} over the last four weeks.",
        other: "{project}, in {account}, has had {count} visitors so far today, UTC: {times} times its usual day of {usual} over the last four weeks.",
    },
    "spike.leadUsers": {
        one: "{project}, in {account}, has had {count} user so far today, UTC: {times} times its usual day of {usual} over the last four weeks.",
        other: "{project}, in {account}, has had {count} users so far today, UTC: {times} times its usual day of {usual} over the last four weeks.",
    },
    "spike.preview": "{times} times its usual day.",
    "spike.cameFrom": "Where they came from: {list}.",
    "spike.landed": "Where they landed: {list}.",
    "spike.button": "See today in the dashboard",
    "spike.dashboardPage": "Today in the dashboard",
    "spike.bots":
        "A spike from nowhere can also be automated traffic. You will hear at most once a day.",

    // The weekly report. {range} is "{from} to {to}".
    "weekly.because": "you turned on the weekly report for {account}",
    "weekly.subject": "{account}: your week on AnalyticsTrend",
    "weekly.title": "Your week at {account}",
    "weekly.preview": { one: "{count} project, {range}", other: "{count} projects, {range}" },
    "weekly.range": "{from} to {to}",
    "weekly.textHeading": "{account}, the week of {range}",
    "weekly.days": "days in UTC, as on your dashboard",
    "weekly.quiet": "No events this week.",
    "weekly.visitors": "Visitors",
    "weekly.users": "Users",
    "weekly.events": "Events",
    "weekly.topEvents": "Top events",
    "weekly.topSources": "Top sources",
    "weekly.installs": "Installs",
    "weekly.installsApp": "Installs (first opens)",
    "weekly.uninstalls": "Uninstalls",
    "weekly.same": "the same as the week before",
    "weekly.up": "up {percent} on the week before",
    "weekly.down": "down {percent} on the week before",
    "weekly.open": "Open {project}'s week →",
    "weekly.direct": "Direct",
    // An import's end, to every Admin of the account.
    "import.source.ga4": "Google Analytics",
    "import.source.plausible": "Plausible",
    "import.source.fathom": "Fathom",
    "import.done.subject": "Your {source} history is in {project}",
    "import.done.heading": "History imported",
    "import.done.lead":
        "AnalyticsTrend imported {project}'s history from {source}, from {from} to {until}. It shows in every report, shaded and labelled with where it came from.",
    "import.done.numbers":
        "Imported days are daily totals added up, so visitors over several imported days read higher than {source} shows for the same days.",
    "import.done.withheld":
        "Google left out some small numbers to protect privacy, so a few rows of the imported history are missing.",
    "import.button": "Open the import",
    "import.failed.subject": "The import from {source} into {project} did not finish",
    "import.failed.heading": "The import stopped",
    "import.failed.importSignedOut":
        "{source} stopped letting AnalyticsTrend read the data, so nothing was kept. Sign in again and start the import once more.",
    "import.failed.importQuota":
        "{source} kept asking us to slow down and the import could not finish, so nothing was kept. Try again later.",
    "import.failed.importInterrupted":
        "An update to AnalyticsTrend interrupted the import, so nothing was kept. Upload the file again.",
    "import.failed.importFailed":
        "Something went wrong while reading from {source}, so nothing was kept. Try again later.",
    "import.failed.importNoDays":
        "{source} had nothing for the days asked for, so nothing was imported. Check the property or site, or choose an earlier first day.",
} as const;
