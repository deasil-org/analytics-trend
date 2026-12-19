---
description: "Was die Einstellung Speicherung eines Website-Projekts bewirkt: standardmäßig aus, nichts wird auf dem Gerät gespeichert; wann Sie sie einschalten und was das von Ihnen verlangt."
source: 69afc10d0ad5b979
---

# Wann Sie die Speicherung einschalten

Jedes Website-Projekt hat in seinen Einstellungen eine Einstellung namens Speicherung. Sie ist
aus, bis Sie sie einschalten. Diese Seite sagt, was sie tut, wann Sie sie einschalten und was das
von Ihnen verlangt.

## Was die Speicherung tut {#what-storage-does}

**Aus, die Voreinstellung: Auf dem Gerät des Besuchers wird nichts gespeichert.**

- Das Skript speichert nichts, sendet keine ID und braucht kein Einwilligungsbanner für die
  Analyse.
- AnalyticsTrend erkennt einen Besucher einen Tag lang, über einen Hash aus dem Geheimnis des
  Tages, dem Projekt, der IP-Adresse und dem User-Agent. Das Geheimnis wird gelöscht, wenn der Tag
  endet.
- Besucher, Seiten, Quellen, Kampagnen, Events, Ziele sowie Funnels und Pfade innerhalb eines
  Tages werden wie gewohnt gezählt.
- Bindung, neue und wiederkehrende Besucher sowie Funnels und Pfade über Mitternacht hinaus
  lassen diese Besucher aus und sagen das.

**An: eine zufällige ID im Browser des Besuchers.**

- Das Skript behält eine zufällige ID, `analyticstrend.anonymousId`, im lokalen Speicher des
  Browsers.
- AnalyticsTrend erkennt den Besucher von Tag zu Tag, bis er die Daten der Website löscht.
- Bindung, neue und wiederkehrende Besucher sowie Funnels und Pfade über mehrere Tage schließen
  ihn ein.
- Die ID zu speichern kann zuerst die Einwilligung des Besuchers erfordern (unten).

Das Einschalten hat zwei Schritte: Schalten Sie die Speicherung in den Einstellungen des Projekts
ein, und sagen Sie es dem Skript auf Ihrer Website. Am Script-Tag ist das `data-storage="on"`, mit
`init` ist es `storage: "on"`. Nur der genaue Wert `on` speichert eine ID: Jeder andere Wert oder
gar keiner speichert nichts. Beides braucht `@analyticstrend/web` 0.10.0 oder neuer. Die
Einrichtungsseite in AnalyticsTrend gibt das Tag mit dem Attribut, sobald die Speicherung an ist,
und die [Installationsanleitungen](/de/guide/install-web) zeigen es vollständig.

## Lassen Sie sie aus, wenn {#leave-it-off-when}

- Sie kein Einwilligungsbanner für die Analyse wollen;
- Besucher, Seiten, Quellen, Kampagnen, Events, Ziele und Funnels innerhalb eines Tages das sind,
  was Sie brauchen.

Das passt zu den meisten Marketing-Websites, Blogs, Dokumentationen und Websites, die Sie für
Kunden bauen.

## Schalten Sie sie ein, wenn {#turn-it-on-when}

Sie Bindung, neue und wiederkehrende Besucher oder Funnels und Pfade über mehrere Tage brauchen,
**und** Ihre Website Besucher bereits um Einwilligung bittet oder Ihre Besucher dort sind, wo das
Speichern einer Analyse-ID keine braucht. Web-Apps, bei denen sich Menschen immer wieder anmelden,
sind der übliche Fall.

## Was das Einschalten von Ihnen verlangt {#what-turning-it-on-asks-of-you}

1. **Einwilligung, wo das Gesetz sie verlangt.** In der EU, im EWR und im Vereinigten Königreich
   braucht alles, was auf dem Gerät eines Besuchers gespeichert wird und für das, worum er gebeten
   hat, nicht unbedingt nötig ist, zuerst seine Einwilligung: Artikel 5 Absatz 3 der
   ePrivacy-Richtlinie und Regulation 6 der britischen PECR. Analyse ist meist nicht unbedingt
   nötig; einige Aufsichtsbehörden nehmen Reichweitenmessung unter strengen Bedingungen aus.
   Anderswo prüfen Sie die Regeln am Ort Ihrer Besucher.
