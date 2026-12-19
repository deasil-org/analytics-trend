---
description: "AnalyticsTrend mit dem Google Tag Manager einbauen: die Tag-Vorlage aus der Galerie hinzufügen, Seitenaufrufe zählen und Ereignisse wie Anmeldungen senden."
source: e4dc1f266b0f907b
---

# Mit Google Tag Manager installieren

Die Tag-Vorlage von AnalyticsTrend fügt AnalyticsTrend jeder Seite hinzu, auf der Ihr Tag-Manager-
Container eingebunden ist. Ein Tag zählt Seitenaufrufe, Navigation in Single-Page-Apps
eingeschlossen; ein weiteres sendet ein Ereignis, etwa eine Registrierung. Sie brauchen den
Schreibschlüssel Ihres Projekts, von seiner Einrichtungsseite in AnalyticsTrend.

## Installieren {#install}

**Aus der Galerie.** Gehen Sie in Tag Manager zu **Vorlagen → Tag-Vorlagen → Galerie
durchsuchen**, suchen Sie in der Community Template Gallery nach AnalyticsTrend und wählen Sie
**Zum Arbeitsbereich hinzufügen**.

**Von Hand.** Findet die Galerie sie nicht, laden Sie
[template.tpl](https://github.com/deasil-org/analytics-trend-gtm/blob/main/template.tpl) aus ihrem
[Repository](https://github.com/deasil-org/analytics-trend-gtm) herunter. Gehen Sie in Tag Manager
zu **Vorlagen → Tag-Vorlagen → Neu**, öffnen Sie das Menü **⋮**, wählen Sie **Importieren**, die
Datei und speichern Sie.

Fügen Sie dann das Tag hinzu, das Seitenaufrufe zählt:

1. Gehen Sie zu **Tags → Neu**, wählen Sie **Tag-Konfiguration** und dann **AnalyticsTrend**.
2. Lassen Sie **What this tag does** auf **Count page views** und fügen Sie Ihren
   Schreibschlüssel ein.
3. Setzen Sie den Trigger auf **Initialisierung – Alle Seiten**. Lösen Sie es einmal pro Seite
   aus: Das Skript zählt jede Seite, zu der der Besucher wechselt, selbst, also braucht es keinen
   Trigger für Verlaufsänderungen.
4. Speichern Sie und **Senden** Sie den Container, um ihn zu veröffentlichen.

**Count clicks on links to other sites** und **Count file downloads** sind aus, bis Sie sie
einschalten. Sie senden `outbound_click` mit dem Namen der anderen Website und `file_download` mit
dem Namen der Datei; siehe [Link-Ereignisse](/de/reference/web-sdk#link-events), und erwähnen Sie
es dort, wo Ihre Website beschreibt, was sie misst. Die Vorlage ist auf Englisch, wie alle
Tag-Manager-Vorlagen.

Die Vorlage lädt das Skript von jsDelivr, in einer festen Version, und Tag Manager erlaubt ihr
keine andere Adresse. Tag Manager kann einem Skript, das es lädt, keine Attribute geben, deshalb
übergibt die Vorlage dem Skript seine Optionen über eine globale Variable der Seite; siehe
[Optionen aus einer globalen Variablen](/de/reference/web-sdk#options-from-a-page-global).

### Einwilligung {#consent}

AnalyticsTrend setzt keine Cookies und lässt Browser aus, die Global Privacy Control senden,
deshalb verlangt die Vorlage keine eigene Einwilligung. Wartet Ihre Website vor jeder Messung auf
eine Einwilligung, öffnen Sie im Tag **Erweiterte Einstellungen → Einwilligungseinstellungen**
(Consent Settings), wählen Sie **Zusätzliche Einwilligung zum Auslösen des Tags erforderlich**
und fügen Sie `analytics_storage` hinzu. Beide Tags warten dann darauf.

## Sich selbst ausnehmen {#leave-yourself-out}

Ein Browser, der Global Privacy Control sendet, wird nie gezählt; siehe
[die Option](/de/reference/web-sdk#global-privacy-control). Um auch eine Test- oder
Staging-Website auszunehmen, geben Sie dem Tag eine Ausnahme: einen Trigger auf **Page
Hostname**, der zu ihr passt. Oder tragen Sie im Projekt nur Ihre echte Domain ein; siehe
[Festlegen, welche Websites Ereignisse senden dürfen](/de/guide/projects#limit-which-sites-can-send-events).

## Ein Ereignis senden {#send-an-event}

Fügen Sie ein zweites AnalyticsTrend-Tag hinzu und setzen Sie **What this tag does** auf **Send an
event**:

1. Geben Sie ihm einen **Event name**, etwa `signup`: kleingeschriebene Wörter, verbunden durch
   Unterstriche; siehe [Benennung](/de/guide/naming).
2. Fügen Sie bei Bedarf **Event properties** hinzu, etwa `plan` mit `free`. Tragen Sie dort nie
   den Namen einer Person, ihre E-Mail-Adresse oder sonst etwas ein, das sie identifiziert.
3. Setzen Sie seinen Trigger auf das, was Sie zählen möchten, etwa einen Trigger **Formularsendung**
   oder ein **Benutzerdefiniertes Ereignis**, das Ihre Website in die Datenschicht schreibt.

Ein Ereignis, das ausgelöst wird, bevor das Seitenaufruf-Tag das Skript geladen hat, wartet
darauf, die Reihenfolge der Tags spielt also keine Rolle. Legen Sie dann ein
[Ziel](/de/guide/goals) für das Ereignis an.

## Prüfen, ob es funktioniert {#check-it-works}

Wählen Sie in Tag Manager **Vorschau** und öffnen Sie Ihre Website: Das AnalyticsTrend-Tag
erscheint unter **Ausgelöste Tags**. Öffnen Sie dann die Einrichtungsseite Ihres Projekts in
AnalyticsTrend: Sobald der Seitenaufruf ankommt, zeigt der Installationsschritt, dass Ereignisse
eintreffen. Besuche in der Vorschau werden wie alle anderen gezählt.

## Aktualisieren {#update}

Hat die Galerie eine neuere Version, markiert **Vorlagen** AnalyticsTrend mit einem Update. Öffnen
Sie es, prüfen Sie die Änderung und übernehmen Sie sie, dann **Senden** Sie den Container. Eine von
Hand importierte Vorlage aktualisieren Sie, indem Sie die neuere `template.tpl` darüber
importieren.

## Entfernen {#remove}

Löschen Sie die AnalyticsTrend-Tags unter **Tags**, dann die Vorlage unter **Vorlagen**, und
**Senden** Sie den Container. In Ihren Seiten bleibt nichts zurück.
