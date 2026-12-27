---
description: Was die Berichte Übersicht, Seiten, Quellen, Verweise, Ereignisse, Ziele, Funnels, Standorte, Geräte und Bindung zeigen, wie Sie einen Zeitraum wählen und sie filtern und wie sie zählen.
source: d5f655915a3ee15e
---

# Ihre Berichte lesen

Eine Website hat zehn Berichte: Übersicht, Seiten, Quellen, Verweise, Ereignisse, Ziele, Funnels,
Standorte, Geräte und Bindung. Eine Erweiterung hat die sieben davon, die auf sie zutreffen, ohne
Seiten, Quellen und Verweise. Apps und Erweiterungen haben außerdem
[Versionen](/de/guide/versions), ebenso eine Website, sobald sie eine Version sendet. Alle zeigen
denselben Zeitraum und dieselben Filter, oben auf der Seite gewählt, und sie bleiben gewählt,
wenn Sie von einem Bericht zum nächsten wechseln.

Die Berichte einer Website zählen **Besucher** und die einer Erweiterung **Nutzer**. So oder so
ist einer ein Browser. Eine Erweiterung, oder eine Website mit eingeschalteter
[Speicherung](/de/guide/storage), erkennt ihn an der zufälligen Kennung, die das SDK im Speicher
dieses Browsers hält, und wer seine Website-Daten löscht, fängt als jemand Neues wieder an. Eine
Website mit ausgeschalteter Speicherung, der Voreinstellung, erkennt ihn nur einen Tag lang: Ein
Besucher, der am nächsten Tag wiederkommt, zählt erneut und gilt nie als neu. Dieselbe Person
auf einem Laptop und einem Smartphone zählt doppelt. Das ist der Preis dafür, niemanden zu
identifizieren.

## Einen Zeitraum wählen {#choosing-a-range}

Wählen Sie **7 Tage**, **30 Tage**, **90 Tage**, **12 Monate** oder **Gesamter Zeitraum**, oder
**Benutzerdefiniert…**, um den ersten und letzten Tag in einem Kalender zu wählen. Eine Vorgabe
meint immer die Tage, die heute enden, sodass ein gespeichertes „30 Tage“ im nächsten Monat
weiterhin die letzten 30 Tage zeigt; ein benutzerdefinierter Zeitraum ist fest. Die Tage sind
UTC-Tage, und heute zählt so, wie er bisher aussieht.

Jede vergleichbare Zahl zeigt ihre Veränderung gegenüber dem gleich langen Zeitraum direkt davor:
den vorherigen 30 Tagen bei einem Zeitraum von 30 Tagen. Gesamter Zeitraum hat nichts davor und
zeigt daher keine Veränderung.

Diagramme zeigen einen Zeitraum bis 90 Tage nach Tagen, bis zu einem Jahr nach Wochen (eine Woche
beginnt am Montag) und alles Längere nach Monaten. Eine Woche oder ein Monat, den der Zeitraum
anschneidet, ist als **unvollständig** markiert, damit er nicht wie ein Rückgang aussieht. Jede
Woche und jeder Monat zählt jeden Besucher darin einmal, nicht einmal pro Tag.

## Filtern {#filtering}

Klicken Sie in einem beliebigen Bericht auf ein Land, eine Region, einen Browser, ein
Betriebssystem, einen Gerätetyp, einen Kanal, eine Quelle, ein Medium, eine Kampagne, einen
Inhalt, einen Begriff, eine Einstiegsseite oder eine verweisende Website, um jeden Bericht darauf
einzugrenzen. Der Filter erscheint als Chip oben auf der Seite; sein **×** entfernt ihn, und
**Filter entfernen** entfernt alle. Filter lassen sich kombinieren: Kanada und Chrome zeigt
Besucher, die am selben Tag in Kanada mit Chrome unterwegs waren. Jede Filterart hat nur einen
Wert, sodass ein Klick auf ein anderes Land das erste ersetzt. Eine Region ist immer eine Region
des gefilterten Landes, weil sich Regionsnamen zwischen Ländern wiederholen.

