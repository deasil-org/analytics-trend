---
description: Ereignisse aus einer Mobil-, Desktop-, Server- oder Spiele-App über HTTP senden, ohne SDK, und was Sie in den Datenschutzformularen von App Store und Google Play angeben.
source: 18ecde0527135c30
---

# In einer App installieren

Eine Mobil-, Desktop-, Server- oder Spiele-App braucht kein SDK. Sie sendet ihre Ereignisse über
HTTP an den [Collector](/de/reference/collector-api), als einen JSON-Stapel, und sie landen in
denselben Berichten wie die einer Website oder Erweiterung. Jede Plattform unten hat ein
lauffähiges Beispiel, das dieselben vier Dinge tut, sodass sie sich Zeile für Zeile vergleichen
lassen: Es liest den Schreibschlüssel, behält eine zufällige anonyme ID, sendet seine Ereignisse
als einen Stapel und wiederholt ein fehlgeschlagenes Senden mit denselben Ereignis-IDs.

## 1. Ein App-Projekt anlegen {#_1-create-an-app-project}

Wählen Sie unter **Projekte** **Neues Projekt** und dann **Eine App**. Sein Bereich
**Einrichtung** zeigt den Schreibschlüssel und den Code für jede Sprache unten, mit dem Schlüssel
schon darin. Ein App-Projekt nimmt Anfragen von überall an, mit oder ohne `Origin`-Header: Sein
Schreibschlüssel ist sein Zugangsnachweis, und er kann nur
[schreiben](/de/guide/projects#the-write-key).

## 2. Einen Stapel senden {#_2-send-a-batch}

```json
{
  "writeKey": "wk_your_key_here",
  "client": "app",
  "clientVersion": "my-app-1.0.0",
  "appVersion": "2.4.0",
  "anonymousId": "5f0c6c0e-7f7e-4a51-9d0b-1f9f3c1b2a77",
  "os": "iOS",
  "deviceType": "mobile",
  "events": [
    { "id": "0b6f4c2e-7a1d-4f0e-9c8b-2d3e4f5a6b7c", "name": "app_opened", "ts": "2026-10-15T09:00:00.000Z" }
  ]
}
```

Senden Sie ihn per `POST` an `https://analyticstrend.com/v1/collect` mit `content-type: application/json`.

- **`client`** ist immer `"app"`.
- **`appVersion`** ist die Version Ihrer eigenen App, damit Sie Releases in
  [Versionen](/de/guide/versions) unterscheiden können.
- **`os`** und **`deviceType`** sagen, worauf die App läuft, weil der User-Agent einer nativen App
  keins von beiden nennt. `os` ist `"iOS"`, `"Android"`, `"macOS"`, `"Windows"`, `"Linux"` oder
  `"ChromeOS"`, und `deviceType` ist `"mobile"`, `"tablet"` oder `"desktop"`. Nie eine Version oder
  ein Modell. Ein Wert außerhalb dieser Listen wird weggelassen, nicht abgelehnt. Eine App in einer
  Webview, etwa eine Tauri-App, kann sie ebenfalls senden; der User-Agent der Webview wird zuerst
  verwendet.
- **Die `id` jedes Ereignisses** wird einmal erzeugt, wenn das Ereignis passiert. Wiederholen Sie
  einen Netzwerkfehler oder einen `5xx` mit demselben Body, damit der Collector jedes Ereignis nur
  einmal speichert. Wiederholen Sie keinen `4xx`: Ihn erneut zu senden, würde nicht helfen.

Ereignisnamen folgen den [Benennungsregeln](/de/guide/naming), und jedes Limit steht auf der Seite
[Limits](/de/reference/limits).

## iOS und macOS {#ios-and-macos}

Das [Swift-Beispiel](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-swift)
ist eine einzige Datei zum Kopieren in eine iOS- oder macOS-App. Es nutzt nur `URLSession`, behält
die anonyme ID in einer Datei (eine App behält sie in `UserDefaults`) und deklariert beim
Kompilieren `"iOS"` oder `"macOS"`, ein iPad als Tablet. Senden Sie aus einer Hintergrundaufgabe,
damit die Oberfläche nie auf das Netzwerk wartet.

## Android {#android}

Das [Kotlin-Beispiel](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-kotlin)
nutzt `HttpURLConnection`, das Android mitbringt, sodass seine Klasse `Analytics` unverändert in
einer Android-App funktioniert. Behalten Sie die anonyme ID in `SharedPreferences`, und senden Sie
abseits des Hauptthreads, etwa aus einer Coroutine auf `Dispatchers.IO` oder einem
`WorkManager`-Job.

## Desktop-Apps {#desktop-apps}

- **Tauri:** Das [Tauri-Beispiel](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-tauri)
  sendet von der Rust-Seite der App. Die Seite ruft einen Befehl `track` auf, und die anonyme ID
  liegt im Datenverzeichnis der App.
- **Rust:** Das [Rust-Beispiel](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-rust)
  ist derselbe Client für sich, für jede native App.
- **.NET:** Das [C#-Beispiel](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-dotnet)
  nutzt `HttpClient`, für eine WPF-, WinUI- oder .NET-MAUI-App.

## Server {#servers}

Die Beispiele für [Node](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-node)
und [Python](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-python)
senden von einem Server, mit nichts als der Standardbibliothek. Ein Server sendet
`"location": false`, weil seine Adresse nicht die seines Nutzers ist, und sendet weder `os` noch
`deviceType`, weil sein System auch nicht das seines Nutzers ist. Handelt er für einen der Nutzer
Ihrer App, sendet er dessen anonyme ID, damit das Ereignis zum Rest seiner Aktivität kommt.

## Spiele {#games}

Das [C#-Beispiel](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-dotnet)
lässt sich auf Unity übertragen: Behalten Sie die anonyme ID in `PlayerPrefs`, und senden Sie mit
`UnityWebRequest`. Der Stapel ist derselbe.

## Die anonyme ID {#the-anonymous-id}

Über die anonyme ID zählt AnalyticsTrend Menschen, also erzeugen Sie sie einmal, zufällig (eine
UUID), behalten Sie sie, und senden Sie jedes Mal dieselbe. Verwenden Sie nie eine E-Mail-Adresse,
eine Konto-ID, die Werbe-ID (die IDFA unter iOS, die Werbe-ID unter Android),
`identifierForVendor` oder die Android-ID. Jede davon würde Ihre Daten zu personenbezogenen Daten
machen und ließe sich mit anderen Daten auf eine Weise verknüpfen, wie es ein Zufallswert nicht
kann.

## Bildschirme {#screens}

Wenn ein Bildschirm erscheint, senden Sie ein Ereignis `screen_view` mit dem Namen des Bildschirms
als `$screen`:

```json
{ "id": "…", "name": "screen_view", "ts": "2026-10-17T09:00:02.000Z", "props": { "$screen": "Note editor" } }
```

Senden Sie es dort, wo der Bildschirm angezeigt wird: aus dem `onAppear` einer SwiftUI-View, dem
`onResume` einer Android-Activity oder einem Compose-Ziel, einem Desktop-Fenster oder einer Route
oder dem Laden einer Spielszene. Jedes Beispiel oben hat ein `screen()`, das es tut.

Benennen Sie jeden Bildschirm so, wie Sie ihn einer Kollegin oder einem Kollegen gegenüber nennen
würden, jedes Mal mit demselben Namen: `Notes`, `Note editor`, `Settings › Account`. Der Name wird
so aufbewahrt, wie er gesendet wurde, bis zu 128 Zeichen, sodass `NoteEditor` und `Note editor`
zwei Bildschirme sind. Setzen Sie **nie** den Namen einer Person, den Titel einer Notiz, eine
E-Mail-Adresse oder eine ID in den Namen eines Bildschirms: Er würde mit Ihren Analysedaten
aufbewahrt.

Ihre App hat dann [Bildschirme](/de/guide/reports#screens), wo eine Website Seiten hat, mit
**Bildschirme**, den meistgesehenen, und **Erste Bildschirme**, dem Bildschirm, mit dem der Tag
jedes Nutzers begann. Ein Bildschirm kann ein [Ziel](/de/guide/goals#the-kinds) sein, und
[Pfade](/de/guide/journeys) kann nur Bildschirme zeigen. Ein Server hat keine Bildschirme, also
sendet er keine.

## Deinstallationen {#uninstalls}

Das erste Ereignis eines Nutzers ist seine Installation, in der Übersicht als
**Installationen (erste Starts)** gezeigt. Eine Deinstallation wird gezählt, wenn Ihre App ein
Ereignis `uninstall` sendet. Ein Desktop-Deinstallationsprogramm kann eines senden, bevor es die
App entfernt; eine Mobil-App wird entfernt, ohne dass etwas ausgeführt wird, also senden iOS- und
Android-Apps nie eines.

## Produktion, Staging und Entwicklung {#production-staging-and-development}

Senden Sie Entwicklungs- und Staging-Builds an ein eigenes Projekt, damit Testläufe nie als Nutzer
zählen. Wählen Sie den Schreibschlüssel nach Build-Konfiguration:

- **iOS und macOS:** eine `.xcconfig`-Datei pro Konfiguration (`Debug.xcconfig`,
  `Release.xcconfig`), jede mit eigenem Schlüssel, gelesen über `Info.plist`:

  ```
  // Debug.xcconfig
  ANALYTICSTREND_WRITE_KEY = wk_your_development_key
  ```

  ```swift
  let writeKey = Bundle.main.object(forInfoDictionaryKey: "AnalyticsTrendWriteKey") as! String
  ```

  mit `AnalyticsTrendWriteKey` auf `$(ANALYTICSTREND_WRITE_KEY)` gesetzt in `Info.plist`.
- **Android:** ein `buildConfigField` pro Build-Typ, mit `buildFeatures { buildConfig = true }`:

  ```kotlin
  buildTypes {
      debug { buildConfigField("String", "ANALYTICSTREND_WRITE_KEY", "\"wk_your_development_key\"") }
      release { buildConfigField("String", "ANALYTICSTREND_WRITE_KEY", "\"wk_your_production_key\"") }
  }
  ```

  dann `BuildConfig.ANALYTICSTREND_WRITE_KEY`.
- **Erweiterungen, Websites und Tauri-Seiten, die mit Vite gebaut werden** (WXT und CRXJS bauen
  ebenfalls damit): `.env.development` und `.env.production` enthalten je
  `VITE_ANALYTICSTREND_WRITE_KEY`, gelesen als `import.meta.env.VITE_ANALYTICSTREND_WRITE_KEY`.
  Plasmo macht dasselbe mit `PLASMO_PUBLIC_`-Variablen.

Mehr dazu unter [Projekte](/de/guide/projects#production-staging-and-development). Betatester sind
echte Nutzer: Behalten Sie sie in der Produktion, mit einer Vorabversion wie `2.5.0-beta.1`.

## Datenschutz in App Store und Google Play {#app-store-and-google-play-privacy}

Was AnalyticsTrend erhebt, für die Datenschutzformulare der Stores. Ihre eigenen Ereignisse können
mehr erheben: Machen Sie auch dafür Angaben.

**Apples App Privacy details:**

- **Identifiers: Device ID**, für die zufällige anonyme ID. Nicht mit der Identität des Nutzers
  verknüpft und nicht für Tracking verwendet.
- **Usage Data: Product Interaction**, für die Ereignisse, die Sie senden. Nicht mit der Identität
  des Nutzers verknüpft und nicht für Tracking verwendet.
- **Location: Coarse Location**, nur wenn Sie den Standort eingeschaltet lassen. Lassen Sie es weg,
  wenn jeder Stapel `"location": false` sendet.
- Der Zweck von allem ist **Analytics**.

**Das Formular Data safety von Google Play:**

- **App activity: App interactions**, für die Ereignisse, die Sie senden.
- **Device or other IDs**, für die zufällige anonyme ID.
- **Location: Approximate location**, nur wenn Sie den Standort eingeschaltet lassen.
- Alles wird erhoben, nicht weitergegeben, für **Analytics**, und bei der Übertragung
  verschlüsselt. Nichts davon ist mit der Identität des Nutzers verknüpft.

## Prüfen {#verify-it}

Starten Sie Ihre App, und sehen Sie sich dann den Bereich Ereignisse in Ihrem Dashboard an. Um
einen Stapel ohne Projekt auszuprobieren, enthält das Beispiel-Repository einen Mock-Collector, der
jeden Stapel mit den Regeln des Collectors selbst prüft.
