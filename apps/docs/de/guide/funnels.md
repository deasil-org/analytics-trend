---
description: Wie Sie einen Funnel aus Zielen bauen, sein Fenster wählen und lesen, wie viele Besucher bei jedem Schritt weitergemacht haben, mit einem durchgerechneten Beispiel.
source: f58203c3f6f449f7
---

# Funnels

Ein Funnel sind zwei bis acht [Ziele](/de/guide/goals) in der Reihenfolge, in der Menschen sie
erreichen, etwa die Preisseite sehen, eine Registrierung beginnen und sie abschließen. Er zeigt,
wie viele Besucher jeden Schritt nach dem vorherigen erreicht haben und welcher Anteil von ihnen
weitergemacht hat, damit Sie sehen, wo Menschen aufhören.

Ein Projekt kann bis zu 10 Funnels haben. Mitglieder mit Schreiben oder Admin bauen sie auf der
Seite **Funnels** des Projekts; jeder, der das Projekt lesen kann, sieht sie.

## Ein durchgerechnetes Beispiel {#a-worked-example}

Eine Website möchte wissen, wie viele Besucher, die sich ihre Preise ansehen, sich anschließend
registrieren.

**1. Machen Sie jeden Schritt zu einem Ziel.** Fügen Sie unter **Ziele** drei hinzu:

| Ziel | Zählt |
| --- | --- |
| Preise angesehen | Eine Seite: `/pricing` |
| Registrierung begonnen | Ein Ereignis: `signup_started` |
| Registrierung abgeschlossen | Ein Ereignis: `signup_completed` |

Die beiden Ereignisse kommen aus dem eigenen Code der Website, wie unter
[Ereignisse erfassen](/de/guide/events):

```js
analytics.track("signup_started");
// …and once the account exists:
analytics.track("signup_completed", { plan: "starter" });
```

**2. Bauen Sie den Funnel.** Drücken Sie unter **Funnels** auf **Neuer Funnel**, benennen Sie ihn
„Von den Preisen zur Registrierung“ und wählen Sie die Schritte der Reihe nach: **Schritt 1**
Preise angesehen, **Schritt 2** Registrierung begonnen, **Schritt 3** Registrierung abgeschlossen.
Lassen Sie die übrigen Schritte auf **Keine**. Wählen Sie unter **Innerhalb von** **1 Tag**.

**3. Lesen Sie ihn.** Mit erfundenen Zahlen:

| Schritt | Besucher | Vom ersten Schritt | Vom Schritt davor |
| --- | ---: | ---: | ---: |
| 1. Preise angesehen | 1.200 | — | — |
| 2. Registrierung begonnen | 300 | 25,0 % | 25,0 % |
| 3. Registrierung abgeschlossen | 240 | 20,0 % | 80,0 % |

- **Besucher**: wie viele diesen Schritt nach dem vorherigen erreicht haben, innerhalb des Fensters.
- **Vom ersten Schritt**: diese Zahl als Anteil der Besucher von Schritt 1.
- **Vom Schritt davor**: als Anteil des Schritts direkt darüber. Der größte Einbruch hier, von den
  Preisen zum Beginn der Registrierung, ist die Stelle, an der Sie zuerst hinsehen sollten.

## Das Fenster {#the-window}

**Innerhalb von** legt fest, wie lange nach dem ersten Schritt die anderen noch zählen: **1 Stunde**,
**1 Tag** oder **7 Tagen**. Ein Besucher, der die Preisseite am Montag gesehen und sich am Freitag
registriert hat, steht im letzten Schritt eines 7-Tage-Funnels, nicht aber eines 1-Tag-Funnels.

Wählen Sie das kürzeste Fenster, das dazu passt, wie Menschen wirklich entscheiden. Ein Kauf, über
den eine Woche nachgedacht wird, braucht 7 Tage; ein in einem Zug ausgefülltes Formular braucht 1
Stunde, und ein längeres Fenster würde jemanden mitzählen, der Tage später aus einem anderen Grund
wiederkam.

## Wie er zählt {#how-it-counts}

- **Schritt 1** ist das erste Mal, dass jeder Besucher ihn im Zeitraum erreicht.
- **Jeder spätere Schritt** ist das erste Mal, dass dieser Besucher ihn nach dem vorherigen Schritt
  erreicht, und nicht später als das Fenster ab Schritt 1. Ein in falscher Reihenfolge erledigter
  Schritt zählt nicht.
- **Filter gelten.** Filtern Sie nach Kanada oder nach den Besuchern einer Kampagne, und der Funnel
  zählt nur deren.
- **Höchstens die letzten 90 Tage.** Funnels zählen aus den Rohereignissen, die 90 Tage aufbewahrt
  werden, sodass ein längerer Zeitraum sagt, ab welchem Tag er zählt.

## Schritte, die weniger als 5 erreicht haben {#steps-reached-by-fewer-than-5}

Ein Schritt, den weniger als 5 Besucher erreicht haben, zeigt „weniger als 5“ statt seiner Zahl,
und seine Prozentwerte zeigen einen Strich. Sonst könnte der Funnel einer kleinen Website jemanden
herausgreifen: Zwei Besucher, die an einem Tag aus einem Land einen Schritt erreicht haben, könnten
zwei Menschen sein, die Sie kennen. Der Funnel zeigt immer nur Summen, nie wer.

Der [CSV-Export](/de/guide/reports#exporting) hält dieselbe Regel ein: Ein zurückgehaltener Schritt
wird als „fewer than 5“ geschrieben, seine Prozentwerte bleiben leer.

## Einen Funnel ändern {#changing-a-funnel}

Ändern Sie seine Schritte, ihre Reihenfolge oder sein Fenster jederzeit: Ein Funnel wird gezählt,
wenn Sie ihn öffnen, aus den bereits vorhandenen Ereignissen, sodass die Änderung sofort sichtbar
ist. Jeder Schritt muss ein anderes Ziel sein.
