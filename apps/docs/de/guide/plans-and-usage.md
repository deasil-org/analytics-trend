---
description: "Die Tarife und Preise von AnalyticsTrend in Dollar und Euro, die dreimonatige kostenlose Testphase, was als Ereignis zählt und was passiert, wenn ein Projekt sein Limit überschreitet."
source: 8615e3b5986f7060
---

# Tarife und Nutzung

AnalyticsTrend berechnet nach den Ereignissen, die Ihre Projekte jeden Monat senden. Jeder Tarif hat
alle Funktionen und unbegrenzt viele Projekte. Jedes neue Konto beginnt mit einer kostenlosen
Testphase von drei Monaten.

| Tarif | Ereignisse im Monat | Erfassung pausiert bei | US-Dollar | Kanadische Dollar | Euro |
| --- | --- | --- | --- | --- | --- |
| Starter | 100.000 | 120.000 | 9 $ | 12 CA$ | 9 € |
| Growth | 500.000 | 600.000 | 19 $ | 26 CA$ | 19 € |
| Pro | 2.000.000 | 2.400.000 | 39 $ | 54 CA$ | 39 € |
| Scale | 5.000.000 | 6.000.000 | 79 $ | 109 CA$ | 79 € |
| Starter jährlich | 100.000 | 120.000 | 90 $ | 120 CA$ | 90 € |
| Growth jährlich | 500.000 | 600.000 | 190 $ | 260 CA$ | 190 € |
| Pro jährlich | 2.000.000 | 2.400.000 | 390 $ | 540 CA$ | 390 € |
| Scale jährlich | 5.000.000 | 6.000.000 | 790 $ | 1.090 CA$ | 790 € |

Ein Jahr kostet zehn Monate. Bei einem Jahrestarif bleiben die Ereignisse eine monatliche Grenze.
Die Preise gelten in kanadischen Dollar (CA$) in Kanada, in Euro (€) in der Europäischen Union und
in US-Dollar ($) überall sonst. Es entscheidet das Rechnungsland, das Sie beim Bezahlen angeben.
Euro-Preise enthalten die Mehrwertsteuer; Dollar-Preise verstehen sich zuzüglich anfallender
Steuern, die beim Bezahlen hinzukommen.

## Die kostenlose Testphase {#the-free-trial}

Keine Karte. Jedes neue Konto bekommt drei Monate. Eine Testphase hat keine Ereignisgrenze; die
Erfassung pausiert erst jenseits von 6.000.000 Ereignissen im Monat, wie bei Scale. **Abrechnung**
in Ihren Kontoeinstellungen zeigt den Tarif, zu dem Ihre Nutzung passt, damit Sie wissen, was Sie
zahlen werden, bevor die Testphase endet.

## Wenn eine Testphase endet {#when-a-trial-ends}

Eine Testphase dauert drei Monate. Endet sie ohne Tarif, geht nicht sofort etwas verloren:

| Tage nach Ende der Testphase | Was passiert |
| --- | --- |
| 14 und 3 davor | Die Admins des Kontos bekommen eine Erinnerung per E-Mail |
| 0 bis 30 | Alles funktioniert weiter. Die Admins bekommen eine E-Mail, und ein Banner sagt, wann die Erfassung endet |
| 30 | Die Erfassung endet: Der Collector antwortet `402` und speichert nichts. Die Berichte behalten alles bis dahin Erfasste |
| 53 | Die Admins bekommen eine letzte Warnung: Die Daten werden in 7 Tagen entfernt |
| 60 | Die Ereignisse und Berichte werden entfernt |

Ihr Konto, seine Mitglieder und seine Projekte bleiben, Schreibschlüssel eingeschlossen, sodass
Ihre Installationen weiter auf dieselben Projekte zeigen. Wählen Sie jederzeit einen Tarif, und
die Erfassung beginnt innerhalb einer Minute wieder. Sendet Ihre App noch, nachdem die Erfassung
geendet hat, bekommen die Admins eine E-Mail, höchstens einmal im Monat, die das sagt.

