---
description: "Wie Sie einen KI-Assistenten über MCP mit AnalyticsTrend verbinden: mit einem Klick in Grok Build (ehemals Cursor) und VS Code, per Anmeldung in Claude, ChatGPT oder Gemini, oder mit einem persönlichen Zugriffstoken."
source: 878574684f6f0332
---

# Einen KI-Assistenten verbinden

AnalyticsTrend hat einen MCP-Server, also kann ein KI-Assistent, der das Model Context Protocol
spricht, Ihre Berichte lesen und, wenn Sie es erlauben, Projekte anlegen sowie Ziele und Funnels
einrichten. Fragen Sie ihn „Welche Quellen haben letzten Monat am besten konvertiert?“, und er
liest dieselben Zahlen, die das Dashboard zeigt.

Er verbindet sich per **Anmeldung** in Claude, ChatGPT, Gemini, Grok Build (ehemals Cursor), VS Code und anderen
Clients, die das anbieten, oder mit einem **persönlichen Zugriffstoken** in Clients, die eine
Konfigurationsdatei lesen. In beiden Fällen gehört er Ihnen, in einem Konto, und läuft spätestens
nach 6 Monaten ab.

## Bevor Sie beginnen {#before-you-start}

**Ein Admin erlaubt es Ihnen.** Unter **Konto → Mitglieder** schaltet ein Admin Zugriffstokens für
Sie frei. Admins können sie immer verwenden. Eine Verbindung per Anmeldung zählt als Zugriffstoken,
es gilt also dieselbe Regel.

## Mit einem Klick hinzufügen {#one-click}

