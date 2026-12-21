---
description: "Wie Sie Ereignisse und Eigenschaften in AnalyticsTrend benennen: erlaubte Zeichen, das Limit für verschiedene Namen, Zeitstempel und warum nie personenbezogene Daten."
source: 381b28ff890b349d
---

# Ereignisse und Eigenschaften benennen

## Ereignisnamen {#event-names}

Kleinbuchstaben, Ziffern und Unterstriche, bis zu 64 Zeichen: `^[a-z0-9_]{1,64}$`.

```js
analytics.track("popup_opened");
analytics.track("session_saved");
analytics.track("export_failed");
```

Ein Ereignis, dessen Name nicht passt, wird abgelehnt und zurückgemeldet, und der Rest des Stapels
wird trotzdem angenommen. Nichts anderes geht verloren, nur weil ein Name ein Leerzeichen enthielt.

Benennen Sie Ereignisse nach dem, **was passiert ist**, in der Vergangenheitsform, nicht danach, wo
der Code liegt. Ein Name wie `popup_opened` bedeutet auch in sechs Monaten noch etwas.
`handleClick` nicht.

## Das Limit für unterschiedliche Namen {#the-distinct-name-limit}

Ein Projekt kann **200 unterschiedliche Ereignisnamen** ansammeln. Das ist eine bewusste Obergrenze,
und wer sie erreicht, erzeugt fast immer einen Namen, statt ihn zu wählen:

```js
// Wrong. Every user creates a new event name, and the budget is gone in an hour.
analytics.track(`saved_session_${sessionId}`);

// Right. One name, with the varying part as a property.
analytics.track("session_saved", { sessionId });
```

Namen, die nicht mehr verwendet werden, geben ihr Kontingent frei, sobald sie älter sind als das
90-tägige Aufbewahrungsfenster der Rohdaten. Aber das Limit soll diesen Fehler früh auffangen, nicht
umschifft werden.

## Eigenschaften {#properties}

Bis zu 2.048 Byte JSON pro Ereignis, nach der Serialisierung.

```js
analytics.track("export_failed", {
  format: "csv",
  rowCount: 1200,
  reason: "timeout",
});
```

Bevorzugen Sie eine Handvoll Werte mit geringer Kardinalität, nach denen Sie tatsächlich gruppieren
werden. Eine Eigenschaft mit einer Fehlermeldung als Freitext ist eine Eigenschaft, die Sie nie
aggregieren können.

## Nie personenbezogene Daten in Eigenschaften {#never-put-personal-data-in-properties}

Keine E-Mail-Adressen, keine Namen, keine Nutzerkennungen aus Ihrem eigenen System und keine URLs,
die etwas davon enthalten. Das ist nicht nur eine Haltung zum Datenschutz. Es ist das, was Ihre
Erweiterung innerhalb der User Data Policy des Chrome Web Store und ihres Gegenstücks bei Mozilla
hält, behandelt auf der [Seite zu den Store-Richtlinien](/de/guide/store-policy).

Die Kennung, die das SDK erzeugt, ist zufällig und gilt nur für Ihre Erweiterung. Sobald Sie Ihre
eigene Kontokennung an ein Ereignis hängen, haben Sie diese Kennung mit einer Person verknüpft, und
die Angaben, die Sie beim Store gemacht haben, stimmen nicht mehr.

```js
// Never.
analytics.track("signed_in", { email: user.email });

// Fine: a fact about the account, not a way to identify it.
analytics.track("signed_in", { plan: user.plan });
```

## Zeitstempel {#timestamps}

Das SDK versieht jedes Ereignis mit der Zeit, zu der Sie `track` aufrufen, nicht mit der Zeit des
Sendens, sodass ein offline eingereihtes Ereignis die Zeit behält, zu der es wirklich passiert ist.

Ereignisse werden bis zu **sieben Tage** Abweichung von der Uhr des Servers angenommen, in beide
Richtungen. Dieses Fenster deckt einen Laptop ohne Verbindung, einen angehaltenen Service Worker
und eine stark falsch gehende Geräteuhr ab. Darüber hinaus wird ein Ereignis abgelehnt, statt still
unter dem falschen Tag abgelegt zu werden.
