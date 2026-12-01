---
description: Wie Sie ein Ziel aus einem Ereignis, einer Ereigniseigenschaft oder einer Seite festlegen, mit durchgerechneten Beispielen, und wie Sie Conversions, Abschlüsse und Conversion-Raten lesen.
source: 8c1aef06b3c82eeb
---

# Ziele

Ein Ziel ist eine Handlung, auf die es Ihnen ankommt: eine Registrierung, ein aufgerufener
Kauflink, eine erreichte Dankeseite. Sobald sie ein Ziel ist, zählt AnalyticsTrend, wie oft sie
vorkommt und wie viele Besucher sie ausführen, und zeigt, welche Quellen, Seiten, Länder und Geräte
am besten konvertieren.

Ein Projekt kann bis zu 20 Ziele haben. Mitglieder mit Schreiben oder Admin fügen eines mit
**Neues Ziel** auf der Seite **Ziele** des Projekts hinzu und ändern oder löschen eines über das
Menü am Ende seiner Zeile; jeder, der das Projekt lesen kann, sieht sie.

## Die Arten {#the-kinds}

Ein Ziel zählt eines davon:

| Art | Zählt | Beispiel |
| --- | --- | --- |
| **Ein Ereignis** | jedes Ereignis mit diesem Namen | `newsletter_signup` |
| **Ein Ereignis mit einer Eigenschaft** | dieses Ereignis, nur wenn eine Eigenschaft einen bestimmten Wert hat | `affiliate_click`, bei dem `store` gleich `amazon` ist |
| **Eine Seite**, bei einer Website | Aufrufe dieser Seite oder jeder Seite darunter | `/thank-you` oder `/recipes/*` |
| **Ein Bildschirm**, bei einer App | Aufrufe dieses Bildschirms oder jedes Bildschirms, dessen Name damit beginnt | `Settings` oder `Settings*` |

## Beispiele {#examples}

### Eine Registrierung {#a-signup}

Ihre Website sendet `newsletter_signup`, wenn das Formular abgeschickt wird (siehe
[Ereignisse erfassen](/de/guide/events)):

```js
analytics.track("newsletter_signup", { placement: "footer" });
```

Drücken Sie unter **Ziele** auf **Neues Ziel** und füllen Sie das Formular aus:

- **Name**: Newsletter-Anmeldung
- **Zählt**: Ein Ereignis
- **Ereignisname**: `newsletter_signup`

Lassen Sie **Eigenschaft** und **Wert** leer, damit jede Anmeldung zählt, wo auch immer das
Formular war.

### Ein Kauflink zu einem einzigen Shop {#a-purchase-link-to-one-store}

Eine Rezeptseite verlinkt auf mehrere Shops und will nur Amazon. Sie sendet:

```js
analytics.track("affiliate_click", { store: "amazon" });
```

Das Ziel ist das Ereignis mit einer Eigenschaft:

- **Name**: Amazon-Klick
- **Zählt**: Ein Ereignis
- **Ereignisname**: `affiliate_click`
- **Eigenschaft**: `store`, **Wert**: `amazon`

Der Wert wird exakt als Text verglichen, sodass `amazon` nicht zu `Amazon` passt, und eine als `7`
gesendete Zahl passt zum Wert `7`.

### Ein Link zu einer anderen Website, ohne Code zu schreiben {#a-link-to-another-site-without-writing-code}

