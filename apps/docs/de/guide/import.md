---
description: "Wie Sie den Verlauf einer Website aus Google Analytics, Plausible oder Fathom importieren, was übernommen wird und was nicht, und wie sich importierte Zahlen neben Ihren eigenen lesen."
source: d1fb01b6eb9a0579
---

# Verlauf importieren

Der Wechsel von einem anderen Tool zu AnalyticsTrend heißt nicht, mit einem leeren Diagramm zu
beginnen. Sie können den Verlauf einer Website aus **Google Analytics 4**, **Plausible** oder
**Fathom** übernehmen, und Ihre Diagramme gehen dort weiter, wo er aufhört.

Nur Admins importieren, unter **Einstellungen → Verlauf importieren** des Projekts. Importe sind
in jedem Tarif und während der Testphase kostenlos und zählen nie zu Ihren monatlichen
Ereignissen.

## Was übernommen wird {#what-comes-in}

Für jeden importierten Tag:

- Besucher, neue Besucher, Seitenaufrufe, Besuche, Absprungrate und Besuchsdauer;
- meistbesuchte Seiten und Einstiegsseiten;
- Kanäle, Quellen, Medien, Kampagnen und verweisende Websites;
- Länder, Regionen (sofern AnalyticsTrend den Namen kennt), Geräte, Browser, Betriebssysteme und
  Sprachen;
- die Tagessumme jedes Ereignisses, sodass ein [Ziel](/de/guide/goals) auf ein importiertes
  Ereignis oder eine importierte Seite seinen Verlauf zeigt.

Jeder Tag behält seine 1.000 meistbesuchten Seiten, Quellen usw.; der Rest wird gemeinsam unter
**(other)** gezählt, wie bei den eigenen Tagessummen von AnalyticsTrend.

## Was nicht übernommen werden kann {#what-cannot-come-in}

Trichter, Pfade, Bindung, Versionen und Umsatz lassen sich nicht importieren, und nichts über
eine einzelne Person wird je importiert: Die Tagessummen der anderen Tools enthalten sie nicht.
Diese Berichte beginnen mit Ihren eigenen Daten.

## Wie sich importierte Tage lesen {#how-imported-days-read}

- **Schattiert und beschriftet.** In jedem Diagramm sind importierte Tage schattiert und mit
  ihrer Herkunft beschriftet, etwa *Importiert aus Google Analytics*.
- **Addierte Tagessummen.** AnalyticsTrend zählt einen Besucher über jeden Zeitraum seiner
  eigenen Tage nur einmal. Importierte Tage tragen nur die Summe jedes Tages, ein Besucher, der
  an drei importierten Tagen kam, zählt also dreimal. Ein Zeitraum importierter Tage zeigt daher
  mehr Besucher als das andere Tool für denselben Zeitraum. Google Analytics zählt *Nutzer*
  außerdem teilweise über Cookies, AnalyticsTrend dagegen Browser.
- **Keine Filter.** Importierte Summen kommen jeweils nach einer Aufschlüsselung und lassen sich
  nicht nach einer weiteren aufteilen. Mit einem Filter lässt ein Bericht importierte Tage weg
  und sagt das.
- **Die Tage des anderen Tools.** Die Tage gelten in der Zeitzone, in der das andere Tool sie
  gezählt hat.
- **Kein Tag doppelt.** Der Verlauf endet am Tag vor dem ersten eigenen Ereignis Ihres Projekts.
  Kommt ein Ereignis für einen importierten Tag verspätet an, wird dieser Tag ab dann Ihrer.

Vergleiche mit dem vorherigen Zeitraum und der übliche Tag des
[Traffic-Spitzen-Alarms](/de/guide/accounts#email-notifications) nutzen ebenfalls importierte
Tage.

## Aus Google Analytics {#from-google-analytics}

1. Wählen Sie **Mit Google anmelden** und erlauben Sie AnalyticsTrend, Ihre Analytics-Daten zu
   lesen.
2. Wählen Sie die GA4-Property. Hat sie mehr als eine Website erfasst, wählen Sie die, die dieses
   Projekt misst.
3. Wählen Sie den ersten zu importierenden Tag oder lassen Sie ihn leer, um alles zu importieren,
   und starten Sie.

AnalyticsTrend liest die Property einmal im Hintergrund und löscht danach den Zugriff, den Google
gewährt hat. Jeder Admin erhält eine E-Mail, wenn der Import endet.

::: info Googles Prüfung
Um Google-Analytics-Daten zu lesen, muss Google die App von AnalyticsTrend prüfen. Bis dahin
können sich höchstens 100 Personen verbinden, und Google zeigt vor der Anmeldung einen Hinweis auf
eine „nicht bestätigte App“.
:::

## Aus Plausible {#from-plausible}

1. Öffnen Sie in Plausible die Einstellungen Ihrer Website, dann **Imports & Exports**, und
   wählen Sie den CSV-Export. Plausible schickt Ihnen eine ZIP-Datei per E-Mail.
2. Laden Sie diese ZIP-Datei hoch, bis zu 50 MB, und starten Sie.

Plausible liefert Regionen als Codes statt als Namen, daher werden sie aus Plausible nicht
übernommen.

## Aus Fathom {#from-fathom}

1. Erstellen Sie in Fathom ein API-Token mit Lesezugriff (**Settings → API**).
2. Fügen Sie es ein, wählen Sie die Website und den ersten zu importierenden Tag, und starten
   Sie.

Das Token wird nur verschlüsselt aufbewahrt, solange der Import läuft. Jede Anfrage des Imports
zählt zu Ihren Fathom-Seitenaufrufen, wie jede Anfrage an die API von Fathom.

## Zwei Importe, und einen löschen {#two-imports-and-deleting-one}

Ein Projekt enthält bis zu 5 Importe, und es läuft immer nur einer. Zwei Importe können
nebeneinander bestehen, wenn sich ihre Tage nicht überschneiden, etwa Google Analytics bis 2024
und danach Plausible. Ein Import, der sich mit einem vorhandenen überschneiden würde, bietet an,
diesen zu ersetzen.

Einen Import löschen Sie auf derselben Seite; seine Tage verschwinden dann sofort aus allen
Berichten.
