---
description: Jedes Werkzeug, das der MCP-Server von AnalyticsTrend anbietet, welche Eingaben es nimmt und was es zurückgibt.
source: 4944c754e6f891f3
---

# MCP-Werkzeuge

Die Werkzeuge, die ein KI-Client unter `https://analyticstrend.com/mcp` findet. Wie Sie einen
einrichten, steht unter [Einen KI-Assistenten verbinden](/de/guide/connect-ai).

Jedes Werkzeug antwortet mit demselben JSON, das der Bericht im Dashboard liest, als strukturierter
Inhalt und als Text. Ein Fehler antwortet mit der eigenen Meldung des Dashboards, etwa „Ein Projekt
kann höchstens 10 Funnels haben.“. Jedes Token listet jedes Werkzeug; die, die etwas ändern, lehnen
ein Token ab, das nur lesen darf. Kein Werkzeug löscht etwas.

## Der Link in jeder Antwort {#link}

Jede Antwort hat einen `link`, die Adresse der Dashboard-Seite, die dieselben Zahlen zeigt,
im selben Zustand geöffnet: derselbe Zeitraum, dieselben Filter, dasselbe Ziel und dieselbe
Aufschlüsselung. Im strukturierten Inhalt ist es ein Feld `link`, und der Text endet mit
„Open in the dashboard:“ und der Adresse. `list_projects` verlinkt auf die Seite Projekte, und
jedes Projekt darin auf seine Übersicht. Ein Projekt, das Sie anlegen, verlinkt auf seine
Einrichtungsseite, ein Ziel, das Sie anlegen oder ändern, auf die Seite Ziele und ein Funnel auf
seinen Funnel. `search_docs` antwortet mit der Dokumentation statt mit Zahlen, daher trägt
stattdessen jedes seiner Ergebnisse einen eigenen `link`, zum Abschnitt, den es zitiert. Ihr
Assistent kann den Link zu den Zahlen anbieten, damit Sie sie prüfen können.

## Gemeinsame Eingaben {#common-inputs}

| Eingabe | Bedeutung |
| --- | --- |
| `projectId` | Ein Projekt, das Sie im Konto des Tokens sehen, aus `list_projects` |
| `range` | `"7"`, `"30"`, `"90"`, `"365"` oder `"all"` Tage; `"30"`, wenn weggelassen |
| `from`, `to` | Ein Zeitraum über seinen ersten und letzten Tag, `YYYY-MM-DD`, anstelle von `range` |
| `filters` | Eine Liste von `dimension:value`, etwa `country:CA`. Dimensionen: `country`, `region`, `browser`, `os`, `device`, `language`, `channel`, `source`, `medium`, `campaign`, `content`, `term`, `entry`, `referrer` |

## `list_projects` {#list-projects}

Nimmt nichts. Gibt Ihre Rolle im Konto des Tokens und die Projekte, die Sie darin sehen, zurück, jedes
mit `id`,
`name` und `kind` (`web`, `extension` oder `app`).

## `get_overview` {#get-overview}

Nimmt `projectId`, `range` oder `from` und `to` sowie `filters`. Gibt die wichtigsten Zahlen
zurück: Besucher oder Nutzer, Ereignisse, neue Besucher (bei einer Erweiterung Installationen),
Deinstallationen, Besucher pro Tag, die häufigsten Ereignisse, Länder und Geräte. Bei einer
Website hat `visits` die Felder `current` und `previous` (visits, bounces, bounceRate,
averageSeconds, null, wo nichts gezählt werden konnte) und `from`, den Tag, ab dem Besuche gezählt
werden, wenn er den Zeitraum schneidet.

## `get_breakdown` {#get-breakdown}

Nimmt die gemeinsamen Eingaben, `by` und optional `goalId`.

- `by`: `pages`, `entry_pages`, `channel`, `source`, `medium`, `campaign`, `content`, `term`,
  `referrer`, `screens`,
  `first_screens`, `country`, `region`, `browser`, `os`, `device`, `language` oder `version`.
  `region` braucht einen Filter `country:`. Die ersten sechs gelten nur für Websites, `screens`
  und `first_screens` nur für Apps. Nach `version` nennt die Antwort außerdem die `newest`: die
  zuletzt erstmals gesehene Version.
- `goalId`: ein Ziel aus `list_goals`, das jeder Zeile ihre Conversions und ihre Conversion-Rate
  hinzufügt.

