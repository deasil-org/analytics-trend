import type { Catalog } from "../../catalog.ts";
import type en from "../en/analyses.ts";

export default {
    name: "Name",
    none: "Keine",
    edit: "Bearbeiten",
    delete: "Löschen",
    keepIt: "Behalten",
    couldNotSave: "Das konnte nicht gespeichert werden.",
    roleCannotChange:
        "Ihre Rolle in {account} ist {role}. Bitten Sie einen Admin um die Rolle Schreiben, um Ziele und Funnels zu ändern.",
    step: "Schritt",
    stepNumber: "Schritt {number}",
    steps: "Schritte",
    apply: "Anwenden",
    goal: "Ziel",
    theGoal: "das Ziel",
    changeNamed: "{name} ändern",
    newGoal: "Neues Ziel",
    backToGoals: "Zurück zu den Zielen",
    editGoal: "Ziel bearbeiten",
    counts: "Zählt",
    anEvent: "Ein Ereignis",
    aPage: "Eine Seite",
    aScreen: "Einen Bildschirm",
    eventName: "Ereignisname",
    eventHint:
        "Für ein Ereignisziel, etwa newsletter_signup. Optional nur, wenn eine Eigenschaft einen Wert hat:",
    property: "Eigenschaft",
    value: "Wert",
    revenueHint:
        "Optional eine Eigenschaft des Ereignisses als Umsatz summieren, etwa amount, gesendet als 19.99 in einer Währung:",
    revenueProperty: "Umsatzeigenschaft",
    currency: "Währung",
    page: "Seite",
    pageHint:
        "Für ein Seitenziel, etwa /thank-you. Mit * am Ende zählt jede Seite darunter: /recipes/*.",
    screen: "Bildschirm",
    screenHint:
        "Für ein Bildschirmziel, so wie Ihre App ihn nennt, etwa Settings. Mit * am Ende zählt jeder Bildschirm, der so beginnt: Settings*.",
    restartsHistory:
        "Wenn Sie ändern, was dieses Ziel zählt, beginnt sein Verlauf neu mit den letzten 90 Tagen. Umbenennen tut das nicht.",
    countedFromLast90: "Ein neues Ziel wird ab den letzten 90 Tagen an Ereignissen gezählt.",
    saveGoal: "Ziel speichern",
    addGoal: "Ziel hinzufügen",
    noGoalsYet: "Noch keine Ziele",
    goalLead:
        "Ein Ziel ist eine Aktion, die zählt, etwa eine Registrierung, ein Affiliate-Klick oder eine Dankeseite. Benennen Sie eines und sehen Sie, wie oft es eintritt und welcher Traffic dorthin führt.",
    conversionsOverTime: "Conversions im Zeitverlauf",
    wordConversions: "Conversions",
    completions: "Abschlüsse",
    countingLast90: "Die letzten 90 Tage werden gezählt…",
    conversionNoteWeb:
        "Eine Conversion ist der Tag eines Besuchers, an dem das Ziel eintrat. Wählen Sie ein Ziel, um zu sehen, welche Quellen konvertieren.",
    conversionNoteOther:
        "Eine Conversion ist der Tag eines Besuchers, an dem das Ziel eintrat. Wählen Sie ein Ziel, um zu sehen, welche Orte konvertieren.",
    eventsCountedFrom:
        "Gezählt ab dem {day}: Mit einem Filter werden Ereignisse 90 Tage aufbewahrt.",
    deleteGoalTitle: "Ein Ziel löschen",
    deleteGoalConfirm:
        "„{name}“ und seinen Verlauf löschen? Das kann nicht rückgängig gemacht werden.",
    deleteGoal: "Ziel löschen",
    ruleScreenPrefix: "Jeder Bildschirm, der mit {screen} beginnt",
    ruleScreen: "Bildschirm {screen}",
    rulePageTree: "Seite {path} und jede Seite darunter",
    rulePage: "Seite {path}",
    ruleEvent: "Ereignis {event}",
    ruleEventWhere: "Ereignis {event}, wenn {key} gleich {value} ist",
    ruleEventRevenue: "Ereignis {event}, mit Umsatz aus {revenue} in {currency}",
    ruleEventWhereRevenue:
        "Ereignis {event}, wenn {key} gleich {value} ist, mit Umsatz aus {revenue} in {currency}",
    createOne: "Eines erstellen",
    noGoal: "Kein Ziel",
    rateTo: "Conversion-Rate zu {goal} nach {by}",
    conversionsTo: "Conversions zu {goal} nach {by}",
    goalChart: "Zieldiagramm",
    percentConverted: "% konvertiert",
    stepByStep: "{name}, Schritt für Schritt",
    ofFirstStep: "Vom ersten Schritt",
    fromStepBefore: "Vom Schritt davor",
    fewerThanFive: "weniger als 5",
    newFunnel: "Neuer Funnel",
    backToFunnels: "Zurück zu den Funnels",
    editFunnel: "Funnel bearbeiten",
    funnelStepsHint:
        "Zwei bis acht Ziele, in der Reihenfolge, in der Menschen sie erreichen. Lassen Sie nicht benötigte Schritte leer.",
    within: "Innerhalb von",
    windowHint: "Wie lange nach dem ersten Schritt die anderen noch zählen.",
    saveFunnel: "Funnel speichern",
    addFunnel: "Funnel hinzufügen",
    funnelsFromGoals: "Funnels werden aus Zielen gebaut",
    addAGoal: "Ein Ziel hinzufügen",
    funnelLeadNoGoals:
        "Ein Funnel besteht aus zwei bis acht Zielen in einer Reihenfolge, etwa ein Rezept öffnen und es dann speichern, und zeigt, wie viele Menschen jedes erreichen.",
    noFunnelsYet: "Noch keine Funnels",
    funnelLead:
        "Ein Funnel besteht aus zwei bis acht Ihrer Ziele in einer Reihenfolge. Er zeigt, wie viele Menschen jedes erreichen und wo sie aufhören.",
    eachStepCounts:
        "Jeder Schritt zählt die Besucher, die ihn nach dem vorherigen erreicht haben, innerhalb von {window} nach dem ersten Schritt.",
    funnelsCover: "Funnels umfassen die letzten 90 Tage: gezählt ab dem {day}.",
    dayOnlyWithinADay:
        "Besucher, die ohne Speichern gezählt werden, werden nur innerhalb eines Tages (UTC) verfolgt.",
    retentionSomeDayOnly:
        "{share} der Besucher wurden ohne Speichern gezählt und lassen sich nicht von einem Tag zum nächsten verfolgen, daher sind sie nicht in diesen Kohorten.",
    retentionAllDayOnly:
        "Die Speicherung ist für diese Website aus: Auf den Geräten der Besucher wird nichts gespeichert, und ein Besucher lässt sich nicht von einem Tag zum nächsten verfolgen. Für die Bindung muss die Speicherung an sein:",
    retentionStorageLink: "ändern Sie das in den Projekteinstellungen",
    stepWithheld:
        "Ein Schritt, den weniger als 5 Besucher erreicht haben, wird nicht angezeigt, damit niemand herausgegriffen werden kann.",
    deleteFunnelTitle: "Einen Funnel löschen",
    deleteFunnelConfirm: "„{name}“ löschen? Seine Ziele bleiben erhalten.",
    deleteFunnel: "Funnel löschen",
    window1h: "1 Stunde",
    window1d: "1 Tag",
    window7d: "7 Tagen",
    modeEntry: "Ab dem Einstieg",
    modeAfter: "Nach einem Schritt",
    modeBefore: "Vor einem Schritt",
    journeysStepByStep: "Pfade, Schritt für Schritt",
    pageOrEvent: "Seite oder Ereignis",
    shareOfStart: "Anteil am Start",
    shareOfPrevious: "Anteil am vorherigen Schritt",
    journeysMoves: "Pfade, die Wechsel zwischen Schritten",
    from: "Von",
    to: "Nach",
    dropOffCount: "Abbruch {count}",
    stepBack: "Schritt −{number}",
    stepOneAt: "Schritt 1 · {name}",
    rowsPerStep: "Zeilen pro Schritt",
    hideEvents: "Ereignisse ausblenden",
    showAgain: "{step} wieder anzeigen",
    journeyModes: "Pfadmodi",
    allSteps: "Alle Schritte",
    screensOnly: "Nur Bildschirme",
    pagesOnly: "Nur Seiten",
    chooseAnchor: "Wählen, wo Pfade beginnen oder enden",
    stepPlaceholder: "/pricing oder signup",
    orAGoal: "Oder ein Ziel",
    show: "Anzeigen",
    chooseAfter: "Wählen Sie einen Schritt oder ein Ziel, um zu sehen, was Besuche danach taten.",
    chooseBefore:
        "Wählen Sie einen Schritt oder ein Ziel, um zu sehen, was Besuche dorthin geführt hat.",
    noJourneys: "In diesem Zeitraum gibt es keine Pfade",
    noVisitsCounted:
        "In diesem Zeitraum wurden keine Besuche gezählt. Versuchen Sie einen längeren.",
    noVisitReached:
        "Kein Besuch in diesem Zeitraum hat diesen Schritt erreicht. Versuchen Sie einen anderen Schritt oder einen längeren Zeitraum.",
    journeyView: "Pfadansicht",
    bars: "Balken",
    cards: "Karten",
    clearSelection: "Auswahl aufheben",
    journeysCover: "Pfade umfassen die letzten 90 Tage: gezählt ab dem {day}.",
    journeysPrivacy:
        "Ein Besuch endet nach 30 Minuten ohne Aktivität. Ein Schritt oder Wechsel, den weniger als 5 Besuche gemacht haben, wird nicht angezeigt, damit niemand herausgegriffen werden kann.",
    cohortsCaption:
        "Jede Zeile ist die Woche, in der eine Gruppe von Nutzern zuerst gesehen wurde; jede Spalte, wie viele Wochen später sie zurückkamen.",
    cohortWeek: "Kohortenwoche",
    weekNumber: "Woche {number}",
    notReachedYet: "Noch nicht erreicht",
    cohortCell: "{percent} ({users})",
    retentionLead:
        "Von den {people}, die in einer Woche zuerst gesehen wurden: wie viele in jeder Woche danach zurückkamen. Kohorten werden nach der Woche des ersten Besuchs gezählt, daher gilt der Zeitraum hier nicht.",
    noCohorts:
        "Noch keine Kohorten. Die Bindung braucht mindestens eine Woche Aktivität, bevor es etwas zu vergleichen gibt.",
    weeklyCohorts: "Wöchentliche Kohorten",
    dashMeaning:
        "Ein Strich in der Tabelle oder eine Lücke in einer Linie bedeutet, dass die Kohorte diese Woche noch nicht erreicht hat. Das ist etwas anderes, als dass niemand zurückkam.",
} satisfies Catalog<typeof en>;
