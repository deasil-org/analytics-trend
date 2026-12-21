---
description: "AnalyticsTrend mit dem Plugin in WordPress einbauen: Das Script lädt von Ihrer eigenen Website, setzt keine Cookies und zählt jede öffentliche Seite."
source: f49109eb83070557
---

# Auf WordPress installieren

Das AnalyticsTrend-Plugin fügt das Skript jeder öffentlichen Seite Ihrer WordPress-Website hinzu.
Das Skript steckt im Plugin und lädt von Ihrer eigenen Website, sodass die Browser Ihrer Besucher
nichts von anderen abrufen, und es setzt keine Cookies. Sie brauchen den Schreibschlüssel Ihres
Projekts, von seiner Einrichtungsseite in AnalyticsTrend.

## Installieren {#install}

**Aus dem Plugin-Verzeichnis.** Gehen Sie in WordPress zu **Plugins → Neues Plugin hinzufügen**,
suchen Sie nach AnalyticsTrend und wählen Sie **Jetzt installieren** und **Aktivieren**. WordPress
sucht im [Plugin-Verzeichnis von WordPress.org](https://wordpress.org/plugins/).

**Von Hand.** Findet die Suche es nicht, laden Sie das Zip des Plugins aus der
[neuesten Version](https://github.com/deasil-org/analytics-trend-integrations/releases/latest)
auf GitHub herunter. Gehen Sie in WordPress zu **Plugins → Neues Plugin hinzufügen → Plugin
hochladen**, wählen Sie die Datei und dann **Jetzt installieren** und **Aktivieren**.

Gehen Sie danach zu **Einstellungen → AnalyticsTrend**, fügen Sie Ihren Schreibschlüssel ein und
speichern Sie. Solange kein Schlüssel gespeichert ist, gibt das Plugin nichts aus.

Dieselbe Seite bietet noch eine Wahl: **Klicks auf Links zu anderen Websites und Datei-Downloads
zählen**, aus, bis Sie es einschalten. Es sendet `outbound_click` mit dem Namen der anderen
Website und `file_download` mit dem Namen der Datei; siehe
[Link-Ereignisse](/de/reference/web-sdk#link-events), und erwähnen Sie es dort, wo Ihre Website
beschreibt, was sie misst.

## Sich selbst ausnehmen {#leave-yourself-out}

**Angemeldete Administratoren und Redakteure nicht zählen** ist von Anfang an eingeschaltet,
sodass Ihre eigenen Besuche, während Sie bei WordPress angemeldet sind, nicht gezählt werden.
Deshalb prüfen Sie auch in einem privaten Fenster.

Ein Browser, der Global Privacy Control sendet, wird nie gezählt, angemeldet oder nicht; siehe
[die Option](/de/reference/web-sdk#global-privacy-control).

## Ein Ereignis senden {#send-an-event}

Das Skript gibt jeder Seite `window.analyticsTrend`. Um etwas zu zählen, das die Seite tut, etwa
das Absenden eines Newsletter-Formulars, fügen Sie dieser Seite einen Block **Individuelles HTML**
hinzu:

```html
<script>
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelector("#newsletter")?.addEventListener("submit", () => {
      window.analyticsTrend?.track("newsletter_join");
    });
  });
</script>
```

Geben Sie dem Formular die ID `newsletter` unter **Erweitert → HTML-Anker** seines Blocks, oder
passen Sie den Selektor an. Legen Sie dann ein [Ziel](/de/guide/goals) für `newsletter_join` an.
Ereignisnamen sind kleingeschriebene Wörter, verbunden durch Unterstriche; siehe
[Benennung](/de/guide/naming).

## Prüfen, ob es funktioniert {#check-it-works}

Öffnen Sie Ihre Website in einem privaten Fenster, dann die Einrichtungsseite Ihres Projekts in
AnalyticsTrend: Sobald der Seitenaufruf ankommt, zeigt der Installationsschritt, dass Ereignisse
eintreffen. Das Plugin kontaktiert AnalyticsTrend nie von Ihrem Server aus, deshalb prüfen Sie
hier.

Ein Cache- oder Optimierungs-Plugin, das Skripte zusammenfasst, kann das Tag stören. Kommt nichts
an, nehmen Sie das Skript von AnalyticsTrend darin aus.

## Aktualisieren {#update}

Jede Version des Plugins bringt das aktuelle Skript mit. Es aktualisiert sich wie jedes Plugin,
unter **Plugins** oder über die automatischen Aktualisierungen von WordPress. Eine von Hand
installierte Kopie aktualisiert sich genauso, sobald das Verzeichnis das Plugin führt; bis dahin
laden Sie das neuere Zip hoch und wählen **Aktuelle Version durch hochgeladene ersetzen**.

## Entfernen {#remove}

Gehen Sie zu **Plugins**, wählen Sie unter AnalyticsTrend **Deaktivieren** und dann **Löschen**.
Beim Löschen werden auch seine Einstellungen entfernt. In Ihren Seiten bleibt nichts zurück.

Das Plugin schlägt einen Absatz für Ihre Datenschutzerklärung im Leitfaden zur
Datenschutzerklärung von WordPress vor (**Einstellungen → Datenschutz**). Wenn Sie ihn verwendet
haben, nehmen Sie ihn auch aus Ihrer Erklärung.
