---
description: "Alle Limits, die der Collector von AnalyticsTrend durchsetzt: Ereignisnamen, Größe der Eigenschaften, Batches, Ereignisse pro Monat und Raten, und was jeweils passiert."
source: ab705e80c40ca25c
---

# Limits des Collectors

Jedes Limit auf dieser Seite setzt der Collector durch, und beide SDKs teilen es aus einer einzigen
Definition, sodass die dokumentierte und die durchgesetzte Zahl nicht auseinanderlaufen können.

| Limit | Wert | Was an der Grenze passiert |
| --- | --- | --- |
| Ereignisname | `^[a-z0-9_]{1,64}$` | Abgelehnt und gemeldet; der Rest des Stapels wird trotzdem angenommen |
| Eigenschaften pro Ereignis | 2.048 Byte JSON | Das Ereignis wird abgelehnt und gemeldet |
| Ereignisse pro Stapel | 100 | Das SDK teilt längere Warteschlangen automatisch auf |
| Ereignisse pro Monat | Je nach Tarif: 100.000 bis 5.000.000 | Warnungen bei 80 % und 100 %; die Erfassung pausiert über 120 % bis zum nächsten Monat. Siehe [Tarife und Nutzung](/de/guide/plans-and-usage) |
| Ereignisse pro Sekunde, pro Projekt | 50 pro Sekunde, Spitzen von 500 | Antwort `429` mit `Retry-After`; die SDKs wiederholen |
| Ereignisse pro Sekunde, von einer Adresse an ein Projekt | 10 pro Sekunde, Spitzen von 200 | Antwort `429` mit `Retry-After`; die SDKs wiederholen |
| Unterschiedliche Ereignisnamen pro Projekt | 200 | Neue Namen über der Obergrenze werden abgelehnt und gemeldet |
| Länge des Schreibschlüssels | 64 Zeichen | Länger wird abgelehnt |
| Länge der anonymen ID | 64 Zeichen | Länger wird abgelehnt |
| Uhrabweichung | 7 Tage in beide Richtungen | Darüber hinaus wird das Ereignis abgelehnt, statt unter dem falschen Tag abgelegt zu werden |
| Tiefe der Warteschlange | 500 Ereignisse | Die ältesten werden zuerst verworfen |
| Länge eines erfassten Werts | 64 Zeichen | Vom SDK vor dem Senden gekürzt |
| Länge eines erfassten Pfads | 128 Zeichen | Vom SDK vor dem Senden gekürzt |
| Aufbewahrung der Rohereignisse | 90 Tage | Dann gelöscht. Tägliche Zusammenfassungen werden unbegrenzt aufbewahrt |
| Daten eines Kontos ohne Tarif | 60 Tage nach dem Ende der Testphase oder des Abonnements entfernt | Projekte und Schreibschlüssel bleiben. Siehe [Wenn eine Testphase endet](/de/guide/plans-and-usage#when-a-trial-ends) |

## Warum erfasste Werte begrenzt sind {#why-captured-values-are-bounded}

Die Eigenschaften, die das SDK für Sie erfasst, gehen vom selben Budget von 2.048 Byte ab wie Ihre
eigenen Eigenschaften. Ohne Grenze würde ein Link, den jemand mit fünf Kilobyte UTM versehen hat,
Ihr Ereignis über dieses Limit schieben, und es würde abgelehnt: Ihre Daten verloren für unsere
Bequemlichkeit. Mit den Längen oben passt alles Erfasste in die Hälfte des Budgets, und der Rest
gehört Ihnen.

Pfade bekommen die längere Grenze, weil das Abschneiden eines Pfads schlimmer ist als das Kürzen
eines Werts: Zwei verschiedene Seiten mit einem langen gemeinsamen Präfix würden in jedem Bericht
zu einer Zeile verschmelzen, während ein gekürztes Kampagnenlabel noch erkennbar es selbst ist.

## Ablehnungen gelten pro Ereignis, nicht pro Stapel {#rejections-are-per-event-not-per-batch}

Ein fehlerhaftes Ereignis kostet nicht die neunundneunzig, die mit ihm unterwegs waren. Der
Collector filtert sie heraus, nimmt den Rest an und meldet, was er verworfen hat und warum.

Nur ein fehlerhafter **Umschlag** (ein falscher Schreibschlüssel, ein fehlendes Feld client) lässt
die ganze Anfrage scheitern, weil sich in diesem Fall nichts darin irgendjemandem zuordnen lässt.

## Warum es die Obergrenze für unterschiedliche Namen gibt {#why-the-distinct-name-cap-exists}

Zweihundert ist großzügig für benannte Ereignisse und sofort einschränkend für erzeugte. Die
Grenze gibt es, um `saved_session_${id}` früh zu erkennen, bevor ein Projekt hunderttausend
Ereignisnamen hat, nach denen niemand gruppieren kann. Siehe
[Benennung](/de/guide/naming#the-distinct-name-limit).

## Warum das Fenster für Uhrabweichungen sieben Tage beträgt {#why-the-clock-skew-window-is-seven-days}

Weil eine dauerhafte Warteschlange bedeutet, dass Ereignisse planmäßig verspätet ankommen: ein
Laptop ohne Verbindung, ein angehaltener Service Worker, ein Gerät mit falscher Uhr. Sieben Tage
decken alle drei ab. Die Zusammenfassungen werden weit genug zurück neu berechnet, um alles
einzuschließen, was das Fenster zulässt, sodass ein verspätetes Ereignis trotzdem im richtigen Tag
landet, statt angenommen und nie gezählt zu werden.
