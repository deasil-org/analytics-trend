---
description: "Was AnalyticsTrend für Websites, Browsererweiterungen und Apps misst, mit jeder Zahl, die es begrenzt: Ziele, Funnels, Pfade, wie lange Daten aufbewahrt werden, Tarife, Mitglieder und Tokens."
source: 4c57225470259681
---

# Funktionen und Limits

Was jedes Projekt kann und welche Zahlen es begrenzen. Jede Zahl wird im Produkt durchgesetzt; die
eigenen Tests der Dokumentation lesen die meisten davon aus dem Code, sodass diese Seite und das
Produkt nicht auseinanderlaufen können. Was der Collector annimmt, Ereignis für Ereignis, steht
unter [Limits des Collectors](/de/reference/limits).

## Projekte und Arten {#projects-and-kinds}

| Was | Detail |
| --- | --- |
| Projekte | Unbegrenzt, in jedem Tarif |
| Arten | Eine Website, eine Browsererweiterung oder eine App: mobil, Desktop, Server oder Spiel |
| Jede Art bekommt | Ereignisse, Ziele, Funnels, Pfade, Bindung, Standorte, Geräte und Sprachen, CSV-Export und MCP, und Versionen, sobald eine Version gesendet wird |
| Eine Website bekommt dazu | Seiten und Einstiegsseiten, Quellen, Verweise und Kampagnen, Besuche, Absprungrate und Besuchsdauer |
| Eine Erweiterung bekommt dazu | Installationen und Deinstallationen, in Chrome, den anderen Chromium-Browsern und Firefox |
| Eine App bekommt dazu | Bildschirme und erste Bildschirme |

Eine Website und eine Erweiterung werden von ihren SDKs gemessen; eine App sendet ihre Ereignisse
über HTTP, ohne SDK (siehe [In einer App installieren](/de/guide/install-app)).

## Berichte {#reports}

