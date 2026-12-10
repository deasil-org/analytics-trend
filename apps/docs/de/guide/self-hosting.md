---
description: Wie Sie Ihre eigene Instanz von AnalyticsTrend betreiben, kostenlos und Open Source unter der AGPL-3.0, mit Docker Compose auf Ihrem Server und Ihrer Domain, von der Installation bis zu Updates.
source: f317df81b38fe363
---

# Self-Hosting

AnalyticsTrend ist Open Source unter der [GNU AGPL-3.0](https://github.com/deasil-org/analytics-trend/blob/master/LICENSE),
und Sie können Ihre eigene Instanz kostenlos betreiben, auf Ihrem Server und Ihrer Domain. Eine
selbst gehostete Instanz hat jede Funktion, ohne Tarife, ohne monatliche Limits und ohne Abrechnung, und sie
sendet nie etwas an analyticstrend.com.

Diese Anleitung führt von einem leeren Server bis zu Ihrem ersten gezählten Ereignis und behandelt
danach E-Mail, Ihr eigenes Logo, Backups und Updates.

## Was Sie brauchen {#what-you-need}

- Einen Server mit **Docker Engine**, dem **Docker Compose**-Plugin und **git**.
- Eine **Domain** oder Subdomain, etwa `analytics.example.org`, deren DNS auf den Server zeigt.
- Die Ports **80** und **443**, offen zum Internet. Caddy, das mit der Instanz kommt, holt und
  erneuert das HTTPS-Zertifikat Ihrer Domain selbst. Besucher erreichen es direkt: Ein
  Load Balancer oder CDN davor ließe alle Besucher die Adresse dieses Proxys teilen, und mit ihr
  den Standort und den Anteil an der Ereignisrate pro Adresse.
- Ein **SMTP-Konto** für E-Mail, bei einem beliebigen Anbieter. Sie können ohne beginnen; siehe
  [E-Mail](#email).

## Installieren {#install}

Klonen Sie ein Release und legen Sie Ihre Einstellungsdatei aus dem Beispiel an:

```bash
git clone --branch v1.1.0 https://github.com/deasil-org/analytics-trend.git
cd analytics-trend
cp .env.example .env
```

## Konfigurieren {#configure}

Öffnen Sie `.env` und füllen Sie sie aus. Erzeugen Sie jeden der beiden Schlüssel mit diesem
Befehl, einmal für jeden:

```bash
openssl rand -hex 32
```

Diese Einstellungen sind Pflicht. Ohne sie startet die Instanz nicht und nennt die fehlende.

| Einstellung | Was sie ist |
| --- | --- |
| `SESSION_SECRET` | Der Schlüssel, mit dem Anmeldesitzungen versiegelt werden: 64 Hex-Zeichen aus dem Befehl oben. Ihn zu ändern meldet alle ab. |
| `TWO_FACTOR_KEY` | Der Schlüssel, mit dem das Authenticator-Geheimnis jedes Logins versiegelt wird, genauso erzeugt und verschieden von `SESSION_SECRET`. Setzen Sie ihn einmal: Ihn zu ändern macht den Authenticator jedes Logins ungültig. |
| `DOMAIN` | Ihre Domain, etwa `analytics.example.org`. Caddy liefert sie über HTTPS aus. |
| `APP_URL` | Die Adresse, unter der Ihre Instanz geöffnet wird, etwa `https://analytics.example.org`. |
| `MAIL_FROM` | Der Absender der E-Mails Ihrer Instanz, auf einer eigenen Domain, etwa `Analytics <no-reply@example.org>`. |
| `ORGANISATION_NAME` | Die Organisation, die diese Instanz betreibt, genannt auf ihren Seiten und in ihren E-Mails. |
| `ACCEPT_TERMS` | `yes`, sobald Sie die [Self-Hosting-Bedingungen](https://analyticstrend.com/de/self-hosting-terms) gelesen haben und annehmen. |

Diese sind optional:

| Einstellung | Was sie ist |
| --- | --- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Benutzer, Passwort und Name der Datenbank. Die Datenbank ist nur innerhalb der Instanz erreichbar, aber setzen Sie ein eigenes Passwort. |
| `SMTP_URL` | Ihr E-Mail-Anbieter, etwa `smtp://user:password@smtp.example.org:587`. Siehe [E-Mail](#email). |
| `TERMS_URL`, `PRIVACY_URL` | Ihre eigenen Bedingungen und Ihre Datenschutzerklärung, verlinkt auf der Registrierungsseite. Setzen Sie beide oder keine. Ohne sie sagt die Registrierungsseite, dass Ihre Organisation für die Daten verantwortlich ist. |
| `BRAND_LOGO`, `BRAND_LOGO_DARK`, `BRAND_COLOUR` | Ihr Logo und Ihre Hauptfarbe. Siehe [Ihre Marke](#branding). |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Ein eigener OAuth-Client in Google Cloud, damit Projekte [aus Google Analytics importieren](/de/guide/import) können. Seine Weiterleitungsadresse ist Ihre `APP_URL` gefolgt von `/import/google`. Ohne sie wird der Google-Import nicht angeboten; Importe aus Plausible und Fathom funktionieren so oder so. |
| `EDITION`, `DEMO` | Lassen Sie beide leer. Die Self-Hosting-Compose-Datei betreibt immer eine selbst gehostete Instanz, und die Demo ist für analyticstrend.com. |

## Starten {#start}

```bash
docker compose -f docker-compose.selfhost.yml up -d --build
```

Der erste Start baut die Images, was einige Minuten dauert. Datenbank, API, Dashboard und Caddy
laufen danach im Hintergrund und starten mit dem Server neu.

## Die erste Anmeldung {#first-sign-in}

Beim ersten Start schreibt die API einen Einrichtungscode in ihr Log. Finden Sie ihn mit:

```bash
docker compose -f docker-compose.selfhost.yml logs api | grep "No login yet"
```

Die Zeile nennt die Adresse Ihrer Registrierungsseite und einen Code, der mit `SETUP-` beginnt.
Öffnen Sie diese Adresse, registrieren Sie sich mit dem Code und richten Sie die
Zwei-Faktor-Anmeldung ein, die jedes Login hat.

Dieses erste Login ist der **Betreiber** Ihrer Instanz: Admin ihres ersten Kontos und der Einzige,
der die Betreiberseiten unter `/admin` öffnen kann. Sobald es existiert, ist der Einrichtungscode
verbraucht und die Registrierung geschlossen. Alle anderen kommen per Einladung dazu.

Legen Sie dann ein Projekt an, fügen Sie das Snippet, das Ihnen das Dashboard gibt, in Ihre
Website oder Erweiterung ein und sehen Sie zu, wie die ersten Ereignisse unter **Berichte**
ankommen.

## Personen einladen {#inviting}

Wählen Sie unter **Konto → Mitglieder** die Option **Jemanden einladen**, geben Sie die Adresse
ein und wählen Sie eine Rolle. Die Einladung geht per E-Mail, und ihr Link wird Ihnen außerdem
einmal angezeigt, zum Kopieren und selbst Verschicken, falls E-Mail noch nicht eingerichtet ist.
[Mitglieder und Rollen](/de/guide/members-and-roles) erklärt, was jede Rolle darf.

## Ihre Marke {#branding}

Ihre Instanz kann Ihr Logo und Ihre Farbe statt der von AnalyticsTrend zeigen:

1. Legen Sie Ihre Logodateien in den Ordner `brand` neben `.env`: SVG, PNG oder WebP.
2. Nennen Sie sie in `.env` als `/brand/` und den Dateinamen, zum Beispiel
   `BRAND_LOGO=/brand/logo.svg`, und `BRAND_LOGO_DARK=/brand/logo-dark.svg` für den dunklen
   Modus. Ohne dunkles Logo wird in beiden dasselbe verwendet.
3. Setzen Sie `BRAND_COLOUR` auf Ihre Hauptfarbe, etwa `#0a7d4f`. In einem Design, hell oder
   dunkel, in dem sie Text schwer lesbar machen würde, werden dort die Farben von AnalyticsTrend
   verwendet, und das Log der API sagt es.
4. Übernehmen Sie die Änderung:

```bash
docker compose -f docker-compose.selfhost.yml up -d
```

Logos sind nur Dateien: Das Dashboard lädt Bilder ausschließlich von sich selbst. Eine Instanz,
die den Namen AnalyticsTrend behält, behält auch ihre Zeile „Powered by AnalyticsTrend“;
[die Richtlinie zu Name und Logo](https://github.com/deasil-org/analytics-trend/blob/master/TRADEMARKS.md)
sagt, wann eine Instanz den Namen behalten darf.

## E-Mail {#email}

Ihre Instanz sendet E-Mails für Einladungen, Passwort-Zurücksetzungen, Bestätigungen,
Zurücksetzungen der Zwei-Faktor-Anmeldung und die Wochenberichte. Setzen Sie `SMTP_URL` auf die
Adresse Ihres Anbieters, mit Port 587, oder `smtps://` und Port 465:

```text
SMTP_URL=smtp://user:password@smtp.example.org:587
```

Senden Sie in `MAIL_FROM` von Ihrer eigenen Domain, und richten Sie deren SPF- und DKIM-Einträge
so ein, wie Ihr Anbieter es verlangt, damit die E-Mails nicht als Spam markiert werden.

Ohne `SMTP_URL` wird keine E-Mail gesendet, und Sie können trotzdem einladen: Kopieren Sie den
Link jeder Einladung, wenn er angezeigt wird. Das Log der API nennt jede, ohne ihren Link, sodass
nie ein Anmeldelink in einem Log steht. Um jemanden anzumelden, etwa Sie selbst nach einem
verlorenen Passwort, erzeugen Sie einen eine Stunde gültigen Link mit:

```bash
docker compose -f docker-compose.selfhost.yml exec api node dist/accounts/password-reset.js you@example.org
```

## KI-Assistenten {#ai-assistants}

Ihre Instanz hat ihren eigenen MCP-Server, unter Ihrer `APP_URL` gefolgt von `/mcp`, etwa
`https://analytics.example.org/mcp`. [Einen KI-Assistenten verbinden](/de/guide/connect-ai)
funktioniert genauso, mit dieser Adresse statt der von analyticstrend.com.

## Backups {#backups}

Alles, was Ihre Instanz zählt, steht in ihrer Datenbank. Sichern Sie sie regelmäßig und vor jedem
Update:

```bash
docker compose -f docker-compose.selfhost.yml exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' > analytics-backup.sql
```

Bewahren Sie auch eine Kopie von `.env` sicher auf: Ohne ihren `TWO_FACTOR_KEY` kann sich niemand
mit seinem Authenticator anmelden, und ohne ihr `SESSION_SECRET` sind alle abgemeldet. Bewahren
Sie den Ordner `brand` auf, falls Sie einen verwenden.

Um ein Backup zurückzuspielen, starten Sie die Datenbank einer neuen Instanz allein, spielen das
Backup ein und starten dann den Rest:

```bash
docker compose -f docker-compose.selfhost.yml up -d postgres
docker compose -f docker-compose.selfhost.yml exec -T postgres sh -c 'psql -U "$POSTGRES_USER" "$POSTGRES_DB"' < analytics-backup.sql
docker compose -f docker-compose.selfhost.yml up -d --build
```

## Aktualisieren {#upgrading}

Neue Versionen sind getaggte Releases auf
[GitHub](https://github.com/deasil-org/analytics-trend/releases), jedes mit Hinweisen zu den
Änderungen. Zum Aktualisieren sichern Sie zuerst, holen dann das Release und bauen neu:

```bash
git fetch --tags
git checkout v1.0.1
docker compose -f docker-compose.selfhost.yml up -d --build
```

Setzen Sie das Release, auf das Sie wechseln, statt `v1.0.1` ein. Die API aktualisiert die
Datenbank beim Start selbst. Sicherheitskorrekturen kommen in das neueste Release, bleiben Sie
also darauf.

## Die Bedingungen {#terms}

Für eine selbst gehostete Instanz gelten zwei Arten von Bedingungen:

- **Der Code** steht unter der [GNU AGPL-3.0](https://github.com/deasil-org/analytics-trend/blob/master/LICENSE).
  Sie dürfen ihn ausführen, ändern und weitergeben. Wenn Sie ihn ändern und andere ihn über ein
  Netzwerk nutzen lassen, bieten Sie ihnen auch Ihren geänderten Quellcode an.
- **Der Betrieb** unterliegt den [Self-Hosting-Bedingungen](https://analyticstrend.com/de/self-hosting-terms),
  die Sie mit `ACCEPT_TERMS=yes` annehmen. Sie betreiben Ihre Instanz und sind verantwortlich
  für die Daten darin, für das Datenschutzrecht, das für sie gilt, für ihre Sicherheit und ihre
  Backups. Deasil erhält nichts von ihr.

Name und Logo AnalyticsTrend fallen unter
[die Richtlinie zu Name und Logo](https://github.com/deasil-org/analytics-trend/blob/master/TRADEMARKS.md).

## Was eine Instanz nie tut {#what-it-never-does}

- Sie sendet nie etwas an analyticstrend.com oder an jemand anderen als den E-Mail-Anbieter, den
  Sie wählen. Das Bauen der Images lädt einmal die Standortdatenbank und die Referrer-Listen; die
  laufende Instanz lädt nichts.
- Sie hat keine Tarife, keine monatlichen Limits und keine Abrechnung. Die Schutzgrenzen bleiben,
  wie beim gehosteten Dienst: zum Beispiel 50 Ereignisse pro Sekunde und Projekt und 200
  Ereignisnamen.
- Sie hält jedes [Datenschutzversprechen](/de/guide/what-is-analyticstrend) des gehosteten
  Dienstes: keine Cookies bei den gemessenen Personen, kein Fingerprinting, und die IP-Adresse
  wird verworfen, sobald sie ein Land und eine Region ergeben hat.
