---
description: Ein Projekt anlegen, wofür sein Schreibschlüssel da ist, ihn erneuern und ein Projekt löschen.
source: 7e13a3988c418966
---

# Projekte und Schreibschlüssel

Ein Projekt ist eine Website, eine Browsererweiterung oder eine App: eine mobile, Desktop-,
Server- oder Spiele-App, die Ereignisse per HTTP sendet. Jedes hat seinen eigenen
Schreibschlüssel, seine eigenen Berichte und seine eigenen Grenzen. Eine Erweiterung und die
Website, die sie verkauft, sind zwei Projekte, meist im selben Konto.

## Ein Projekt anlegen {#creating-a-project}

Wählen Sie unter **Projekte** die Option **Neues Projekt**, geben Sie ihm einen Namen und sagen
Sie, ob es eine Website, eine Browsererweiterung oder eine App ist. Die Wahl entscheidet, welche
Worte die Berichte verwenden, Besucher bei einer Website und Nutzer bei den anderen, und ob
Installationen und Deinstallationen gezählt werden: bei einer Erweiterung und einer App schon.
Dafür ist die Rolle Schreiben nötig.

Das Projekt öffnet sich in seiner Ansicht **Einrichtung**, die den Schreibschlüssel und die
Installationsschritte für diese Art von Projekt zeigt. Bis das erste Ereignis eintrifft, verweist
die Übersicht Sie dorthin zurück.

## Der Schreibschlüssel {#the-write-key}

Der Schreibschlüssel, der mit `wk_` beginnt, ist die Art, wie das SDK sagt, zu welchem Projekt
ein Ereignis gehört. Er ist **absichtlich öffentlich**: Er wird in Ihrer Erweiterung oder Ihrer
Seite ausgeliefert, wo jeder ihn lesen kann. Er erlaubt einem Browser nur, Ereignisse an genau
dieses eine Projekt zu *senden*. Er kann nichts zurücklesen und öffnet nichts in Ihrem Konto.

Kopieren Sie ihn aus **Einrichtung** oder **Einstellungen** in das `init` des SDK. Siehe die
Installationsanleitungen für [Chrome](/de/guide/install-chrome), [Firefox](/de/guide/install-firefox),
[Websites](/de/guide/install-web) und [Apps](/de/guide/install-app).

## Produktion, Staging und Entwicklung {#production-staging-and-development}

Legen Sie ein Projekt pro Umgebung an: ein Produktionsprojekt und daneben ein Entwicklungs- (oder
Staging-)Projekt im selben Konto. Testklicks erreichen dann nie Ihre echten Zahlen, und jedes
Projekt behält seine eigenen Ziele und sein eigenes Kontingent an Ereignisnamen, sodass ein
Debug-Build, der Namen erfindet, das der Produktion nicht aufbrauchen kann. Wählen Sie den
Schreibschlüssel über die Build-Konfiguration, damit ein Release-Build nur an die Produktion
senden kann:

- **iOS und macOS:** eine `.xcconfig`-Datei je Konfiguration (`Debug.xcconfig`,
  `Release.xcconfig`), jede mit ihrem eigenen Schlüssel, gelesen über `Info.plist`:

  ```
  // Debug.xcconfig
  ANALYTICSTREND_WRITE_KEY = wk_your_development_key
  ```

  ```swift
  let writeKey = Bundle.main.object(forInfoDictionaryKey: "AnalyticsTrendWriteKey") as! String
  ```

  wobei `AnalyticsTrendWriteKey` in `Info.plist` auf `$(ANALYTICSTREND_WRITE_KEY)` gesetzt ist.
- **Android:** ein `buildConfigField` je Build-Typ, mit `buildFeatures { buildConfig = true }`:

  ```kotlin
  buildTypes {
      debug { buildConfigField("String", "ANALYTICSTREND_WRITE_KEY", "\"wk_your_development_key\"") }
      release { buildConfigField("String", "ANALYTICSTREND_WRITE_KEY", "\"wk_your_production_key\"") }
  }
  ```

  dann `BuildConfig.ANALYTICSTREND_WRITE_KEY`.
- **Erweiterungen, Websites und Tauri-Seiten, die mit Vite gebaut werden** (WXT und CRXJS bauen
  ebenfalls damit): `.env.development` und `.env.production` enthalten jeweils
  `VITE_ANALYTICSTREND_WRITE_KEY`, gelesen als `import.meta.env.VITE_ANALYTICSTREND_WRITE_KEY`.
  Plasmo macht dasselbe mit `PLASMO_PUBLIC_`-Variablen.