2. **Fragen Sie vor dem Speichern.** Geben Sie dem Skript `on` erst, wenn der Besucher zustimmt;
   siehe [um Einwilligung bitten](#asking-for-consent).
3. **Führen Sie sie in Ihrem Einwilligungstool und in der Speicherangabe Ihrer Website auf**,
   unter Statistik oder Analyse, obwohl sie kein Cookie ist: `analyticstrend.anonymousId`, eine
   zufällige ID im lokalen Speicher, bis der Besucher die Daten der Website löscht. Sie ist das
   Einzige, was das Skript speichert.
4. **Sagen Sie es in Ihrer Datenschutzerklärung:** AnalyticsTrend als Ihr Auftragsverarbeiter,
   was es erfasst, die gespeicherte ID und wie man sie löscht, und dass
   [Global Privacy Control](/de/reference/web-sdk#global-privacy-control) beachtet wird. Auf
   analyticstrend.com können Sie auf den
   [Auftragsverarbeitungsvertrag](https://analyticstrend.com/de/dpa) verweisen.
5. **Beachten Sie einen Widerruf.** Laden Sie das Skript ohne `on`, und es löscht die ID bei
   diesem Laden.

Dies ist keine Rechtsberatung: Fragen Sie jemanden, der das Recht am Ort Ihrer Besucher kennt.

## Um Einwilligung bitten {#asking-for-consent}

Schalten Sie die Speicherung im Projekt ein und geben Sie `on` nur den Besuchern, die zugestimmt
haben, beim Laden der Seite. Alle anderen werden trotzdem gezählt, ohne dass etwas gespeichert
wird.

Mit dem Script-Tag laden Sie es, sobald Ihr Einwilligungstool die Wahl des Besuchers kennt.
Nehmen Sie `src`, den `integrity`-Wert und Ihren Schreibschlüssel von der Einrichtungsseite Ihres
Projekts:

```html
<script>
    function loadAnalyticsTrend(agreed) {
        const script = document.createElement("script");
        script.src = "https://cdn.jsdelivr.net/npm/@analyticstrend/web@0.10.0/dist/script.js";
        script.integrity = "sha384-…";
        script.crossOrigin = "anonymous";
        script.dataset.writeKey = "wk_your_key_here";
        if (agreed) script.dataset.storage = "on";
        document.head.append(script);
    }
</script>
```

Mit dem Paket geben Sie die Wahl an `init`:

```js
import { init } from "@analyticstrend/web";

init({ writeKey: "wk_your_key_here", storage: agreed ? "on" : "off" });
```

- **Ein Besucher, der mitten auf einer Seite zustimmt,** wird ab dem nächsten Laden einer Seite
  gespeichert.
- **Ein Besucher, der widerruft,** wird ohne `on` geladen, und das Skript löscht die ID bei diesem
  Laden.
- **Bindung und neue und wiederkehrende Besucher** umfassen die Besucher, die zugestimmt haben.
  Die Berichte sagen, welchen Anteil der Besucher sie auslassen.

Dies ist keine Rechtsberatung: Fragen Sie jemanden, der das Recht am Ort Ihrer Besucher kennt.

## Mit ausgeschalteter Speicherung {#with-storage-off}

Es wird nichts gespeichert, aber Ihre Datenschutzerklärung sagt trotzdem, dass AnalyticsTrend
Besuche für Sie zählt und dass IP-Adresse und User-Agent jedes Besuchers für den Hash des Tages
und zur Bestimmung seiner Region verwendet und dann verworfen werden.
[Was es erfasst](/de/guide/what-is-analyticstrend) nennt den Rest.

Dies ist keine Rechtsberatung: Fragen Sie jemanden, der das Recht am Ort Ihrer Besucher kennt.

## Umschalten {#switching}

- **Der Verlauf bleibt, wie er war.** Nichts, was schon gezählt ist, ändert sich.
- **Von an zu aus:** Besucher von vorher lassen sich mit niemandem danach verbinden, daher wächst
  die Bindung ab diesem Tag nicht mehr. Das Skript löscht die alte ID beim nächsten Besuch aus
  dem Browser jedes Besuchers.
- **Von aus zu an:** Jeder Besucher beginnt als neu, da nichts gespeichert war, um ihn
  wiederzuerkennen.

Die Einstellung bittet Sie vor der Änderung um Bestätigung und sagt, welcher dieser Fälle gilt.

Dies ist keine Rechtsberatung: Fragen Sie jemanden, der das Recht am Ort Ihrer Besucher kennt.