- [Zu Grok Build hinzufügen](cursor://anysphere.cursor-deeplink/mcp/install?name=analyticstrend&config=eyJ1cmwiOiJodHRwczovL2FuYWx5dGljc3RyZW5kLmNvbS9tY3AifQ%3D%3D) (ehemals Cursor)
- [Zu VS Code hinzufügen](https://insiders.vscode.dev/redirect/mcp/install?name=analyticstrend&config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fanalyticstrend.com%2Fmcp%22%7D)

Der Link öffnet die App, die den Server zeigt, den sie hinzufügen will: `https://analyticstrend.com/mcp`, und
sonst nichts. Bestätigen Sie, und die App schickt Sie zu AnalyticsTrend, wo Sie sich anmelden und
Konto, Zugriff und Dauer wählen, wie [unten](#sign-in) beschrieben. Kein Token zum Kopieren.

## Anmelden in Claude, ChatGPT oder Gemini {#sign-in}

Fügen Sie AnalyticsTrend als benutzerdefinierten Connector mit dieser Adresse hinzu:

```text
https://analyticstrend.com/mcp
```

Der Assistent öffnet AnalyticsTrend in Ihrem Browser. Melden Sie sich wie gewohnt an und wählen
Sie dann:

- **Das Konto,** das er lesen darf, wenn Sie zu mehreren gehören.
- **Den Zugriff:** „Berichte lesen“ oder, für Mitglieder mit Schreiben und Admins, „Berichte lesen,
  Projekte erstellen sowie Ziele und Funnels erstellen und ändern“.
- **Wie lange die Verbindung bestehen bleibt:** 1 Woche, 2 Wochen, 1 Monat (vorausgewählt) oder
  6 Monate.

Die Seite zeigt den Namen der App und die Adresse, an die sie Sie zurückschickt. Prüfen Sie beides,
bevor Sie auf **Zulassen** klicken: Eine App auf Ihrem eigenen Computer kann sich jeden Namen geben.
Nach **Zulassen** ist der Assistent verbunden. Es gibt kein Token zu kopieren.

### Claude {#claude}

Geprüft anhand der Dokumentation von Claude am 9. Dezember 2026. Jeder Plan kann einen hinzufügen,
auch Free (ein benutzerdefinierter Connector bei Free).

1. Öffnen Sie **Customize → Connectors**.
2. Klicken Sie auf **+ Add** und dann auf **Add custom connector**.
3. Geben Sie `https://analyticstrend.com/mcp` als Server-URL ein und klicken Sie auf **Continue**. Behalten
   Sie die Anmeldung, die Claude erkennt: OAuth.
4. Klicken Sie auf **Connect**, melden Sie sich bei AnalyticsTrend an, wählen Sie Konto, Zugriff und
   Dauer und klicken Sie auf **Zulassen**.

Bei einem Team- oder Enterprise-Tarif fügt zuerst ein Owner den Connector unter **Organization
settings → Connectors** hinzu, danach verbindet sich jedes Mitglied mit der eigenen Anmeldung. In
einer Unterhaltung schalten die Schaltfläche **+** und **Connectors** ihn ein oder aus.

### ChatGPT {#chatgpt}

Geprüft anhand der Dokumentation von OpenAI am 9. Dezember 2026. OpenAI bietet eigene MCP-Server
in ChatGPT im Web an, nicht in den mobilen Apps, und die Hilfe nennt Business-, Enterprise- und
Edu-Arbeitsbereiche; in einem Business-Arbeitsbereich können nur Admins und Inhaber einen
hinzufügen.

1. Öffnen Sie **Plugins** (chatgpt.com/plugins) und klicken Sie auf die Plus-Schaltfläche.
2. Wählen Sie **Add custom MCP server**.
3. Geben Sie einen Namen ein und `https://analyticstrend.com/mcp` als **Server URL**.
4. Wählen Sie **OAuth** als Authentifizierung und bestätigen Sie die Warnung mit **I understand and
   want to continue**.
5. Wählen Sie **Create as a plugin**, installieren Sie es und melden Sie sich bei AnalyticsTrend an,
   wenn Sie dazu aufgefordert werden: Wählen Sie Konto, Zugriff und Dauer und klicken Sie auf **Zulassen**.

Die Menüs von OpenAI und die Tarife mit benutzerdefinierten Servern ändern sich oft. Stimmt ein
Name nicht mit dem überein, was Sie sehen, suchen Sie denselben Schritt in der
[Anleitung zu benutzerdefinierten MCP-Servern](https://developers.openai.com/api/docs/guides/custom-mcp-server).

### Gemini {#gemini}

Geprüft anhand der Hilfe von Google am 9. Dezember 2026. Google lässt Sie eine eigene App in der
Gemini-Web-App hinzufügen, wenn Sie mindestens 18 Jahre alt und in den USA sind, mit einem privaten
Google-Konto angemeldet (nicht mit einem Arbeits- oder Schulkonto) und mit aktiviertem Verlauf;
angeboten wird das nur auf Englisch. Einmal hinzugefügt, funktioniert sie auch in der mobilen
Gemini-App.

1. Öffnen Sie auf [gemini.google.com](https://gemini.google.com) **Settings → Connected Apps**
   (oder **Personal Intelligence → Connected Apps**).
2. Klicken Sie unter **Custom apps** auf **Add a custom app**.
3. Geben Sie `https://analyticstrend.com/mcp` ein und klicken Sie auf **Next**.
4. Melden Sie sich bei AnalyticsTrend an, wählen Sie Konto, Zugriff und Dauer und klicken Sie auf
   **Zulassen**.

Gemini fragt bei jeder schreibenden Aktion nach Ihrer Bestätigung, etwa beim Anlegen eines Ziels.

### Ihre Verbindung {#your-connection}

Sie erscheint unter **Konto → Zugriffstokens** als **Verbundene App**, zusammen mit den übrigen
Tokens des Kontos, und zählt zu den zehn, die eine Person in einem Konto haben darf. Verbinden Sie
dieselbe App erneut mit demselben Konto, ersetzt das ihre frühere Verbindung. Widerrufen Sie sie
dort jederzeit, oder bitten Sie einen Admin darum: Sie funktioniert sofort nicht mehr.

## Mit einem Token, für andere Clients {#with-a-token}

Ein Client, der sich nicht anmelden kann, oder einer, dem Sie lieber einen Schlüssel geben, kann ein
**persönliches Zugriffstoken** verwenden.

1. **Ein Token erstellen.** Wählen Sie unter **Konto → Zugriffstokens** **Neues Token**, geben Sie ihm einen Namen, etwa
   „Laptop“, und wählen Sie:
   - **Was es darf:** „Berichte lesen“ oder, für Mitglieder mit Schreiben und Admin, „Berichte
     lesen, Projekte erstellen sowie Ziele und Funnels erstellen und ändern“.
   - **Läuft ab nach:** 1 Woche, 2 Wochen, 1 Monat oder 6 Monaten.
2. **Kopieren.** Das Token, das mit `at_pat_` beginnt, wird einmal angezeigt. Fügen Sie es jetzt in
   Ihren Client ein.

Jeder Client braucht dieselben drei Dinge:

| | |
| --- | --- |
| Adresse | `https://analyticstrend.com/mcp` |
| Transport | Streamable HTTP |
| Header | `Authorization: Bearer at_pat_…` |

## Die Schritte für jeden Client {#steps-for-each-client}

### Claude Code {#claude-code}

Ein Befehl, dann anmelden: Führen Sie `/mcp` in Claude Code aus, wählen Sie `analyticstrend` und
**Authenticate**.

```sh
claude mcp add --transport http analyticstrend https://analyticstrend.com/mcp
```

Oder mit Ihrem Token anstelle von `at_pat_…`:

```sh
claude mcp add --transport http analyticstrend https://analyticstrend.com/mcp --header "Authorization: Bearer at_pat_…"
```

Fügen Sie `--scope user` hinzu, um es in jedem Projekt zu haben statt nur im aktuellen.

### Claude Desktop {#claude-desktop}

Folgen Sie den Connector-Schritten unter [Claude](#claude): Claude Desktop teilt sie mit claude.ai,
die Anmeldung genügt also, ohne ein Token einzufügen.

### Grok Build (ehemals Cursor) {#cursor}

Geprüft anhand der Dokumentation von Grok Build am 9. Dezember 2026. Nutzen Sie
[Zu Grok Build hinzufügen](#one-click) oder tragen Sie es selbst in `.cursor/mcp.json` in Ihrem
Projekt oder `~/.cursor/mcp.json` für jedes Projekt ein (Grok Build hat den Ordner von Cursor
behalten), und melden Sie sich an, wenn es danach fragt:

```json
{
  "mcpServers": {
    "analyticstrend": {
      "url": "https://analyticstrend.com/mcp"
    }
  }
}
```

Oder mit einem Token:

```json
{
  "mcpServers": {
    "analyticstrend": {
      "url": "https://analyticstrend.com/mcp",
      "headers": { "Authorization": "Bearer ${env:ANALYTICSTREND_TOKEN}" }
    }
  }
}
```

Setzen Sie `ANALYTICSTREND_TOKEN` in Ihrer Umgebung auf Ihr Token, damit es nie in eine Datei
geschrieben wird, die Sie committen könnten.

### VS Code {#vs-code}

Geprüft anhand der Dokumentation von VS Code am 9. Dezember 2026. Nutzen Sie
[Zu VS Code hinzufügen](#one-click) oder tragen Sie es selbst in `.mcp.json` in Ihrem Projekt oder
`~/.copilot/mcp-config.json` für jedes Projekt ein:

```json
{
  "mcpServers": {
    "analyticstrend": {
      "type": "http",
      "url": "https://analyticstrend.com/mcp"
    }
  }
}
```

Wählen Sie beim ersten Mal **Authenticate** in den Aktionen des Servers und melden Sie sich an.
VS Code löst sich von `.vscode/mcp.json` und dessen `servers`-Format, das es ab Februar 2027 nicht
mehr lesen will; nutzen Sie für eine neue Einrichtung die Dateien oben.

### GitHub Copilot {#copilot}

Geprüft anhand der Dokumentation von GitHub am 9. Dezember 2026.

- **In VS Code** nutzt Copilot den [oben](#vs-code) hinzugefügten Server.
- **Copilot CLI** fügt es mit einem Befehl hinzu, mit Ihrem Token anstelle von `at_pat_…`:

  ```sh
  copilot mcp add --transport http --header "Authorization: Bearer at_pat_…" analyticstrend https://analyticstrend.com/mcp
  ```

- **Visual Studio, JetBrains-IDEs, Xcode und Eclipse** übernehmen Adresse und Header aus
  [der Tabelle oben](#with-a-token) in ihre eigene `mcp.json`. Visual Studio kann sich stattdessen
  anmelden: Lassen Sie den Header weg und klicken Sie in der Datei über dem Server auf **Auth**.
- **Copilot Chat auf github.com** bietet nur die eigenen Werkzeuge von GitHub und kann sich daher
  nicht verbinden.

### Andere Clients {#other-clients}

Jeder Client, der sich über Streamable HTTP mit einem entfernten MCP-Server verbindet und einen
Header senden kann, funktioniert mit den drei Werten oben.

### Aus einem MCP-Verzeichnis {#mcp-directory}

AnalyticsTrend ist in der [offiziellen MCP-Registry](https://registry.modelcontextprotocol.io/v0/servers?search=com.analyticstrend) als
`com.analyticstrend/analytics-trend` eingetragen. Ein Client oder Verzeichnis, das die Registry
liest, kann es in seiner Liste zeigen, sodass Sie es dort hinzufügen, statt die Adresse einzutippen.
Es ist derselbe Server, und Sie verbinden sich wie oben per Anmeldung oder mit einem Token. Eine
selbst gehostete Instanz ist nicht eingetragen: Fügen Sie sie über [ihre eigene Adresse](#own-copy)
hinzu.

## Was Sie fragen können {#what-to-ask}

- „Welche Quellen haben letzten Monat bei Newsletter-Anmeldung am besten konvertiert?“
- „Wie viele Besucher kamen diese Woche aus Kanada, nach Browser?“
- „Lege ein Ziel für /thank-you an.“
- „Baue einen Funnel von Preise angesehen bis Registrierung abgeschlossen innerhalb eines Tages.“
- „Gib mir den Link zur Seite mit diesen Zahlen.“ Jede Antwort enthält einen `link` zur Seite des
  Dashboards, die dieselben Zahlen zeigt, damit Sie sie prüfen können. Der Link eines Ziels öffnet
  die Seite Ziele, nicht ein einzelnes Ziel.
- „Welche Ereignisse und Eigenschaften sendet dieses Projekt?“ `describe_project` antwortet mit den
  Ereignisnamen, ihren Eigenschaftsschlüsseln, den Werten, die mindestens 5 Besucher gesendet
  haben, sowie den Zielen und Funnels des Projekts.
- „Wie installiere ich das Tracking in meinem Framework?“ `search_docs` findet die 5 besten
  Abschnitte dieser Anleitungen und der Referenz, in einer der fünf Sprachen, jeweils mit Link.
- „Ist mein neues Tracking angekommen?“ `check_install` sagt, ob in den letzten Minuten
  Ereignisse eingegangen sind (standardmäßig 5, höchstens 60), mit Name und Anzahl jedes
  Ereignisses und sonst nichts.

Die Werkzeuge, die er nutzt, und was jedes beantwortet, stehen in der Referenz der
[MCP-Werkzeuge](/de/reference/mcp-tools).

## Worauf er zugreifen kann {#what-it-can-reach}

- **Ihre Berichte,** für jedes Projekt, das Sie im Konto des Tokens sehen: die Summen, die das
  Dashboard zeigt, für jeden Zeitraum und jeden Filter. Das Token eines Mitglieds mit Lesen oder
  Schreiben erreicht nur die Projekte auf seiner Liste.
- **Ziele und Funnels,** angelegt und geändert, mit einem Token, das sie ändern darf, und solange
  Sie Mitglied mit Schreiben oder Admin sind. Über MCP wird nie etwas gelöscht.
- **Neue Projekte,** mit demselben Token und derselben Rolle. Die Antwort enthält den
  Schreibschlüssel des neuen Projekts, der [absichtlich öffentlich](/de/guide/projects#the-write-key)
  ist, für seine Installation.
- **Nie:** Rohereignisse, Besucherkennungen, Exporte, Mitglieder, Einstellungen oder die
  Schreibschlüssel bestehender Projekte. Ein Funnel-Schritt, den weniger als 5 Besucher erreicht
  haben, bleibt verborgen, wie auf dem Bildschirm.

Ihre Rolle wird bei jedem Aufruf geprüft: Macht ein Admin Sie zu einem Mitglied mit Lesen, ändert
Ihre Verbindung sofort keine Ziele mehr.

**Was eine Verbindung speichert.** Für eine App, die Sie per Anmeldung verbunden haben, speichert
AnalyticsTrend den Namen der App und den Host, an den sie zurückleitet, die Hashes ihrer Zugriffs-
und Aktualisierungs-Tokens (nie die Tokens selbst), den gewählten Zugriff, den Ablauf und wann sie
zuletzt verwendet wurde. Sie bleibt gespeichert, bis Sie oder ein Admin sie widerrufen, dieselbe App
sich erneut verbindet, Zugriffstokens für Sie abgeschaltet werden oder Sie das Konto verlassen; eine
abgelaufene Verbindung bleibt als abgelaufen aufgeführt, bis sie entfernt wird.

**Wohin die Antworten gehen.** Alles, was Sie Ihren Assistenten fragen, und was AnalyticsTrend
antwortet, geht an den KI-Anbieter dahinter, zu dessen Bedingungen. Diese Entscheidung liegt bei
Ihnen: Die Antworten sind Summen, nie etwas, das einen Besucher identifiziert. Ein Eigenschaftswert erscheint nur, wenn mindestens 5 Besucher ihn gesendet haben, und
`check_install` antwortet nur mit Ereignisnamen und Anzahlen.

## Ablauf und Widerruf {#expiry-and-revoking}

Eine Verbindung oder ein Token funktioniert nach seinem Ablaufdatum nicht mehr, und **Konto →
Zugriffstokens** markiert es als abgelaufen, bis es entfernt wird; eine verbundene App muss erneut
durch **Zulassen**. Widerrufen Sie eines dort jederzeit; ein Admin kann die jedes Mitglieds
widerrufen. Schaltet ein Admin Zugriffstokens für Sie ab oder verlassen Sie das Konto, werden Ihre
Verbindungen und Tokens dort gelöscht.

Jede Verbindung und jedes Token kann 60 Aufrufe pro Minute machen. Darüber hinaus lautet die Antwort, kurz zu warten.

## Auf Ihrer eigenen Instanz {#own-copy}

Eine [selbst gehostete Instanz](/de/guide/self-hosting) hat ihren eigenen MCP-Server: Verwenden Sie
die Adresse Ihrer Instanz gefolgt von `/mcp`, etwa `https://analytics.example.org/mcp`, überall
dort, wo diese Seite `https://analyticstrend.com/mcp` nennt. Alles andere funktioniert genauso.