Die Adresse in Ihrem Browser enthält Zeitraum und Filter, sodass ein gefilterter Bericht als
Lesezeichen gespeichert oder mit einem Mitglied Ihres Kontos geteilt werden kann. Für niemanden
sonst öffnet er sich.

Filter grenzen Besucherzahlen über jeden Zeitraum ein. Sie grenzen auch **Ereigniszahlen** ein,
aber nur über die letzten 90 Tage, denn ein Filter betrifft den Besucher, und ein Ereignis lässt
sich seinem Besucher nur zuordnen, solange das Rohereignis aufbewahrt wird, also 90 Tage. Ein
gefilterter Zeitraum, der früher beginnt, zeigt jede Besucherzahl vollständig und sagt, ab
welchem Tag seine Ereigniszahlen zählen. Ohne Filter decken Ereigniszahlen jeden Zeitraum ab.

## Importierter Verlauf {#imported-history}

Eine Website, die ihren [Verlauf importiert](/de/guide/import) hat, aus Google Analytics,
Plausible oder Fathom, zeigt ihn in jedem Bericht: **Gesamter Zeitraum** und jeder Zeitraum
reichen bis zu ihrem ersten importierten Tag zurück, und importierte Tage sind in den Diagrammen
schattiert und beschriftet. Ihre Besucher sind addierte Tagessummen, über mehrere importierte
Tage ergeben sie also mehr als einzelne Besucher. Mit einem Filter bleiben importierte Tage weg,
weil sich importierte Summen nicht nach einer weiteren Dimension aufteilen lassen, und das
Diagramm sagt es.

## Übersicht {#overview}

