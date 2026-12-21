---
description: "AnalyticsTrend mit der AnalyticsTrend-App in eine Webflow-Website einbauen: Schreibschlüssel einfügen, das Script kommt auf jede Seite und wieder weg, wenn Sie die App entfernen."
source: f2101b1afc5c8bcd
---

# Auf Webflow installieren

Die AnalyticsTrend-App fügt das Script jeder Seite einer Webflow-Website hinzu und entfernt es
wieder, wenn Sie es entfernen oder die App deinstallieren. Webflow führt den eigenen Code einer
App nur mit einem kostenpflichtigen Website-Tarif oder einem kostenpflichtigen Workspace-Tarif
aus; mit einem kostenlosen Tarif kann die App ihn nicht hinzufügen. Sie brauchen den
Schreibschlüssel Ihres Projekts, von seiner Einrichtungsseite in AnalyticsTrend.

## Installieren {#install}

Öffnen Sie in Webflow das **Apps**-Panel, suchen Sie AnalyticsTrend im Marketplace und
installieren Sie die App. Wählen Sie die Website, der sie hinzugefügt wird, und erlauben Sie den
Zugriff. Webflow schickt Sie dann zu AnalyticsTrend:

1. Fügen Sie Ihren Schreibschlüssel ein und wählen Sie **Jeder Seite hinzufügen**. Das Script
   kommt in den Head jeder Seite der Website.
2. Veröffentlichen Sie Ihre Website. Eigener Code läuft nur auf der veröffentlichten Website,
   und die App veröffentlicht nie für Sie, also geht nichts anderes aus Ihren Entwürfen live.

AnalyticsTrend braucht dafür kein Konto. Der Zugriff, den Webflow der App gibt, wird
verschlüsselt aufbewahrt, solange das Script auf Ihrer Website ist, und nur genutzt, wenn Sie die
App erneut öffnen, um es zu ändern oder zu entfernen. Er wird gelöscht, wenn Sie **Entfernen**
wählen, und sobald Webflow ihn beendet, wenn Sie die App deinstallieren oder ihren Zugriff
widerrufen.

## Link-Klicks und Downloads zählen {#count-link-clicks-and-downloads}

Auf der Seite der App, unter dem Schlüssel, ist **Klicks auf Links zu anderen Websites und
Datei-Downloads zählen** ausgeschaltet, bis Sie es ankreuzen. Es sendet `outbound_click` mit dem
Namen der anderen Website und `file_download` mit dem Namen der Datei; siehe
[Link-Ereignisse](/de/reference/web-sdk#link-events), und erwähnen Sie es dort, wo Ihre Website
beschreibt, was sie misst. Um es später ein- oder auszuschalten, öffnen Sie die App erneut,
wählen **Ändern**, setzen oder entfernen das Häkchen, fügen hinzu und veröffentlichen.

## Sich selbst ausnehmen {#leave-yourself-out}

Der Designer und seine Vorschau führen keinen eigenen Code aus, Ihre Arbeit daran wird also nie
gezählt. Ihre `webflow.io`-Adresse führt ihn nach dem Veröffentlichen aus: Um sie auszunehmen,
tragen Sie im Projekt nur Ihre eigene Domain ein; siehe
[Festlegen, welche Websites Ereignisse senden dürfen](/de/guide/projects#limit-which-sites-can-send-events).

Ein Browser, der Global Privacy Control sendet, wird ebenfalls nie gezählt; siehe
[die Option](/de/reference/web-sdk#global-privacy-control).

## Eine Anmeldung zählen {#send-an-event}

Jeder Seitenaufruf wird gezählt, also zählt eine Seite, die man erst nach einer Aktion
erreicht, diese Aktion, ohne Code hinzuzufügen. Um die Anmeldungen eines Formulars zu zählen,
öffnen Sie seine Einstellungen im Designer, setzen Sie seine **Redirect URL** auf eine Seite wie
`/danke` und veröffentlichen Sie. Legen Sie in AnalyticsTrend ein [Ziel](/de/guide/goals) an,
das **Eine Seite** zählt, `/danke`.

Mit angehakten Link-Klicks und Downloads kann ein Ziel auch `file_download` oder
`outbound_click` zählen, etwa die Downloads Ihrer Preisliste.

## Prüfen, ob es funktioniert {#check-it-works}

Öffnen Sie Ihre veröffentlichte Website in einem privaten Fenster, dann die Einrichtungsseite
Ihres Projekts in AnalyticsTrend: Sobald der Seitenaufruf ankommt, zeigt der Installationsschritt,
dass Ereignisse eintreffen. Bevor die Website veröffentlicht ist, kommt nichts an.

## Aktualisieren {#update}

Um den Schlüssel zu ändern oder das Script auf die aktuelle Version zu bringen, öffnen Sie die
AnalyticsTrend-App im **Apps**-Panel Ihrer Website. Die Seite zeigt den Schlüssel, den das Script
trägt, mit **Ändern** und **Entfernen**. Wählen Sie **Ändern**, fügen Sie den Schlüssel ein und
fügen Sie ihn hinzu, dann veröffentlichen Sie.

## Entfernen {#remove}

Öffnen Sie die AnalyticsTrend-App im **Apps**-Panel Ihrer Website und wählen Sie
**Entfernen**, dann veröffentlichen Sie. Ihr übriger eigener Code bleibt, wie er ist, und
AnalyticsTrend löscht den Zugriff, den Webflow ihm gegeben hat.

Die App in Webflow zu deinstallieren entfernt das Script ebenfalls, beim nächsten
Veröffentlichen.
