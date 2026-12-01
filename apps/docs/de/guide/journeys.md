---
description: Wie Sie lesen, was Besucher nacheinander tun, vom Beginn eines Besuchs, nach einem Schritt oder davor, gezeichnet als Fluss, mit einem Beispiel für jeden Fall.
source: 092b72f79235b7e1
---

# Pfade

Ein Pfad ist, was Menschen der Reihe nach tun: die Seite, auf der sie ankommen, die Seite danach,
das Ereignis danach. Wo ein [Funnel](/de/guide/funnels) fragt, wie viele die Schritte erreicht
haben, die Sie vorher benennen, zeigt die Seite **Pfade** die Schritte, die Menschen tatsächlich
gegangen sind, damit Sie die Wege finden, nach denen Sie nie gefragt hätten.

Pfade werden als Fluss gezeichnet. Jede Spalte ist ein Schritt, jeder Block eine Seite oder ein
Ereignis, so hoch wie die Besuche, die ihn erreicht haben, und die Bänder zwischen den Spalten
zeigen, wie viele vom einen zum nächsten gingen. Zeigen Sie auf einen Block oder ein Band, sehen
Sie seine Zahlen; eine Tabelle derselben Zahlen ist einen Klick entfernt, unter **Tabelle**, und
auf einem Smartphone stehen die Schritte untereinander.

## Besuche und Schritte {#visits-and-steps}

- **Ein Besuch** ist die Aktivität eines Besuchers, bis 30 Minuten lang nichts passiert. Der nächste
  Schritt danach beginnt einen neuen Besuch. Ein Besuch wird im Zeitraum über seinen ersten Schritt
  gezählt.
- **Ein Schritt** ist ein Seitenaufruf, benannt nach seinem Pfad wie `/pricing`, ein
  Bildschirmaufruf einer App, benannt nach seinem Bildschirm wie `Note editor`, oder jedes andere
  Ereignis, benannt nach seinem Ereignisnamen wie `signup`. Bei einer Erweiterung ist jeder Schritt
  ein Ereignis.
- **Wiederholungen werden zusammengefasst.** Eine Seite neu zu laden oder dasselbe Ereignis zweimal
  hintereinander zu senden, ist ein Schritt.
- **Nur Seiten** lässt auf einer Website die Ereignisse weg und zeigt nur Seiten. In einer App ist es
  **Nur Bildschirme**, das nur Bildschirme zeigt.

Jede Spalte zeigt ihre sechs häufigsten Schritte und **Andere** für den Rest und sagt, wie viele
Besuche dort endeten.

## Vom Einstieg {#from-entry}

Der erste Schritt jedes Besuchs, dann die vier danach. Das beantwortet, wie Menschen ankommen und
wohin sie als Nächstes gehen.

Eine Rezeptseite sieht, dass die meisten Besuche auf `/` beginnen und ein Drittel davon zu
`/recipes/lemon-pasta` weitergeht, während Besuche, die auf `/blog/knife-skills` beginnen, meist
dort enden. Der Blogartikel bringt Menschen herein und schickt wenige irgendwohin weiter.

## Nach einem Schritt {#after-a-step}

Wählen Sie einen Schritt oder ein [Ziel](/de/guide/goals) und sehen Sie, was Besuche getan haben,
nachdem sie ihn zum ersten Mal erreicht hatten. Das beantwortet, was Menschen als Nächstes tun.

Eine Website wählt `/pricing`. Die nächste Spalte zeigt `/signup` für einige,
`/docs/guide/install-web` für andere und viele, die bei den Preisen enden. Ist die Spalte der
Dokumentation groß, wollen Menschen wissen, wie es funktioniert, bevor sie sich registrieren.

Eine Erweiterung wählt `popup_opened`. Die nächste Spalte zeigt `settings_opened` und
`export_started` und wie viele das Popup geschlossen haben, ohne etwas zu tun, Schritt für Schritt.

## Vor einem Schritt {#before-a-step}

Wählen Sie einen Schritt oder ein Ziel und sehen Sie die Schritte, die dazu führten, dass ein Besuch
ihn zum ersten Mal erreichte, rückwärts gelesen: Die letzte Spalte ist Ihr Schritt, die davor das,
was direkt davor kam, und so weiter. Das beantwortet, was dorthin führt.

Eine Website wählt ihr Ziel **Registriert**. Die Spalten davor zeigen, welche Seiten Menschen auf
dem Weg gelesen haben, etwa `/pricing` und dann `/signup`, oder einen Artikel, dann die Startseite,
dann die Registrierung.

## Den Fluss lesen {#reading-the-flow}

Jede Spalte ist ein Schritt. Ein Schritt zeigt seinen Anteil am Start: an den Besuchen der ersten
Spalte (der letzten, rückwärts gelesen). **Abbruch** in einer Spalte sind die Besuche, die nicht über
den vorherigen Schritt hinauskamen; rückwärts gelesen sind **Kein früherer Schritt** die Besuche,
die dort begannen. **Andere** ist jeder Schritt jenseits der gezeigten Zeilen.

- **Balken oder Karten:** zwei Arten, denselben Pfad zu zeichnen. Balken zeigen den Fluss am
  deutlichsten; Karten geben dem Namen jedes Schritts mehr Platz. Die Wahl wird im Link
  gespeichert, sodass ein geteilter Link dieselbe Ansicht öffnet.
- **Wählen Sie einen Schritt aus**, um seinem Weg zu folgen: Der Weg bleibt kräftig, alles andere
  verblasst, und die Spalten danach (davor, rückwärts gelesen) zählen nur die Besuche, die durch ihn
  gingen. Wählen Sie einen Schritt in der nächsten Spalte, um weiterzugehen; **Auswahl aufheben**
  fängt neu an. Zeigen Sie auf einen Schritt, sehen Sie seinen Weg, ohne ihn auszuwählen.
- **+** fügt am äußeren Ende einen Schritt hinzu, bis 8; **−** entfernt den äußeren Schritt, bis 3.
- **Zeilen pro Schritt** zeigt 3 bis 10 Schritte in jeder Spalte vor Andere.
- **Ereignisse ausblenden** nimmt einen Schritt aus jedem Besuch heraus, sodass der Schritt danach
  aufrückt. Nützlich für ein Ereignis, das zwischen jeder Seite feuert, etwa ein Scrollen oder ein
  Heartbeat. Der Schritt, mit dem ein Pfad beginnt oder endet, kann nicht ausgeblendet werden.

## Was nicht gezeigt wird {#what-is-not-shown}

Ein Schritt, ein Band, Andere oder ein Abbruch, den weniger als 5 Besuche erreicht haben, wird nicht
gezeigt, in keiner Tiefe und bei keinem ausgeblendeten Schritt, damit auf einer kleinen Website
niemand herausgegriffen werden kann. Ein Schritt unter 5 wird unter Andere gezählt; ein Band unter 5
wird im Band zu Andere gezählt. Pfade werden aus den Rohereignissen gezählt, die 90 Tage aufbewahrt
werden, sodass ein längerer Zeitraum seine letzten 90 Tage zählt und das sagt.

Pfade kann auch ein KI-Assistent abfragen, als `get_journeys`: siehe die
[MCP-Werkzeuge](/de/reference/mcp-tools).
