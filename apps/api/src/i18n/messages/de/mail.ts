import type { Catalog } from "../../catalog.ts";
import type en from "../en/mail.ts";

export default {
    "frame.buttonNotWorking":
        "Die Schaltfläche funktioniert nicht? Fügen Sie diesen Link in Ihren Browser ein:",
    "frame.sentBy": "Gesendet von AnalyticsTrend",
    "frame.because": "Sie erhalten diese E-Mail, weil {because}.",
    "frame.turnOff": "Abbestellen",
    "frame.chooseEmails": "E-Mails auswählen",
    "late.preview": "Entschuldigung, diese E-Mail hat Sie nie erreicht.",

    "confirmation.subject": "Bestätigen Sie Ihre E-Mail für AnalyticsTrend",
    "confirmation.title": "Bestätigen Sie Ihre E-Mail",
    "confirmation.preview": "Bestätigen Sie sie innerhalb von 7 Tagen, um andere einzuladen.",
    "confirmation.created": "Jemand hat mit dieser Adresse ein AnalyticsTrend-Login erstellt.",
    "confirmation.createdLate":
        "Mit dieser Adresse wurde am {day} ein AnalyticsTrend-Login erstellt, aber die E-Mail hat Sie nie erreicht. Das tut uns leid.",
    "confirmation.ifYou": "Wenn Sie es waren, bestätigen Sie sie innerhalb von 7 Tagen.",
    "confirmation.button": "Meine E-Mail bestätigen",
    "confirmation.until": "Bis dahin können Sie das Dashboard nutzen, aber niemanden einladen.",
    "confirmation.notYou": "Wenn Sie es nicht waren, ignorieren Sie diese E-Mail.",

    "reset.subject": "Setzen Sie Ihr AnalyticsTrend-Passwort zurück",
    "reset.title": "Setzen Sie Ihr Passwort zurück",
    "reset.previewHour": "Der Link funktioniert in der nächsten Stunde.",
    "reset.previewDay": "Der Link funktioniert in den nächsten 24 Stunden.",
    "reset.asked":
        "Jemand hat darum gebeten, das Passwort dieses AnalyticsTrend-Kontos zurückzusetzen.",
    "reset.withinHour":
        "Um ein neues Passwort zu wählen, öffnen Sie diesen Link innerhalb der nächsten Stunde.",
    "reset.withinDay":
        "Um ein neues Passwort zu wählen, öffnen Sie diesen Link innerhalb der nächsten 24 Stunden.",
    "reset.askedLate":
        "Jemand hat am {day} darum gebeten, das Passwort dieses AnalyticsTrend-Kontos zurückzusetzen, aber die E-Mail hat Sie nie erreicht. Das tut uns leid.",
    "reset.stillNeed":
        "Wenn Sie es noch brauchen, öffnen Sie diesen Link innerhalb der nächsten 24 Stunden, um ein neues Passwort zu wählen.",
    "reset.button": "Neues Passwort wählen",
    "reset.notYou":
        "Wenn Sie es nicht waren, ignorieren Sie diese E-Mail. Ihr Passwort hat sich nicht geändert, und der Link hört von selbst auf zu funktionieren.",
    "reset.notYouLate":
        "Wenn Sie es inzwischen geklärt haben oder es nicht waren, ignorieren Sie diese E-Mail. Ihr Passwort hat sich nicht geändert, und der Link hört von selbst auf zu funktionieren.",

    "twoFactor.wasReset": "Ihre Zwei-Faktor-Anmeldung wurde zurückgesetzt",
    "twoFactor.setUpAgain":
        "Bei Ihrer nächsten Anmeldung richten Sie nach Ihrem Passwort erneut eine Authenticator-App ein.",
    "twoFactor.adminReset.lead":
        "Ein Admin von {account} hat die Zwei-Faktor-Anmeldung für dieses AnalyticsTrend-Login zurückgesetzt, und Sie wurden überall abgemeldet.",
    "twoFactor.adminReset.note":
        "Wenn Sie das nicht erwartet haben, fragen Sie die Admins dieses Kontos nach dem Grund.",
    "twoFactor.link.subject": "Zwei-Faktor-Anmeldung für AnalyticsTrend zurücksetzen",
    "twoFactor.link.heading": "Authenticator verloren?",
    "twoFactor.link.lead":
        "Jemand hat sich mit dem Passwort bei diesem AnalyticsTrend-Login angemeldet und angegeben, dass der Authenticator verloren ist.",
    "twoFactor.link.how":
        "Um die Zwei-Faktor-Anmeldung zurückzusetzen, öffnen Sie diesen Link innerhalb der nächsten Stunde. Das Zurücksetzen wartet dann 7 Tage, bevor es wirksam wird, und die Admins Ihrer Konten werden benachrichtigt, sodass jeder von ihnen es stoppen kann.",
    "twoFactor.link.button": "Zwei-Faktor-Anmeldung zurücksetzen",
    "twoFactor.link.note":
        "Wenn Sie es nicht waren, ignorieren Sie diese E-Mail und ändern Sie Ihr Passwort: Jemand anderes kennt es.",
    "twoFactor.scheduled.subject":
        "Die Zwei-Faktor-Anmeldung von {login} wird am {day} zurückgesetzt",
    "twoFactor.scheduled.heading": "Ein Zurücksetzen der Zwei-Faktor-Anmeldung steht an",
    "twoFactor.scheduled.lead":
        "{login} hat angegeben, den Authenticator verloren zu haben, und darum gebeten, die Zwei-Faktor-Anmeldung zurückzusetzen. Sie wird am {day} entfernt und bei der nächsten Anmeldung neu eingerichtet.",
    "twoFactor.scheduled.cancel":
        "Wenn Ihnen das nicht richtig vorkommt, brechen Sie es vorher unter Mitglieder ab.",
    "twoFactor.scheduled.button": "Mitglieder öffnen",
    "twoFactor.cancelled.subject": "Das Zurücksetzen Ihrer Zwei-Faktor-Anmeldung wurde abgebrochen",
    "twoFactor.cancelled.lead":
        "Das anstehende Zurücksetzen der Zwei-Faktor-Anmeldung für dieses AnalyticsTrend-Login wurde abgebrochen, durch eine Anmeldung mit einem gültigen Code oder durch einen Admin Ihres Kontos.",
    "twoFactor.cancelled.nothing":
        "Es hat sich nichts geändert: Melden Sie sich wie bisher mit Ihrem Authenticator an.",
    "twoFactor.done.subjectFor": "Die Zwei-Faktor-Anmeldung von {login} wurde zurückgesetzt",
    "twoFactor.done.heading": "Die Zwei-Faktor-Anmeldung wurde zurückgesetzt",
    "twoFactor.done.leadFor":
        "Die Zwei-Faktor-Anmeldung von {login} wurde zurückgesetzt. Sie wird bei der nächsten Anmeldung neu eingerichtet.",
    "twoFactor.done.lead":
        "Die Zwei-Faktor-Anmeldung für dieses AnalyticsTrend-Login wurde zurückgesetzt, und Sie wurden überall abgemeldet.",

    "accountDeleted.subject": "{account} wurde aus AnalyticsTrend gelöscht",
    "accountDeleted.heading": "{account} wurde gelöscht",
    "accountDeleted.leadByYou": "Sie haben das Konto {account} am {day} gelöscht.",
    "accountDeleted.lead":
        "{person} hat das Konto {account} am {day} gelöscht. Sie waren einer seiner Admins.",
    "accountDeleted.gone":
        "Seine Projekte und alle Daten, die sie gesammelt haben, sind gelöscht und lassen sich nicht wiederherstellen.",
    "accountDeleted.stays":
        "Ihr AnalyticsTrend-Login bleibt bestehen, ebenso alle anderen Konten, denen Sie angehören.",
    "accountDeleted.note": "Wenn Sie das nicht erwartet haben, fragen Sie {person} nach dem Grund.",
    "domainDecision.approved.subject": "{domain} ist für {account} bestätigt",
    "domainDecision.approved.title": "{domain} ist bestätigt",
    "domainDecision.approved.preview": "{account} ist jetzt eine Organisation.",
    "domainDecision.approved.lead":
        "Ein Operator von AnalyticsTrend hat {domain} freigegeben, damit ist {account} jetzt eine Organisation.",
    "domainDecision.approved.external":
        "Mitglieder und Einladungen mit jeder anderen Adresse werden als Extern markiert.",
    "domainDecision.declined.subject": "{domain} wurde für {account} nicht freigegeben",
    "domainDecision.declined.title": "{domain} wurde nicht freigegeben",
    "domainDecision.declined.preview": "{domain} für {account}",
    "domainDecision.declined.lead":
        "Ein Operator von AnalyticsTrend hat {domain} für {account} abgelehnt, mit dieser Begründung:",
    "domainDecision.declined.dns":
        "Sie können sie trotzdem ohne Freigabe bestätigen, indem Sie ihren DNS-Eintrag veröffentlichen.",
    "domainDecision.button": "Domains öffnen",

    "invitation.subject": "Treten Sie {account} auf AnalyticsTrend bei",
    "invitation.title": "{account} beitreten",
    "invitation.previewRead": "{inviter} hat Sie eingeladen, mit Zugriff Lesen.",
    "invitation.previewWrite": "{inviter} hat Sie eingeladen, mit Zugriff Schreiben.",
    "invitation.previewAdmin": "{inviter} hat Sie eingeladen, mit Zugriff Admin.",
    "invitation.leadRead":
        "{inviter} hat Sie zu {account} auf AnalyticsTrend eingeladen, mit Zugriff Lesen, sodass Sie jeden Bericht ansehen können.",
    "invitation.leadWrite":
        "{inviter} hat Sie zu {account} auf AnalyticsTrend eingeladen, mit Zugriff Schreiben, sodass Sie jeden Bericht ansehen und Projekte erstellen können.",
    "invitation.leadAdmin":
        "{inviter} hat Sie zu {account} auf AnalyticsTrend eingeladen, mit Zugriff Admin, sodass Sie jeden Bericht ansehen, Projekte erstellen sowie das Konto und seine Mitglieder verwalten können.",
    "invitation.within": "Um anzunehmen, öffnen Sie diesen Link innerhalb von 7 Tagen.",
    "invitation.button": "Einladung annehmen",
    "invitation.once":
        "Er funktioniert einmal, und nur für {email}. Wenn Sie noch kein AnalyticsTrend-Login haben, wählen Sie beim Öffnen ein Passwort.",
    "invitation.notExpecting":
        "Wenn Sie das nicht erwartet haben, ignorieren Sie diese E-Mail. Es passiert nichts, solange Sie den Link nicht öffnen.",

    "kind.web": "Website",
    "kind.extension": "Browsererweiterung",
    "kind.app": "App",
    "kindText.web": "Website",
    "kindText.extension": "Browsererweiterung",
    "kindText.app": "App",
    "duration.hours": { one: "{count} Stunde", other: "{count} Stunden" },
    "duration.days": { one: "{count} Tag", other: "{count} Tagen" },
    "duration.both": "{days} und {hours}",

    "noEvents.because":
        "die Warnung bei ausbleibenden Ereignissen für Sie in {account} eingeschaltet ist",
    "noEvents.subject": "Seit 24 Stunden keine Ereignisse von {project}",
    "noEvents.title": "Keine Ereignisse von {project}",
    "noEvents.preview": "Keine Ereignisse seit {when}.",
    "noEvents.lead": "{project} in {account} hat seit {when} keine Ereignisse erhalten.",
    "noEvents.causes":
        "Davor kamen alle paar Tage welche an. Die üblichen Ursachen sind ein Release, das nichts mehr sendet, ein Schreibschlüssel, der erneuert wurde, ohne die Installation zu aktualisieren, oder ein Store-Eintrag, der entfernt wurde.",
    "noEvents.button": "Die neuesten Ereignisse ansehen",
    "noEvents.eventsPage": "Die neuesten Ereignisse",
    "noEvents.setup": "Einrichtung und Schreibschlüssel",
    "noEvents.onceMore": "Sie hören noch einmal von uns, wenn wieder Ereignisse ankommen.",
    "resumed.subject": "Für {project} kommen wieder Ereignisse an",
    "resumed.title": "Es kommen wieder Ereignisse an",
    "resumed.preview": "Nach {duration} ohne ein einziges.",
    "resumed.lead":
        "{project} in {account} erhält wieder Ereignisse, nach {duration} ohne ein einziges.",
    "resumed.button": "Übersicht von {project} öffnen",
    "resumed.overviewPage": "Die Übersicht",

    "spike.because": "die Warnung bei Traffic-Spitzen für Sie in {account} eingeschaltet ist",
    "spike.subjectVisitors": {
        one: "{project} hat heute {count} Besucher, das {times}-Fache eines üblichen Tages",
        other: "{project} hat heute {count} Besucher, das {times}-Fache eines üblichen Tages",
    },
    "spike.subjectUsers": {
        one: "{project} hat heute {count} Nutzer, das {times}-Fache eines üblichen Tages",
        other: "{project} hat heute {count} Nutzer, das {times}-Fache eines üblichen Tages",
    },
    "spike.titleVisitors": {
        one: "{project} hat heute {count} Besucher",
        other: "{project} hat heute {count} Besucher",
    },
    "spike.titleUsers": {
        one: "{project} hat heute {count} Nutzer",
        other: "{project} hat heute {count} Nutzer",
    },
    "spike.leadVisitors": {
        one: "{project} in {account} hatte heute bisher {count} Besucher, in UTC: das {times}-Fache eines üblichen Tages von {usual} in den letzten vier Wochen.",
        other: "{project} in {account} hatte heute bisher {count} Besucher, in UTC: das {times}-Fache eines üblichen Tages von {usual} in den letzten vier Wochen.",
    },
    "spike.leadUsers": {
        one: "{project} in {account} hatte heute bisher {count} Nutzer, in UTC: das {times}-Fache eines üblichen Tages von {usual} in den letzten vier Wochen.",
        other: "{project} in {account} hatte heute bisher {count} Nutzer, in UTC: das {times}-Fache eines üblichen Tages von {usual} in den letzten vier Wochen.",
    },
    "spike.preview": "Das {times}-Fache eines üblichen Tages.",
    "spike.cameFrom": "Woher sie kamen: {list}.",
    "spike.landed": "Wo sie gelandet sind: {list}.",
    "spike.button": "Heute im Dashboard ansehen",
    "spike.dashboardPage": "Heute im Dashboard",
    "spike.bots":
        "Eine Spitze aus dem Nichts kann auch automatisierter Traffic sein. Sie hören höchstens einmal am Tag von uns.",

    "weekly.because": "Sie den Wochenbericht für {account} eingeschaltet haben",
    "weekly.subject": "{account}: Ihre Woche auf AnalyticsTrend",
    "weekly.title": "Ihre Woche bei {account}",
    "weekly.preview": { one: "{count} Projekt, {range}", other: "{count} Projekte, {range}" },
    "weekly.range": "{from} bis {to}",
    "weekly.textHeading": "{account}, die Woche vom {range}",
    "weekly.days": "Tage in UTC, wie in Ihrem Dashboard",
    "weekly.quiet": "Diese Woche keine Ereignisse.",
    "weekly.visitors": "Besucher",
    "weekly.users": "Nutzer",
    "weekly.events": "Ereignisse",
    "weekly.topEvents": "Häufigste Ereignisse",
    "weekly.topSources": "Häufigste Quellen",
    "weekly.installs": "Installationen",
    "weekly.installsApp": "Installationen (erste Öffnungen)",
    "weekly.uninstalls": "Deinstallationen",
    "weekly.same": "genauso viele wie in der Vorwoche",
    "weekly.up": "{percent} mehr als in der Vorwoche",
    "weekly.down": "{percent} weniger als in der Vorwoche",
    "weekly.open": "Woche von {project} öffnen →",
    "weekly.direct": "Direkt",
    // An import's end, to every Admin of the account.
    "import.source.ga4": "Google Analytics",
    "import.source.plausible": "Plausible",
    "import.source.fathom": "Fathom",
    "import.done.subject": "Ihr {source}-Verlauf ist jetzt in {project}",
    "import.done.heading": "Verlauf importiert",
    "import.done.lead":
        "AnalyticsTrend hat den Verlauf von {project} aus {source} importiert, vom {from} bis zum {until}. Er erscheint in jedem Bericht, schattiert und mit seiner Herkunft beschriftet.",
    "import.done.numbers":
        "Importierte Tage sind addierte Tagessummen. Über mehrere importierte Tage ergeben die Besucher daher mehr, als {source} für dieselben Tage anzeigt.",
    "import.done.withheld":
        "Google hat zum Schutz der Privatsphäre einige kleine Zahlen weggelassen, daher fehlen einige Zeilen des importierten Verlaufs.",
    "import.button": "Import öffnen",
    "import.failed.subject": "Der Import aus {source} in {project} wurde nicht abgeschlossen",
    "import.failed.heading": "Der Import wurde abgebrochen",
    "import.failed.importSignedOut":
        "{source} erlaubt AnalyticsTrend nicht mehr, die Daten zu lesen, daher wurde nichts behalten. Melden Sie sich erneut an und starten Sie den Import noch einmal.",
    "import.failed.importQuota":
        "{source} hat uns zu oft gebeten, langsamer zu werden, und der Import konnte nicht abgeschlossen werden, daher wurde nichts behalten. Versuchen Sie es später erneut.",
    "import.failed.importInterrupted":
        "Ein Update von AnalyticsTrend hat den Import unterbrochen, daher wurde nichts behalten. Laden Sie die Datei erneut hoch.",
    "import.failed.importFailed":
        "Beim Lesen aus {source} ist etwas schiefgelaufen, daher wurde nichts behalten. Versuchen Sie es später erneut.",
    "import.failed.importNoDays":
        "{source} hatte für die gewünschten Tage nichts, daher wurde nichts importiert. Prüfen Sie die Property oder Website oder wählen Sie einen früheren ersten Tag.",
    "storageNotice.subject":
        "Besucher Ihrer Websites werden jetzt gezählt, ohne etwas auf ihren Geräten zu speichern",
    "storageNotice.lead":
        "Seit dem {day} zählt AnalyticsTrend die Besucher Ihrer Websites, ohne etwas auf ihren Geräten zu speichern. Ein Besucher wird einen Tag lang erkannt, über einen Hash, dessen Geheimnis am Ende dieses Tages gelöscht wird. Deshalb können Sie AnalyticsTrend ohne Cookie-Banner nutzen.",
    "storageNotice.changes": "Was sich in {account} ändert:",
    "storageNotice.same": "Besucher, Seiten, Quellen, Events und Ziele werden wie bisher gezählt.",
    "storageNotice.off":
        "Jedes Website-Projekt hat die Speicherung jetzt ausgeschaltet. Bindung, neue und wiederkehrende Besucher sowie Funnels und Pfade über Mitternacht hinaus umfassen nur Besucher mit einer gespeicherten ID, neue Tage kommen also nicht hinzu.",
    "storageNotice.turnOn":
        'Wenn Sie diese Berichte brauchen, schalten Sie die Speicherung in den Einstellungen des Projekts ein und fügen Sie data-storage="on" zu seinem Code-Snippet hinzu. Eine ID zu speichern kann zuerst die Einwilligung Ihrer Besucher erfordern.',
    "storageNotice.when": "Wann Sie sie einschalten und was das von Ihnen verlangt",
    "storageNotice.nothingElse":
        "Sonst ändert sich nichts, und Sie müssen nichts tun, damit weiter gezählt wird.",
    "storageNotice.because":
        "Sie erhalten diesen einmaligen Hinweis zu einer Änderung am Dienst, weil Sie Admin von {account} sind.",
} satisfies Catalog<typeof en>;
