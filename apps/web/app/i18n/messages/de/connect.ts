import type { Catalog } from "../../catalog.ts";
import type en from "../en/connect.ts";

export default {
    title: "Eine App mit AnalyticsTrend verbinden",
    wantsAccess: "<strong>{app}</strong> möchte sich mit Ihrem AnalyticsTrend-Konto verbinden.",
    sendsBackTo:
        "Wie Sie sich auch entscheiden, die App leitet Sie zurück zu <strong>{host}</strong>.",
    localWarning:
        "Diese App läuft auf Ihrem eigenen Computer, auf dem jedes Programm jeden beliebigen Namen verwenden kann. Erlauben Sie sie nur, wenn Sie sie gerade selbst gestartet haben.",
    account: "Konto",
    access: "Zugriff",
    accessRead: "Berichte lesen",
    accessManage: "Berichte lesen, Projekte erstellen sowie Ziele und Funnels erstellen und ändern",
    staysConnected: "Bleibt verbunden für",
    allow: "Zulassen",
    cancel: "Abbrechen",
    notAllowed: "Keines Ihrer Konten erlaubt Ihnen bisher, Apps zu verbinden.",
    invalidTitle: "Diese Verbindung kann nicht hergestellt werden",
    appRequestRefused: "Die Anfrage der App konnte nicht angenommen werden.",
    backTo: "Zurück zu {host}",
} satisfies Catalog<typeof en>;