Ein Abonnement, das endet, gekündigt oder nach fehlgeschlagenen Zahlungen, folgt denselben Tagen
ab dem Ende des bezahlten Zeitraums.

## Bezahlen {#paying}

Die Admins eines Kontos wählen einen Tarif unter **Abrechnung** in den Kontoeinstellungen, monatlich
oder jährlich, und verwalten dort Karte, Rechnungen und Kündigung. Ein Tarif verlängert sich, bis er
gekündigt wird.

Die Tarife werden über Link verkauft, die Bezahlseite von Stripe, die als Verkäufer auftritt:
Bezahlt wird auf den Seiten von Link, die Belege kommen von Link, und auf der Kartenabrechnung steht
`LINK.COM*`. Ihre E-Mail-Adresse, der Name des Kontos und was Link beim Bezahlen abfragt, gehen an
Stripe und Link, um das Abonnement einzurichten. Kartendaten erreichen uns nie.

Eine Kündigung unter **Abrechnung** beendet den Tarif sofort und erstattet die ungenutzte Zeit auf
die Karte, mit der bezahlt wurde, abzüglich der Zahlungsgebühren dieser Zahlung. Das Löschen des
Kontos tut dasselbe. Die [Erstattungsrichtlinie](https://analyticstrend.com/de/refunds) nennt die
Einzelheiten.

## Was zählt {#what-counts}

Jedes Ereignis, das Ihre Projekte in einem Kalendermonat senden, gezählt in UTC, wie die Tage der
Berichte. Die Aufzeichnung des Web-SDK, wie lange eine Seite sichtbar war, ist kein Ereignis und
zählt nicht, ebenso wenig wie alles von einem Crawler oder einem Headless-Browser, das verworfen
wird, bevor es gespeichert wird. Die Zahlen werden stündlich aktualisiert.

**Nutzung** zeigt den bisherigen Monat, den Anteil jedes Projekts und die sechs Monate
davor. Nur die Admins des Kontos können es sehen.

## Warnungen {#warnings}

Bei einem kostenpflichtigen Tarif bekommen die Admins des Kontos eine E-Mail, wenn seine
Ereignisse in diesem Monat 80 % des Tarifs erreichen, und erneut bei 100 %. War das Konto auch im
Vormonat darüber, nennt die zweite E-Mail den passenden Tarif. Admins sehen außerdem ein
Banner im Dashboard, solange das Konto darüber liegt.

Diese E-Mails betreffen Ihr Konto, also gehen sie immer an seine Admins.

## Wenn die Erfassung pausiert {#when-collection-pauses}

Jenseits von 120 % der Ereignisse eines Tarifs pausiert die Erfassung bis zum Ersten des nächsten
Monats oder bis das Konto zu einem größeren Tarif wechselt. Der Collector antwortet den SDKs `202`
mit `"filtered": "paused"`, sodass sie es nicht erneut versuchen, und nichts Neues wird
gespeichert. Alles bereits Erfasste bleibt.

Die Nutzung wird stündlich gezählt, sodass ein Konto 120 % um bis zu eine Stunde an Ereignissen
überschreiten kann, bevor die Pause beginnt. Die Admins bekommen eine E-Mail, wenn sie beginnt.

## Die Ratenbegrenzung {#the-rate-limit}

Jedes Projekt darf 50 Ereignisse pro Sekunde senden, mit Spitzen bis 500. Darüber antwortet der
Collector `429` mit einem `Retry-After`-Header, und die SDKs senden die Ereignisse etwas später
mit denselben IDs erneut, sodass eine kurze Spitze nichts verliert. Ein Projekt auf Scale sendet
im Schnitt etwa 2 Ereignisse pro Sekunde, also kommt kein Tarif auch nur in die Nähe.

Innerhalb dessen darf eine Adresse einem Projekt 10 Ereignisse pro Sekunde senden, mit Spitzen
bis 200, damit ein einzelner Absender nicht aufbraucht, was die anderen Besucher der Website
brauchen. Die Adresse wird nur im Speicher gehalten, solange sie sendet, und nie gespeichert.