Die wichtigsten Zahlen des Zeitraums: Besucher oder Nutzer, Ereignisse, neue Besucher
(Installationen bei einer Erweiterung) und wie viele am letzten Tag des Zeitraums aktiv waren.
Eine Erweiterung zeigt außerdem Deinstallationen, gezählt über die Deinstallationsseite, die das
SDK registriert. Eine Website zeigt außerdem ihre Besuche, ihre Absprungrate und die durchschnittliche
Besuchsdauer: siehe
[Besuche, Absprungrate und Besuchsdauer](#visits-bounce-rate-and-visit-duration).

Darunter folgen Besucher im Zeitverlauf, die häufigsten Ereignisse, die Länder, aus denen Besuche
kommen, die meistbesuchten Seiten einer Website, Browser, Betriebssysteme und Gerätetypen sowie die
neuesten Ereignisse. Jede Liste führt über ihren Link „Alle … ansehen“ (etwa **Alle Seiten
ansehen**) zum vollständigen Bericht. Die Übersicht aktualisiert sich jede Minute von selbst,
solange sie geöffnet ist.

## Seiten {#pages}

Die Seiten einer Website, in zwei Tabs:

- **Meistbesuchte Seiten**: die Aufrufe jeder Seite, ihre Veränderung gegenüber dem vorherigen
  Zeitraum und wie viele Besucher sie gesehen haben. Seitenaufrufe decken jeden Zeitraum ab. Wer
  welche Seite gesehen hat, wird nur so lange aufbewahrt wie die Rohereignisse, 90 Tage, sodass
  die Besucherspalte die letzten 90 Tage abdeckt und das sagt, wenn der Zeitraum länger ist. Unter
  einem Filter decken auch Seitenaufrufe die letzten 90 Tage ab.
- **Einstiegsseiten**: die Seite, auf der jeder Besucher ankam, mit Besuchern und neuen
  Besuchern. Der erste Seitenaufruf eines Besuchers am Tag ist seine Einstiegsseite, aufbewahrt wie
  seine Quelle, sodass dieser Tab jeden Zeitraum abdeckt. Klicken Sie auf eine Seite, um jeden
  Bericht auf die Besucher einzugrenzen, die dort ankamen.

Auf einer Single-Page-Website zählen Seitenaufrufe jede Seite nur, wenn das SDK es gesagt bekommt:
siehe [Single-Page-Anwendungen](/de/guide/install-web#single-page-applications).

## Bildschirme {#screens}

Die Bildschirme einer App, in zwei Tabs, wie Seiten bei einer Website:

- **Bildschirme**: die Aufrufe jedes Bildschirms, ihre Veränderung gegenüber dem vorherigen
  Zeitraum und wie viele Nutzer ihn gesehen haben, aus den `screen_view`-Ereignissen, die Ihre
  App sendet (siehe [Bildschirme](/de/guide/install-app#screens)). Bildschirmaufrufe decken jeden
  Zeitraum ab; die Nutzerspalte deckt die letzten 90 Tage ab, wie bei Meistbesuchte Seiten.
- **Erste Bildschirme**: der Bildschirm, mit dem der Tag jedes Nutzers begann, mit Nutzern und
  neuen Nutzern, über jeden Zeitraum. Wählen Sie ein Ziel, um zu sehen, wie viele, die auf einem
  Bildschirm begannen, es erreicht haben, und klicken Sie auf einen Bildschirm, um jeden Bericht
  auf die Nutzer einzugrenzen, die dort begannen.

## Quellen {#sources}

Woher Besucher kamen, bei Websites. Gruppieren Sie die Tabelle nach:

- **Kanal**: die Art der Quelle, etwa Organic Search, Paid Search, Social, Paid Social, Email,
  AI Assistants, Referral oder Direct. AI Assistants sind Besuche von Chat-Assistenten wie
  ChatGPT, Perplexity, Gemini oder Copilot, ob sie mit einem Verweis oder einem markierten Link
  ankommen. Eine auf YouTube angeklickte Anzeige zählt als Paid Social, wenn der Browser angibt,
  dass der Besuch von dort kommt; markieren Sie den Link der Anzeige, um sicherzugehen und die
  Kampagne zu benennen.
- **Quelle**: die Website oder das Netzwerk selbst, etwa Google oder ein bestimmtes Blog.
- **Medium**: das `utm_medium`, mit dem ein Link markiert wurde, etwa `email` oder `cpc`, so wie
  es geschrieben wurde.
- **Kampagne**: das `utm_campaign`, mit dem ein Link markiert wurde.
- **Inhalt**: das `utm_content`, das Links innerhalb einer Kampagne unterscheidet, etwa einen
  Button im Kopfbereich und einen Link in der Fußzeile.
- **Begriff**: das `utm_term`, meist ein bezahltes Keyword.

Jedes Tag wird so aufbewahrt, wie der Link es geschrieben hat, sodass `Email` und `email` zwei
Zeilen sind. Unter einem der Tags bedeutet **(not set)**, dass der Link dieses Tag nicht hatte.

Jede Zeile hat auch ihre Besuche, ihre Absprungrate und ihre Besuchsdauer: die Besuche, die auf
diesem Weg ankamen, nach der Quelle des Tages, an dem sie begannen.

Jeder Besucher hat eine Quelle pro Tag: die erste Quelle, die an diesem Tag gesehen wurde, mit
**(direct)** nur, wenn nichts Besseres ankam. **(not set)** bedeutet, dass das SDK nichts gesendet
hat, woran man sich halten könnte: ein SDK älter als 0.2.0 oder eines mit abgeschalteter Erfassung.

Wählen Sie ein **Ziel**, um zwei Spalten hinzuzufügen: seine Conversions und die Conversion-Rate,
also den Anteil der täglichen Besuche, die auf diesem Weg ankamen und in denen das Ziel erreicht
wurde. Das Diagramm darüber zeichnet dann diese Rate im Zeitverlauf für jede Zeile, oder ihre
Conversions. Verweise, Einstiegsseiten, Standorte, Geräte und Versionen bieten dieselbe Wahl.

Besucherzahlen sind live. Ereignissummen und Conversion-Raten werden stündlich gezählt, sodass die
neueste Stunde darin noch fehlen kann.

## Verweise {#referrals}

Die externen Websites, die Besucher geschickt haben, bei Websites: jede mit Namen und Adresse,
etwa Reddit · reddit.com, oder nur mit ihrer Adresse bei einer Website ohne bekannten Namen. Jede
zeigt ihre Besucher, neuen Besucher und Veränderung. Klicken Sie auf eine Website, um nach ihr zu
filtern, und die Seite zeigt dann die Seiten, auf denen ihre Besucher landeten.

Hier sind nur Besuche mit einer verweisenden Website. Eingetippte Besuche, Besuche über
Lesezeichen oder nur über einen markierten Link stehen unter Quellen.

## Besuche, Absprungrate und Besuchsdauer {#visits-bounce-rate-and-visit-duration}

Bei Websites: Die Übersicht zeigt die Zahlen des Zeitraums, und Quellen, Verweise und
Einstiegsseiten zeigen die jeder Zeile.

- **Ein Besuch** ist die Aktivität eines Besuchers, bis 30 Minuten lang nichts passiert, dieselbe
  Regel, die Pfade verwenden. Er gehört zu dem Tag, an dem er begann, und unter Einstiegsseiten zu
  der Seite, auf der er begann, sodass ein zweiter Besuch am selben Tag dort ebenfalls zählt.
- **Die Besuchsdauer** ist, wie lange seine Seiten sichtbar waren, so wie das Web-SDK es ab 0.6.0
  meldet (siehe [sichtbare Zeit](/de/reference/web-sdk#visible-time)). Ein Besuch aus einem älteren
  SDK oder mit abgeschaltetem Signal zählt von seinem ersten bis zu seinem letzten Ereignis, sodass
  ein Besuch mit einer Seite als 0 Sekunden zählt. Die angezeigte Zahl ist der Durchschnitt.
- **Ein Absprung** ist ein Besuch mit einem Seitenaufruf, sonst nichts, was Sie erfassen, und unter
  10 Sekunden Sichtbarkeit. Ein Besuch aus einem älteren SDK, der eine Seite sah, ist ein Absprung,
  wie lange er auch dauerte. **Die Absprungrate** ist der Anteil der Besuche, die abgesprungen
  sind; ein Rückgang wird als gut dargestellt.
- **Weniger als 5 Besuche** zeigt die Anzahl und einen Strich bei Absprungrate und Dauer, damit
  eine kleine Website nie jemanden herausgreifen kann.

Ohne Filter decken diese Zahlen jeden Zeitraum ab, seit Besuche gezählt werden, was ein längerer
Zeitraum nennt („Besuche werden gezählt seit …“). Unter einem Filter werden sie aus den
Rohereignissen gezählt, die 90 Tage aufbewahrt werden, und die Seite sagt, ab wann.

## Ereignisse {#events}

Die fünf aktivsten Ereignisse im Zeitverlauf, dann jeder Ereignisname, den das Projekt empfangen
hat, mit seiner Anzahl, seinem Anteil an der Summe und seiner Veränderung, und darunter die neuesten
Ereignisse, so wie sie ankamen. Das ist die Ansicht, die Sie nach der Installation als Erstes
prüfen sollten: Steht ein Ereignis nicht hier, ist es nicht angekommen.
[Ereignisse erfassen](/de/guide/events) zeigt, wie Sie Ihre eigenen senden, von einer Website oder
einer Erweiterung.

## Ziele {#goals}

Ein Ziel ist eine Handlung, auf die es ankommt: ein Ereignis wie `newsletter_signup`; ein Ereignis
mit einer Eigenschaft wie `affiliate_click`, bei dem `store` gleich `amazon` ist; oder, auf einer
Website, eine Seite wie `/thank-you` oder jede Seite darunter wie `/recipes/*`. Ein Projekt kann
bis zu 20 haben. Mitglieder mit Schreiben oder Admin legen sie auf dieser Seite fest.

Jedes Ziel zeigt seine **Conversions**, die Besuchertage, an denen es erreicht wurde, seine
**Abschlüsse**, jedes Mal, wenn es erreicht wurde, und seine **Conversion-Rate** über alle
Besuchertage, mit der Veränderung gegenüber dem vorherigen Zeitraum. Klicken Sie auf ein Ziel, um
zu sehen, welche Quellen, oder bei einer Erweiterung welche Orte, konvertieren.

Ein neues Ziel wird aus den letzten 90 Tagen an Ereignissen gezählt, und die Seite sagt „Die
letzten 90 Tage werden gezählt …“, bis das erledigt ist. Ändert man, was ein Ziel zählt, beginnt
sein Verlauf erneut ab den letzten 90 Tagen; Umbenennen tut das nicht.

[Ziele](/de/guide/goals) hat für jede Art ein durchgerechnetes Beispiel und zeigt, wie Sie ein Ziel
unter Quellen und den anderen Aufschlüsselungen lesen.

## Funnels {#funnels}

Ein Funnel sind zwei bis acht Ziele der Reihe nach, etwa ein Rezept öffnen und es dann speichern,
mit einem Fenster von 1 Stunde, 1 Tag oder 7 Tagen. Er zeigt, wie viele Besucher jeden Schritt nach
dem vorherigen erreicht haben, innerhalb des Fensters des ersten, und welcher Anteil von ihnen
weitergemacht hat.

Funnels zählen aus den Ereignissen der letzten 90 Tage, sodass ein längerer Zeitraum sagt, ab wann.
Ein Schritt, den weniger als 5 Besucher erreicht haben, erscheint als „weniger als 5“ und seine
Prozentwerte als Strich, damit eine kleine Website nie jemanden herausgreifen kann. Es werden nur
Summen gezeigt: nie wer.

[Funnels](/de/guide/funnels) zeigt Schritt für Schritt, wie Sie einen bauen, von seinen Zielen bis
zur Wahl seines Fensters.

## Pfade {#journeys}

Was Menschen nacheinander tun, als Besuche: vom Beginn jedes Besuchs an, nach einem Schritt, den
Sie wählen, oder davor, rückwärts gelesen. Jede Spalte ist ein Schritt, gezeichnet als Fluss, mit
seinen sechs häufigsten Seiten oder Ereignissen, Andere und wie viele Besuche dort endeten. Ein
Klick auf einen Schritt folgt den Besuchen, die durch ihn gingen. Ein Schritt oder ein Wechsel,
den weniger als 5 Besuche gemacht haben, wird nicht gezeigt, und Pfade zählen aus den letzten 90
Tagen an Ereignissen.

[Pfade](/de/guide/journeys) hat für jede Art, sie zu lesen, ein Beispiel.

## Exportieren {#exporting}

Jede Berichtstabelle hat darunter einen Link **CSV herunterladen**. Die Datei enthält jede Zeile,
die der Bericht hat, nicht nur die Seite mit 15 auf dem Bildschirm, mit denselben Spalten, für
denselben Zeitraum, dieselben Filter, dasselbe Ziel und denselben Tab. Ihre ersten Zeilen sagen,
wovon sie ist. Zahlen werden als Zahlen geschrieben, sodass eine Conversion-Rate von 12 % `0.12`
ist, und ein Funnel-Schritt, den weniger als 5 Besucher erreicht haben, „fewer than 5“ bleibt.
Jeder, der einen Bericht lesen kann, kann ihn herunterladen.

Ein Admin kann außerdem die Rohereignisse herunterladen, unter **Einstellungen →
Rohereignisse exportieren**: jedes Ereignis der letzten 7, 30 oder 90 Tage, mit Zeit, Name,
Client, Land und Eigenschaften. Die Kennung jedes Besuchers ist durch ein Token ersetzt, das nur
innerhalb dieser einen Datei übereinstimmt, sodass zwei Exporte nicht verknüpft werden können und
kein Token auf einen Browser zurückgeführt werden kann.

## Von einem KI-Assistenten {#from-an-ai-assistant}

Dieselben Berichte kann ein KI-Assistent per MCP lesen, mit einem persönlichen Zugriffstoken, das
ein Admin erlaubt: die Summen, die diese Ansichten zeigen, nie Rohereignisse oder Kennungen, und
Funnel-Schritte unter 5 Besuchern zurückgehalten wie hier. Siehe
[einen KI-Assistenten verbinden](/de/guide/connect-ai).

## Standorte {#locations}

Länder, mit ihren Besuchern, ihrem Anteil und ihrer Veränderung. Klicken Sie auf ein Land, um danach
zu filtern, und die Seite zeigt dann die Bundesstaaten, Provinzen oder Territorien dieses Landes.
Regionen werden für die 21 Länder erfasst, die unter [Was es erfasst](./what-is-analyticstrend.md)
aufgeführt sind, wo die Standortdatenbank sie zuverlässig benennt; jedes andere Land zeigt nur seine
Summe. Besucher ohne erfasstes Land oder erfasste Region, weil sie von vor der Erfassung stammen,
ihr Browser den Standort nicht teilen wollte oder sie von einem Server gesendet wurden, werden in
einem Hinweis unter der Tabelle gezählt.

Über der Tabelle färbt eine Karte jedes Land nach seinen Besuchern, in bis zu fünf Stufen, die in
der Legende benannt sind und für jeden Zeitraum neu berechnet werden, damit eine kleine wie eine
große Website alle Farbtöne nutzt. Klicken Sie auf ein Land, oder gehen Sie mit den Pfeiltasten
dorthin und drücken Sie die Eingabetaste, um danach zu filtern; die Karte zeigt dann die Regionen
dieses Landes, und **← Welt** geht zurück. Länder, die im Weltmaßstab zu klein zum Zeichnen sind,
etwa Singapur, stehen trotzdem in der Tabelle, und die Karte sagt, wie viele es sind. Ihre Formen
stammen von [Natural Earth](https://www.naturalearthdata.com/), das gemeinfrei ist, und werden von
AnalyticsTrend ausgeliefert: Die Karte stellt an niemand anderen eine Anfrage.

Der Tab **Sprachen** listet die Sprachen, in denen die Browser Ihrer Besucher Seiten anfordern,
mit Namen, etwa Portugiesisch, mit ihren Besuchern, ihrem Anteil und ihrer Veränderung. Filter
gelten über beide Tabs hinweg, und so beantworten sie einander: Filtern Sie nach einem Land, und
der Tab Sprachen listet, was seine Besucher lesen; filtern Sie nach einer Sprache, und der Tab
Länder zeigt auf der Karte, wo sie gelesen wird. Sprachen werden seit dem 12. Oktober 2026
erfasst, und Besucher von davor, oder deren Browser keine gesendet hat, werden in einem Hinweis
unter der Tabelle gezählt. Die Conversions jedes Ziels werden auch nach Sprache aufgeschlüsselt.

## Geräte {#devices}

Browser, Betriebssysteme und Gerätetypen, jeweils ein eigener Bericht. Ein Browser, der auf Chrome
aufbaut, etwa Brave oder Edge, erscheint unter seinem eigenen Namen, wenn er sagt, welcher er ist.
Wer im Zeitraum zwei Browser benutzt hat, zählt unter beiden, sodass die Anteile zusammen etwas
über 100 % ergeben können. Besucher von vor der Erfassung der Geräte und Ereignisse, die von einem
Server gesendet wurden, haben keine und werden im Hinweis unter der Tabelle gezählt.

## Versionen {#versions}

Welche Versionen Menschen nutzen, wie schnell sich ein neues Release durchsetzt, und jeder Bericht
für eine Version, um Releases zu vergleichen. Siehe [Versionen](/de/guide/versions).

## Bindung {#retention}

Von den Besuchern oder Nutzern, die in einer bestimmten Woche zum ersten Mal gesehen wurden, wie
viele in jeder Woche danach wiederkamen. Jede Zeile sind die Neuen einer Woche und jede Spalte die
Wochen seitdem. Ein Strich ist eine Woche, die noch nicht stattgefunden hat. Bindung braucht
mindestens eine volle Woche Aktivität, bevor es etwas zu vergleichen gibt.

Filter gelten hier, sodass sich Bindung für ein Land oder einen Browser lesen lässt. Der Zeitraum
nicht: Kohorten werden nach der Woche des ersten Besuchs jedes Besuchers gezählt.
