---
description: "AnalyticsTrend über Code injection in eine Ghost-Website einbauen: das Script-Tag mit Ihrem Schreibschlüssel in den Site-Header einfügen und jede Seite zählen."
source: 608b10c28c89c22f
---

# Auf Ghost installieren

Ghost fügt das AnalyticsTrend-Tag über die Code-Injektion jeder Seite Ihrer Website hinzu. Sie
brauchen den Schreibschlüssel Ihres Projekts, von seiner Einrichtungsseite in AnalyticsTrend.

## Installieren {#install}

Gehen Sie in Ghost Admin zu **Settings → Code injection**, fügen Sie dies mit Ihrem eigenen
Schlüssel in **Site header** ein und speichern Sie:

```html
<script
  src="https://cdn.jsdelivr.net/npm/@analyticstrend/web@0.10.0/dist/script.js"
  integrity="sha384-5QS+miBy7721HtPI3ukijwJsNF84f2N+wFIS2TOgLSsV5l8d45RKicW1EHqDFp4i"
  crossorigin="anonymous"
  data-write-key="wk_your_key_here"
  defer
></script>
```

Die Einrichtungsseite Ihres Projekts gibt dasselbe Tag mit bereits eingetragenem Schlüssel. Es
zählt jede Seite, Beiträge wie Seiten. Was das Laden von jsDelivr bedeutet und wie Sie die Datei
selbst hosten, steht in der [Anleitung für Websites](/de/guide/install-web#without-a-build-step).

## Sich selbst ausnehmen {#leave-yourself-out}

Ghost Admin ist eine eigene App, die Arbeit darin wird also nie gezählt. Ihre eigenen Besuche der
Website schon, es sei denn, Ihr Browser sendet Global Privacy Control; siehe
[die Option](/de/reference/web-sdk#global-privacy-control). Eine Staging-Kopie der Website nehmen
Sie aus, indem Sie im Projekt nur Ihre echte Domain eintragen; siehe
[Festlegen, welche Websites Ereignisse senden dürfen](/de/guide/projects#limit-which-sites-can-send-events).

## Ein Ereignis senden {#send-an-event}

Wenn sich jemand als Mitglied registriert, schickt Ghost ihm einen Link per E-Mail, und sobald er
ihm folgt, bringt Ghost ihn mit `?action=signup&success=true` in der Adresse zurück auf Ihre
Website. Das geschieht bei der Registrierung über Portal wie über ein Registrierungsformular Ihres
Themes, es zählt also die Mitglieder, die wirklich beigetreten sind. Fügen Sie dies in
**Settings → Code injection** unter **Site footer** ein:

```html
<script>
  document.addEventListener("DOMContentLoaded", () => {
    const query = new URLSearchParams(location.search);
    if (query.get("action") === "signup" && query.get("success") === "true") {
      window.analyticsTrend?.track("member_signup");
    }
  });
</script>
```

Legen Sie dann ein [Ziel](/de/guide/goals) für `member_signup` an. Mitglieder, die sich erneut
anmelden, kommen mit `action=signin` zurück und werden also nicht als neue gezählt.

## Prüfen, ob es funktioniert {#check-it-works}

Öffnen Sie Ihre Website in einem privaten Fenster, dann die Einrichtungsseite Ihres Projekts in
AnalyticsTrend: Sobald der Seitenaufruf ankommt, zeigt der Installationsschritt, dass Ereignisse
eintreffen.

## Aktualisieren {#update}

Die Einrichtungsseite Ihres Projekts gibt immer das aktuelle Tag. Um darauf zu wechseln, ersetzen
Sie damit das Tag in **Site header** und speichern Sie.

## Entfernen {#remove}

Löschen Sie das Tag aus **Site header**, und das Registrierungsskript aus **Site footer**, falls Sie
es hinzugefügt haben, und speichern Sie. In Ihren Seiten bleibt nichts zurück.
