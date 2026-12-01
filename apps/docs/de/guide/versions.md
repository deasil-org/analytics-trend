---
description: Welche Versionen Ihrer App oder Erweiterung Menschen nutzen, wie schnell sich ein neues Release durchsetzt, und jeder Bericht für eine Version, um Releases zu vergleichen.
source: 290838ee5595b2be
---

# Versionen

Versionen beantwortet drei Fragen zu Ihren Releases: welche Versionen Menschen nutzen, wie schnell
eine neue die alten ersetzt und ob ein Release verändert hat, was Menschen tun. Der Bericht steht im
Menü nach Geräte bei jeder App und Browsererweiterung und bei einer Website, sobald sie eine Version
gesendet hat.

Eine Version ist, was Ihr Produkt als `appVersion` sendet, genau so aufbewahrt, wie es gesendet
wurde: `2.4.0` und `v2.4.0` sind zwei Versionen. Jeder Nutzertag behält die Version des letzten
Ereignisses dieses Tages, sodass jemand, der mittags aktualisiert, ab dann auf der neuen Version
zählt.

## Die Verbreitung lesen {#reading-adoption}

Das Diagramm zeigt für jeden Tag, wie sich die Nutzer dieses Tages auf die Versionen verteilen, als
Anteile, die zusammen 100 % ergeben. Jeder Nutzer zählt einmal pro Tag, auf der Version, die er an
diesem Tag zuletzt genutzt hat; bei längeren Zeiträumen einmal pro Woche oder Monat. Die fünf
Versionen mit den meisten Nutzern im Zeitraum bekommen je eine Linie, die neueste zuerst, und alles
andere ist eine einzige gestrichelte Linie **Andere Versionen**.

Ein gesundes Release steigt von ein paar Prozent am ersten Tag auf die meisten Ihrer Nutzer
innerhalb von ein oder zwei Wochen, während die Version davor abnimmt. Eine Linie, die stockt,
bedeutet, dass Menschen nicht aktualisieren: eine noch ausstehende App-Store-Prüfung, ein
abgeschaltetes automatisches Update oder ein Build, den nur manche Geräte installieren können.

Die Tabelle darunter zählt die Nutzer pro Version über den ganzen Zeitraum, mit der Veränderung
gegenüber dem vorherigen Zeitraum. Wer im Zeitraum aktualisiert hat, zählt unter jeder Version, die
er genutzt hat, sodass die Zeilen zusammen mehr ergeben können als Ihre Nutzer. Wählen Sie über der
Tabelle ein Ziel, um zu sehen, wie viele Menschen auf jeder Version es erreicht haben.

## Die neueste Version {#the-newest-version}

Die zuletzt erstmals gesehene Version ist als **Neueste** markiert, in der Tabelle, im Diagramm und
im Bereich Versionen der Übersicht. Versionsangaben werden nie als Zahlen verglichen, weil jedes
Produkt sie auf seine eigene Weise nummeriert (`2.10`, `2026.10.1`, eine Build-Nummer), aber der
Tag, an dem eine Version zum ersten Mal auftauchte, gilt für alle. Sind zwei am selben Tag
aufgetaucht, ist die mit mehr Nutzern die neueste.

## Releases vergleichen {#comparing-releases}

Jede Zeile der Tabelle ist ein Filter. Wählen Sie `2.4.0`, und jeder Bericht zeigt nur die Menschen
auf dieser Version: Ereignisse, Ziele, Funnels, Pfade, Bindung, Standorte und Geräte. Um zu sehen,
ob ein Release `sync_failed` erhöht hat, öffnen Sie Ereignisse, gefiltert auf die neue Version, dann
auf die vorherige, über denselben Zeitraum. Der Filter erscheint als `version:2.4.0` in der Adresse,
sodass sich ein Vergleich als Lesezeichen speichern oder mit Ihrem Team teilen lässt.

KI-Assistenten können dasselbe per MCP: `get_breakdown` mit `by: "version"` nennt die neueste
Version, und `version:2.4.0` funktioniert in den Filtern jedes Werkzeugs.

## Vorabversionen {#pre-releases}

Eine Beta oder ein Release Candidate ist eine Version wie jede andere: Senden Sie `2.5.0-beta.1` aus
Ihren Beta-Builds, und ihre Tester erscheinen als eigene Linie und Zeile, neben der Produktion.
Filtern Sie danach, um zu sehen, was sie tun, bevor alle anderen sie bekommen.

Entwicklungs- und Staging-Builds halten Sie besser ganz aus Ihren Zahlen heraus, in einem eigenen
Projekt: siehe [Produktion, Staging und Entwicklung](/de/guide/projects#production-staging-and-development).

## Keine Version erfasst {#no-version-recorded}

Nutzer, deren App keine Version gesendet hat, werden gesondert gezählt, unter der Tabelle, als ohne
erfasste Version. Ebenso Nutzer von vor der Aufbewahrung der Versionen: Ein Projekt hat Versionen
für die 90 Tage vor der Einführung des Berichts Versionen, und von da an.

## Eine Version senden {#sending-a-version}

- **Eine Browsererweiterung** sendet die `version` ihres Manifests von selbst, ab
  `@analyticstrend/extension` 0.6.0. Übergeben Sie `appVersion` an
  [`initBackground`](/de/guide/install-chrome), um etwas anderes zu senden.
- **Eine Website**, die mit dem [Web-SDK](/de/guide/install-web) gebaut ist, übergibt `appVersion`
  an `init`, wenn sie Releases hat, die sich zu unterscheiden lohnen, etwa die Deployments einer
  Single-Page-App.
- **Eine App** sendet `appVersion` in jedem Stapel, wie es die [App-Anleitung](/de/guide/install-app)
  und ihre Beispiele tun. Siehe die [Collector-API](/de/reference/collector-api) für das Feld.
