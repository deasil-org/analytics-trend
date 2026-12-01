---
source: a8d02e8e3e71c25f
---

# Auf Webflow installieren

Webflow führt eigenen Code nur mit einem kostenpflichtigen Website-Tarif oder einem
kostenpflichtigen Workspace-Tarif aus, über die App wie von Hand. Mit einem kostenlosen Tarif funktioniert keiner der beiden Wege.
Sie brauchen den Schreibschlüssel Ihres Projekts, von seiner Einrichtungsseite in AnalyticsTrend.

## Installieren {#install}

**Mit der AnalyticsTrend-App.** Öffnen Sie in Webflow das Panel **Apps**, suchen Sie
AnalyticsTrend im Marketplace und installieren Sie die App. Wählen Sie die Website, der Sie sie
hinzufügen, und erlauben Sie den Zugriff. Webflow schickt Sie dann zu AnalyticsTrend:

1. Fügen Sie Ihren Schreibschlüssel ein und wählen Sie **Jeder Seite hinzufügen**. Das Skript
   kommt in den Head jeder Seite der Website.
2. Veröffentlichen Sie Ihre Website. Eigener Code läuft nur auf der veröffentlichten Website, und
   die App veröffentlicht nie für Sie, sodass nichts anderes aus Ihren Entwürfen online geht.

AnalyticsTrend braucht dafür kein Konto. Der Zugriff, den Webflow der App gibt, wird nur
aufbewahrt, bis das Skript hinzugefügt ist, und höchstens eine Stunde, dann gelöscht. Deshalb
beginnt ein späteres Ändern oder Entfernen des Skripts wieder bei der App.

**Von Hand.** Findet der Marketplace die App nicht, gehen Sie zu **Site settings → Custom code**,
fügen Sie dies mit Ihrem eigenen Schlüssel in **Head code** ein, speichern und veröffentlichen
Sie:

```html
<script
  src="https://cdn.jsdelivr.net/npm/@analyticstrend/web@0.9.0/dist/script.js"
  integrity="sha384-IHJD1pTVx0egmy3kUmvYCynQK4QwU/095nmWv4UZrnroN07OF0hnlRNk2ITpEE74"
  crossorigin="anonymous"
  data-write-key="wk_your_key_here"
  defer
></script>
```

Die Einrichtungsseite Ihres Projekts gibt dasselbe Tag mit bereits eingetragenem Schlüssel. Was
das Laden von jsDelivr bedeutet und wie Sie die Datei selbst hosten, steht in der
[Anleitung für Websites](/de/guide/install-web#without-a-build-step).

## Link-Klicks und Downloads zählen {#count-link-clicks-and-downloads}

Auf der Seite der App, unter dem Schlüssel, ist **Klicks auf Links zu anderen Websites und
Datei-Downloads zählen** ausgeschaltet, bis Sie es ankreuzen. Es sendet `outbound_click` mit dem
Namen der anderen Website und `file_download` mit dem Namen der Datei; siehe
[Link-Ereignisse](/de/reference/web-sdk#link-events), und erwähnen Sie es dort, wo Ihre Website
beschreibt, was sie misst. Um es später ein- oder auszuschalten, öffnen Sie die App erneut,
wählen **Ändern**, setzen oder entfernen das Häkchen, fügen hinzu und veröffentlichen.

Ein von Hand hinzugefügtes Tag schaltet sie mit `data-outbound-links="true"` und
`data-file-downloads="true"` ein.

## Sich selbst ausnehmen {#leave-yourself-out}

Der Designer und seine Vorschau führen keinen eigenen Code aus, Ihre Arbeit daran wird also nie
gezählt. Ihre `webflow.io`-Adresse führt ihn nach dem Veröffentlichen aus: Um sie auszunehmen,
tragen Sie im Projekt nur Ihre eigene Domain ein; siehe
[Festlegen, welche Websites Ereignisse senden dürfen](/de/guide/projects#limit-which-sites-can-send-events).

Ein Browser, der Global Privacy Control sendet, wird ebenfalls nie gezählt; siehe
[die Option](/de/reference/web-sdk#global-privacy-control).

## Ein Ereignis senden {#send-an-event}

Das Skript gibt jeder Seite `window.analyticsTrend`. Um einen Klick auf einen Button zu zählen,
geben Sie dem Button in seinen **Element settings** eine ID, etwa `signup-button`, und fügen Sie
dies dem Code **Before `</body>` tag** in den Seiteneinstellungen hinzu:

```html
<script>
  document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("signup-button")?.addEventListener("click", () => {
      window.analyticsTrend?.track("signup_click");
    });
  });
</script>
```

Legen Sie dann ein [Ziel](/de/guide/goals) für `signup_click` an. Ereignisnamen sind
kleingeschriebene Wörter, verbunden durch Unterstriche; siehe [Benennung](/de/guide/naming).

## Prüfen, ob es funktioniert {#check-it-works}

Öffnen Sie Ihre veröffentlichte Website in einem privaten Fenster, dann die Einrichtungsseite
Ihres Projekts in AnalyticsTrend: Sobald der Seitenaufruf ankommt, zeigt der Installationsschritt,
dass Ereignisse eintreffen. Bevor die Website veröffentlicht ist, kommt nichts an.

## Aktualisieren {#update}

Um den Schlüssel zu ändern oder das Skript auf die aktuelle Version zu bringen, öffnen Sie die
AnalyticsTrend-App erneut im Panel **Apps** Ihrer Website und erlauben Sie den Zugriff. Die Seite
zeigt den Schlüssel, den das Skript trägt, mit **Ändern** und **Entfernen**. Wählen Sie
**Ändern**, fügen Sie den Schlüssel ein und hinzu, dann veröffentlichen Sie.

Ein von Hand hinzugefügtes Tag aktualisieren Sie, indem Sie es durch das aus der
[Anleitung für Websites](/de/guide/install-web#without-a-build-step) ersetzen und veröffentlichen.

## Entfernen {#remove}

Öffnen Sie die AnalyticsTrend-App erneut im Panel **Apps** Ihrer Website, erlauben Sie den Zugriff
und wählen Sie **Entfernen**, dann veröffentlichen Sie. Ihr übriger eigener Code bleibt, wie er
ist.

Tun Sie das, bevor Sie die App in Webflow deinstallieren, damit das Skript nicht ohne sie in Ihren
Seiten bleibt. Ein von Hand hinzugefügtes Tag entfernen Sie, indem Sie es aus **Head code** löschen
und veröffentlichen.