| Bericht | Was er tut | Grenzen |
| --- | --- | --- |
| [Ziele](/de/guide/goals) | Ein Ereignis, ein Ereignis mit einer Eigenschaft oder eine Seite bzw. die Seiten darunter, mit Conversions, Abschlüssen und Conversion-Rate, und dem Umsatz eines Ereignisziels in einer Währung | Bis zu 20 pro Projekt. Ein neues Ziel zählt ab den letzten 90 Tagen. Umsatz aus weniger als 5 Conversions wird nicht gezeigt |
| [Funnels](/de/guide/funnels) | Ziele in Reihenfolge, und wie viele Besucher bei jedem Schritt weitergingen | Bis zu 10 pro Projekt, jeder mit 2 bis 8 Schritten, innerhalb von 1 Stunde, 1 Tag oder 7 Tagen |
| [Pfade](/de/guide/journeys) | Was Besuche der Reihe nach tun, vom Beginn, nach einem Schritt oder davor | 3 bis 8 Schritte, 3 bis 10 Zeilen pro Schritt |
| [Bindung](/de/guide/reports#retention) | Wöchentliche Kohorten nach erstem Besuch, und wie viele in jeder Woche danach zurückkamen | Braucht eine volle Woche |
| [Quellen](/de/guide/reports#sources) | Kanal, Quelle, Medium, Kampagne, Inhalt und Begriff, mit Besuchen, Absprungrate, Dauer und den Conversions eines Ziels | Eine Quelle pro Besucher und Tag, die zuerst gesehene |
| [Standorte](/de/guide/reports#locations) | Länder, und in 21 davon Regionen | |
| [Geräte](/de/guide/reports#devices) | Browser, Betriebssystem und Gerätetyp, nach Familie | Nie eine Version |

Jeder Bericht nimmt einen Zeitraum von 7, 30 oder 90 Tagen, 12 Monaten, der gesamten Zeit oder
eigenen Tagen und jeden Filter, und vergleicht den Zeitraum mit dem davor.

## Wie lange was aufbewahrt wird {#how-long-what-is-kept}

| Daten | Aufbewahrt | Also |
| --- | --- | --- |
| Tägliche Besucherzahlen, nach jeder Dimension | Unbegrenzt | Besucherzahlen decken jeden Zeitraum ab |
| Tägliche Ereignissummen | Unbegrenzt | Ungefilterte Ereigniszahlen decken jeden Zeitraum ab |
| Einzelne Ereignisse | 90 Tage | Funnels, Pfade, Besucher pro Seite und gefilterte Ereigniszahlen decken die letzten 90 Tage ab |
| Ein Konto ohne Tarif | 60 Tage nach dem Ende der Testphase oder des Abonnements entfernt | Projekte und Schreibschlüssel bleiben |

## Datenschutzschwellen {#privacy-floors}

| Was | Detail |
| --- | --- |
| Funnels und Pfade | Ein Schritt oder ein Übergang, den weniger als 5 Besucher erreicht haben, wird nicht gezeigt, nie als Zahl |
| Besuche | Bei weniger als 5 Besuchen steht nur die Anzahl da, ohne Absprungrate oder Dauer |
| Identität | Niemand wird identifiziert: Ein Besucher ist ein Browser, erkannt an einer zufälligen Kennung für ein Projekt oder, auf einer Website mit ausgeschalteter Speicherung, an einem Hash, der sich jeden Tag ändert |
| Speicherung aus | Die Besucher einer Website werden Tag für Tag gezählt: Bindung, neue Besucher sowie Funnels und Pfade über Mitternacht hinaus zählen nur Besucher mit gespeicherter Kennung |

## Importierter Verlauf {#imported-history}

| Was | Detail |
| --- | --- |
| Quellen | Google Analytics 4 (per Google-Anmeldung), Plausible (sein CSV-Export) und Fathom (ein API-Token), für eine Website. Siehe [Verlauf importieren](/de/guide/import) |
| Was übernommen wird | Tagessummen von Besuchern, Aufrufen, Besuchen, Absprüngen und Dauer, nach Seite, Einstiegsseite, Quelle, Land, Region, Gerät und Sprache, und die Tagessumme jedes Ereignisses |
| Grenzen | 5 Importe je Projekt, immer nur einer gleichzeitig; jeder Tag behält seine 1.000 häufigsten Werte je Aufschlüsselung; eine Plausible-Datei bis 50 MB |
| Preis | In jedem Tarif und während der Testphase kostenlos; zählt nie zu den monatlichen Ereignissen |
| Mit einem Filter | Weggelassen, und der Bericht sagt es |

## Tarife {#plans}

| Was | Detail |
| --- | --- |
| Ereignisse pro Monat | 100.000 bis 5.000.000, je nach Tarif. Siehe [Tarife und Nutzung](/de/guide/plans-and-usage) |
| Funktionen | Jeder Tarif hat jede Funktion |
| Warnungen | Admins bekommen bei 80 % und 100 % des Tarifs eine E-Mail |
| Über dem Tarif | Die Erfassung läuft bis 120 % weiter und pausiert dann bis zum nächsten Monat |
| Rate | 50 Ereignisse pro Sekunde und Projekt, Spitzen von 500; 10 pro Sekunde von einer Adresse |
| Self-Hosting | Kostenlos und Open Source unter der AGPL-3.0: Betreiben Sie Ihre eigene Instanz, mit jeder Funktion und ohne monatliche Limits. Siehe [Self-Hosting](/de/guide/self-hosting) |

## Menschen und Zugriff {#people-and-access}

| Was | Detail |
| --- | --- |
| Mitglieder | 100 pro Konto in der kostenlosen Testphase, unbegrenzt mit einem bezahlten Tarif, als Lesen, Schreiben oder Admin. Ein Admin sieht alle Projekte; ein Mitglied mit Lesen oder Schreiben sieht nur die, die ein Admin ausgewählt hat. Siehe [Mitglieder und Rollen](/de/guide/members-and-roles) |
| Zugriffstokens | Bis zu 10 pro Person in jedem Konto, jedes mit Ablauf nach einer Woche, 2 Wochen, einem Monat oder 6 Monaten. Eine aus Claude oder ChatGPT verbundene App ist eines davon |
| KI-Assistenten | Über MCP, per Anmeldung oder mit einem Token: die Summen, die das Dashboard zeigt, jede mit einem Link zur Seite, die sie zeigt, welche Ereignisse und Eigenschaften ein Projekt hat, eine Prüfung, ob Ereignisse ankommen, die Suche in dieser Dokumentation, angelegte Projekte sowie angelegte oder geänderte Ziele und Funnels. Nie Rohereignisse oder Kennungen. Siehe [Einen KI-Assistenten verbinden](/de/guide/connect-ai) |
| Exporte | Jede Berichtstabelle als CSV, von allen, die sie lesen können; die Rohereignisse der letzten 7, 30 oder 90 Tage von einem Admin, mit ersetzten Kennungen |

## E-Mails {#emails}

| Was | Detail |
| --- | --- |
| Der Wochenbericht | Montagmorgens, in der Zeitzone des Kontos, für jedes Mitglied, das ihn einschaltet |
| Die Warnung bei ausbleibenden Ereignissen | Wenn ein Projekt, das Ereignisse bekam, 24 Stunden lang keine mehr bekommt, und wenn wieder Ereignisse ankommen |
| Die Warnung bei Traffic-Spitzen | Am Tag, an dem die Besucher eines Projekts das Doppelte seines üblichen Tages über vier Wochen erreichen, und mindestens 100; höchstens einmal pro Tag |

Beide Warnungen wählt jedes Mitglied für jedes Konto, unter
[Konto → Benachrichtigungen](/de/guide/accounts#email-notifications).