Gibt jede Zeile mit ihren Besuchern und vorherigen Besuchern zurück, und den zusammengefassten
Rest. Bei einer Website nach `channel`, `source`, `medium`, `campaign`, `content`, `term`,
`referrer` oder `entry_pages` hat jede Zeile außerdem
`visits` (visits, bounces, bounceRate, averageSeconds; die letzten drei null unter 5 Besuchen),
mit `visitsFrom` neben den Zeilen.

## `get_events` {#get-events}

Nimmt die gemeinsamen Eingaben. Gibt jeden im Zeitraum empfangenen Ereignisnamen zurück, mit
seiner Anzahl, seinem Anteil und seiner vorherigen Anzahl.

## `get_goals` {#get-goals}

Nimmt die gemeinsamen Eingaben. Gibt jedes Ziel mit seinen Conversions, Abschlüssen, seiner
Conversion-Rate und seinen vorherigen Conversions zurück. Ein Ziel, das noch ab den letzten 90
Tagen gezählt wird, sagt das.

## `list_goals` {#list-goals}

Nimmt `projectId`. Gibt `id`, `name` und Regel jedes Ziels zurück: `kind` (`event` oder `page`),
`eventName`, `propertyKey`, `propertyValue` oder `path`.

## `list_funnels` {#list-funnels}

Nimmt `projectId`. Gibt `id`, `name`, die `goalIds` in Reihenfolge und das `window` jedes Funnels
zurück.

## `get_funnel` {#get-funnel}

Nimmt die gemeinsamen Eingaben und `funnelId`. Gibt die Besucher jedes Schritts zurück: diejenigen,
die ihn nach dem vorherigen Schritt erreicht haben, innerhalb des Fensters des ersten. Ein Schritt,
den weniger als 5 Besucher erreicht haben, ist `withheld`, ohne Anzahl. Funnels decken höchstens
die letzten 90 Tage ab, und die Antwort sagt, ab wann.

## `get_journeys` {#get-journeys}

Nimmt die gemeinsamen Eingaben, `mode` (`entry`, `after` oder `before`, Standard `entry`) und für
`after` und `before` einen `step` (einen Seitenpfad oder einen Ereignisnamen) oder eine `goalId`.
Optional `through`, die Spalte für Spalte gewählten Schritte, die die folgenden eingrenzen (eine
leere Zeichenkette überspringt eine Spalte), `pagesOnly` für eine Website, `screensOnly` für eine
App, `depth` (3 bis 8 Spalten, Standard 5), `rows` (3 bis 10 Schritte pro Spalte vor Andere,
Standard 6) und `hide` (bis zu 20 Schritte, die aus jedem Besuch herausgenommen werden, sodass der
nächste Schritt aufrückt). Gibt die Spalten zurück, jede mit ihren häufigsten Schritten, Andere und
der Zahl der Besuche, die dort endeten, und die Übergänge zwischen den Spalten. Ein Besuch endet
nach 30 Minuten ohne Aktivität; alles, was weniger als 5 Besuche erreicht haben, ist `withheld`.
Pfade decken höchstens die letzten 90 Tage ab, und die Antwort sagt, ab wann.

## `get_retention` {#get-retention}

Nimmt `projectId` und `filters`. Gibt die wöchentlichen Kohorten zurück: Von den Besuchern, die in
jeder Woche zum ersten Mal gesehen wurden, wie viele in jeder Woche danach zurückkamen.

## `create_project` {#create-project}