Ein Beta-Kanal ist etwas anderes: Das sind echte Nutzer auf einem noch kommenden Release, also
lassen Sie ihn in der Produktion und unterscheiden Sie ihn an seiner Version, etwa
`2.5.0-beta.1`. Siehe [Vorabversionen](/de/guide/versions#pre-releases).

## Einschränken, welche Websites Ereignisse senden dürfen {#limit-which-sites-can-send-events}

Weil der Schreibschlüssel öffentlich ist, kann jemand Ihr Snippet auf seine eigene Website
kopieren, und dessen Besucher zählen dann als Ihre. Jedes Projekt kann festlegen, wer ihm
Ereignisse senden darf. Öffnen Sie die **Einstellungen** des Projekts und füllen Sie
**Zugelassene Domains** aus.

- **Eine Website** listet Hostnamen, einen pro Zeile. `example.com` lässt diesen Host zu, auf
  jedem Port und über http oder https. `*.example.com` lässt seine Subdomains zu, nicht aber
  `example.com` selbst, also listen Sie beide, wenn Sie beide verwenden. `localhost` kann zum
  Testen aufgeführt werden.
- **Eine Erweiterung** listet ihre IDs: die 32 Buchstaben in ihrer Adresse im Chrome Web Store
  oder bei Edge Add-ons. Eine Erweiterung hat in jedem Store eine andere ID, also listen Sie
  beide.
- **Firefox und Safari** geben einer Erweiterung bei jeder Installation eine neue Adresse, sodass
  für sie keine ID aufgeführt werden kann. **Ereignisse von Firefox und Safari annehmen** ist
  standardmäßig an. Das lässt jede Firefox- oder Safari-Erweiterung herein, nicht nur Ihre.

Eine leere Liste nimmt Ereignisse von überall an, und so beginnt jedes Projekt. Ereignisse von
anderswo werden abgewiesen, und nichts davon wird gespeichert. Der Collector antwortet
`filtered: "origin"`, sodass das SDK es nicht erneut versucht.

Die Einstellungen zeigen außerdem, woher in den letzten 30 Tagen Ereignisse kamen, wie viele
angenommen und wie viele abgewiesen wurden, mit einem Button **Erlauben** neben jedem Eintrag.
Wenn Ereignisse von mehr als einer Domain ankommen oder abgewiesen werden, sagt die Übersicht das.

**Was es nicht kann.** Das verhindert, dass Ihr Snippet auf der Website eines anderen
wiederverwendet wird, und streuenden Traffic aus Kopien Ihrer Erweiterung. Es kann niemanden
aufhalten, der Ereignisse aus einem Skript sendet, denn ein Skript kann behaupten, von jeder
beliebigen Domain zu kommen.

**Von einem Server senden.** Eine Anfrage außerhalb eines Browsers trägt keine Origin. Sobald ein
Projekt eine Liste hat, werden solche Anfragen abgewiesen, also sollte ein Projekt, das auch
Ereignisse von einem Server empfängt, seine Liste leer lassen.

## Nach einer Deinstallation eine Seite öffnen {#after-an-uninstall}

Ein Erweiterungsprojekt kann Menschen irgendwohin schicken, wenn sie die Erweiterung entfernen: auf
eine Seite, die nach ihrer Meinung fragt, oder darauf, was sie stattdessen ausprobieren können.
Öffnen Sie die **Einstellungen** des Projekts und tragen Sie unter **Nach einer Deinstallation**
eine https-Adresse ein.

Der Deinstallationslink, den das SDK registriert, zeigt auf AnalyticsTrend. Wenn der Browser ihn
öffnet, zählt AnalyticsTrend die Deinstallation und leitet den Browser dann auf Ihre Seite weiter.
Ihre Seite erfährt nichts über die Person: keinen Schreibschlüssel, keine anonyme ID, keinen
Referrer. Hängen Sie eigene `utm_`-Parameter an die Adresse, wenn Sie diese Besuche in den
Berichten Ihrer Website sehen möchten.

Bleibt das Feld leer, öffnet der Browser wie bisher eine leere Seite. Eine Seite festzulegen ändert
nichts daran, wie Deinstallationen gezählt werden.

**Nur für Personen, die Nutzungsdaten erlauben.** Hat jemand die Statistik abgeschaltet oder
sendet der Browser Global Privacy Control, löscht das SDK den Deinstallationslink: Nichts wird
gezählt, und keine Seite öffnet sich.

## Den Schlüssel erneuern {#rotating-the-key}

Erneuern Sie den Schlüssel unter **Einstellungen**, wenn er benutzt wird, um Unsinn an Ihr
Projekt zu senden. Der neue Schlüssel funktioniert sofort, und **der alte wird sofort nicht mehr
angenommen**, sodass jede installierte Kopie, die noch den alten Schlüssel hat, verstummt, bis sie
aktualisiert ist. Bei einer Erweiterung heißt das: bis Ihre Nutzer ein Release mit dem neuen
Schlüssel installieren. Deshalb bittet die Ansicht Sie um eine Bestätigung.

Zum Erneuern ist die Rolle Schreiben nötig.

## Ein Projekt löschen {#deleting-a-project}

Unter **Einstellungen** kann ein Admin ein Projekt löschen, indem er seinen Namen eingibt. Seine
Ereignisse, seine täglichen Summen und sein Schreibschlüssel gehen mit. Das lässt sich nicht
rückgängig machen.

## Wie lange Daten aufbewahrt werden {#how-long-data-is-kept}

Einzelne Ereignisse werden 90 Tage aufbewahrt und dann gelöscht. Tägliche Summen und Zahlen
aktiver Nutzer werden unbegrenzt aufbewahrt, sodass der Verlauf der Berichte erhalten bleibt,
wenn die Details auslaufen. Die Seite zu den [Grenzen](/de/reference/limits) listet den Rest.