Mit eingeschalteten [Link-Ereignissen](/de/reference/web-sdk#link-events) sendet jeder Link, dem zu
einer anderen Website gefolgt wird, `outbound_click` mit dem Hostnamen der Website als `$host`. Ein
Ziel kann darauf passen:

- **Ereignisname**: `outbound_click`
- **Eigenschaft**: `$host`, **Wert**: `www.amazon.ca`

`$host`, `$file` aus `file_download` und `$form` aus `form_submit` sind die einzigen eigenen
Eigenschaften von AnalyticsTrend, auf die ein Ziel passen kann. Der Download einer bestimmten
Datei ist also das Ereignis `file_download` mit `$file` gleich ihrem Namen, etwa `price-list.pdf`.

### Ein abgeschicktes Formular, ohne Code zu schreiben {#a-form-sent-without-writing-code}

Mit eingeschalteten [Formularübermittlungen](/de/reference/web-sdk#form-submissions) sendet jedes
abgeschickte Formular `form_submit` mit der `id` des Formulars oder seinem `name` als `$form`. Ein
Ziel für ein Formular:

- **Ereignisname**: `form_submit`
- **Eigenschaft**: `$form`, **Wert**: `newsletter`

Es zählt, dass das Formular abgeschickt wurde, nicht, dass Ihr Server angenommen hat, was darin
stand. Wenn dieser Unterschied wichtig ist, etwa bei einer Registrierung, senden Sie ein eigenes
Ereignis, sobald sie geklappt hat.

### Eine erreichte Seite {#a-page-reached}

Das Ziel einer Website kann eine Seite sein, gezählt aus ihren Seitenaufrufen:

- **Name**: Kontaktformular gesendet
- **Zählt**: Eine Seite
- **Seite**: `/thank-you`

Beenden Sie die Seite mit `*`, um jede Seite darunter zu zählen: `/recipes/*` zählt
`/recipes/lasagna` und `/recipes/soup/winter`, nicht aber `/recipes` selbst. Ein `*` kann nur am
Ende stehen.

Ein Seitenziel braucht Seitenaufrufe. Das Script-Tag sendet sie, das Paket ebenfalls mit
`pageViews: "history"`; siehe [auf einer Website installieren](/de/guide/install-web#_2-initialise-once).

### Ein erreichter Bildschirm {#a-screen-reached}

Das Ziel einer App kann ein Bildschirm sein, gezählt aus den `screen_view`-Ereignissen, die sie
sendet. Ein Bildschirmziel:

- **Name**: Einstellungen geöffnet
- **Zählt**: Einen Bildschirm
- **Bildschirm**: `Settings`

Beenden Sie den Bildschirm mit `*`, um jeden Bildschirm zu zählen, dessen Name damit beginnt:
`Settings*` zählt `Settings` und `Settings › Account`. Ein `*` kann nur am Ende stehen. Siehe
[Bildschirme](/de/guide/install-app#screens) zum Senden.

## Umsatz {#revenue}

Ein Ereignisziel kann außerdem eine Eigenschaft des Ereignisses als Umsatz aufsummieren: etwa den
Betrag eines Kaufs. Geben Sie unter **Umsatzeigenschaft** die Eigenschaft an, etwa `amount`, und
wählen Sie die **Währung**, in der sie angegeben ist. Senden Sie den Betrag in der Haupteinheit der
Währung, als Zahl oder als Text, der sich als Zahl lesen lässt:

```js
analytics.track("checkout_completed", { amount: 19.99 });
```

Das Ziel zeigt dann seinen Umsatz neben seinen Conversions, und jede Aufschlüsselung mit gewähltem
Ziel zeigt den jeder Zeile: welche Kampagne, Quelle oder Einstiegsseite das Geld brachte, nicht nur
die Menschen. Ein Ziel hat eine Währung, und Beträge werden so aufsummiert, wie sie gesendet wurden,
nie umgerechnet; ein Shop, der in zwei Währungen verkauft, legt für jede ein Ziel an. Ein Ereignis
ohne brauchbaren Betrag zählt trotzdem als Conversion und fügt dem Umsatz nichts hinzu.

Ein Umsatzwert aus weniger als 5 Conversions erscheint als Strich, im Dashboard, in der CSV und über
MCP: Bei einem einzigen Käufer wäre der Umsatz einer Zeile das, was diese Person bezahlt hat. Senden
Sie nur den Betrag, nie eine Bestellnummer oder etwas über den Käufer. Den Umsatz hinzuzufügen, zu
ändern oder zu entfernen ändert, was das Ziel zählt, sodass sein Verlauf ab den letzten 90 Tagen
neu beginnt.

## Ein Ziel lesen {#reading-a-goal}

Jedes Ziel zeigt:

- **Conversions**: die Besuchertage, an denen es erreicht wurde. Wer sich an einem Tag zweimal
  anmeldet, ist eine Conversion; an zwei verschiedenen Tagen zwei.
- **Abschlüsse**: jedes Mal, wenn es erreicht wurde.
- **Conversion-Rate**: Conversions im Verhältnis zu allen Besuchertagen im Zeitraum.
- **Veränderung** gegenüber dem vorherigen gleich langen Zeitraum.

Klicken Sie auf ein Ziel, um seine Conversions nach Quelle oder, bei einer Erweiterung, nach Ort zu
sehen.

## Ein Ziel in jeder Aufschlüsselung {#a-goal-on-every-breakdown}

Quellen, Verweise, Einstiegsseiten, Standorte, Geräte und [Versionen](/de/guide/versions) haben
jeweils über der Tabelle eine Auswahl **Ziel**. Wählen Sie eines, und zwei Spalten kommen zur
Tabelle hinzu: seine Conversions und die Conversion-Rate jeder Zeile. Das Diagramm darüber folgt:
Es zeichnet die Conversion-Rate jeder Zeile im Zeitverlauf oder ihre Conversions, gewählt mit
**Conversion-Rate** und **Conversions** darüber. So beantworten Sie „welche Kampagne brachte
Menschen, die sich registriert haben“ statt nur „welche brachte die meisten Menschen“, und sehen
ein Release, das schlechter konvertiert als das vorherige.

## Wenn sich ein Ziel ändert {#when-a-goal-changes}

Ein neues Ziel wird aus den letzten 90 Tagen an Ereignissen gezählt, den einzigen, die noch
aufbewahrt werden, und die Seite sagt „Die letzten 90 Tage werden gezählt …“, bis das erledigt ist.
Danach wird es stündlich gezählt, solange es existiert.

Ändert man, was ein Ziel zählt, beginnt sein Verlauf erneut ab den letzten 90 Tagen. Umbenennen tut
das nicht. Löschen löscht auch seinen Verlauf. Ein Ziel, das ein Schritt in einem Funnel ist, kann
nicht gelöscht werden, solange der Funnel es verwendet.

## Dann bringen Sie Ziele in eine Reihenfolge {#then-put-goals-in-order}

Zwei bis acht Ziele in der Reihenfolge, in der Menschen sie erreichen, ergeben einen
[Funnel](/de/guide/funnels): wie viele Besucher vom einen zum nächsten gingen.