Braucht ein Token, das Änderungen vornehmen darf, und ein Mitglied mit Schreiben oder Admin. Nimmt
`name` (1 bis 80 Zeichen) und `kind` (`web`, `extension` oder `app`). Gibt `id`, `name`, `kind`,
`writeKey` und `createdAt` des neuen Projekts zurück, im Konto des Tokens. Der Schreibschlüssel ist
[absichtlich öffentlich](/de/guide/projects#the-write-key): Er kann nur Ereignisse senden. Siehe
[Projekte](/de/guide/projects).

## `create_goal` {#create-goal}

Braucht ein Token, das Änderungen vornehmen darf, und ein Mitglied mit Schreiben oder Admin.
Nimmt `projectId`, `name`, `kind` und die Regel:

- ein Ereignis: `eventName`, optional `propertyKey` und `propertyValue`, und für Umsatz
  `revenueKey` und `revenueCurrency`, etwa `amount` und `USD`;
- eine Seite: `path`, etwa `/thank-you`, oder `/recipes/*` für jede Seite darunter.
- ein Bildschirm, für eine App: `screen`, etwa `Settings`, oder `Settings*` für jeden Bildschirm,
  dessen Name so beginnt.

Gibt das neue Ziel zurück. Es wird ab den letzten 90 Tagen an Ereignissen gezählt. Siehe
[Ziele](/de/guide/goals) für Beispiele.

## `update_goal` {#update-goal}

Wie `create_goal`, mit der `goalId` des Ziels. Eine neue Regel beginnt die Geschichte des Ziels ab
den letzten 90 Tagen neu; ein neuer Name allein behält sie.

## `create_funnel` {#create-funnel}

Braucht ein Token, das Änderungen vornehmen darf, und ein Mitglied mit Schreiben oder Admin.
Nimmt `projectId`, `name`, `goalIds` (2 bis 8 verschiedene Ziele, in Reihenfolge) und `window`
(`1h`, `1d` oder `7d`). Gibt den neuen Funnel zurück. Ein Projekt hat höchstens 10. Siehe
[Funnels](/de/guide/funnels).

## `update_funnel` {#update-funnel}

Wie `create_funnel`, mit der `funnelId` des Funnels.

## `describe_project` {#describe-project}

Erwartet `projectId`. Liefert, welche Daten das Projekt hat, damit Sie sie beim Namen abfragen
können: den `name` des Projekts, seine `kind`, den `firstDay` mit Daten und `eventsHeldFrom`, den
Tag, ab dem einzelne Ereignisse vorgehalten werden (die letzten 90 Tage). Dann jeden
Ereignisnamen mit seinem `count` und dem Tag `lastSeen` sowie die Eigenschaftsschlüssel, die er
trägt, jeweils mit ihrem `count` von Ereignissen. Ein Schlüssel wird nur genannt, wenn mindestens 5 verschiedene Besucher ihn bei diesem Ereignis gesendet haben; `moreKeys` zählt die übrigen, ohne sie zu nennen. Bei einer eigenen Eigenschaft
kommen die Werte, die mindestens 5 verschiedene Besucher gesendet haben, mit ihrer Anzahl, der Zahl der Ereignisse, die den Wert trugen (die Schwelle von 5 gilt für verschiedene Besucher): höchstens
die 20 häufigsten, jeder auf 200 Zeichen gekürzt, und `moreValues` sagt, wie viele weitere Werte
es gibt, ohne sie zu nennen. Ein JSON-`null` ist ein Wert wie jeder andere und wird nur dann als `null` genannt, wenn 5 verschiedene Besucher ihn gesendet haben. Ein Wert, den weniger als 5 Besucher gesendet haben, wird nie genannt
und nie allein gezählt; solange ein Wert eines Schlüssels zurückgehalten wird, entfällt der `count` des Schlüssels. Reservierte Eigenschaften (die mit `$` beginnen) werden nur mit ihrem
Schlüssel aufgeführt; für sie gilt die Schwelle für Schlüssel nicht, ein reservierter Schlüssel wird also auch dann aufgeführt, wenn ihn nur wenige Besucher gesendet haben. Außerdem die `rule` jedes Ziels, die `steps` und das `window` jedes Funnels
sowie die `by`-Werte und `filters`, die für die Art des Projekts gelten und die `get_breakdown`
verwenden kann.

## `search_docs` {#search-docs}

Nimmt `query` (1 bis 200 Zeichen) und optional `language` (`en`, `fr`, `es`, `pt` oder `de`), was
ohne Angabe die Sprache Ihres Logins ist. Durchsucht die Anleitungen und die Referenz von
AnalyticsTrend danach, wie man installiert, Ereignisse sendet, Ziele und Funnels festlegt und sich
verbindet. Gibt die 5 besten Abschnitte zurück, jeweils mit `title`, `heading`, `link` (zu dieser
Überschrift, in der Dokumentation dieser Sprache) und `text`. Hat die Sprache weniger als 5,
füllt Englisch den Rest auf.

## `check_install` {#check-install}

Nimmt `projectId` und `minutes` (1 bis 60, standardmäßig 5). Liefert, ob in diesem Zeitfenster ein
Ereignis eingegangen ist, die Zeit des neuesten und jeden Ereignisnamen mit seiner Anzahl, sonst
nichts: keine Eigenschaften, keine Kennungen. Ein Ereignis zählt nach dem Zeitpunkt, zu dem
AnalyticsTrend es empfangen hat, eine falsche Geräteuhr verbirgt es also nicht. Gedacht, um ein
Tracking zu prüfen, das Sie gerade hinzugefügt haben. Ist nichts eingegangen, verweist
`installGuide` auf die Installationsanleitung für die Art des Projekts, in Ihrer Sprache.
