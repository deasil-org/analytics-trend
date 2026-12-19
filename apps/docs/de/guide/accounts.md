---
description: Registrieren, anmelden und wie Logins, Konten und Projekte in AnalyticsTrend zusammenhängen.
source: 3ff85fb62f445bf2
---

# Ihr Konto

AnalyticsTrend hält drei Dinge auseinander:

- Ein **Login** sind Sie: eine E-Mail-Adresse und ein Passwort.
- Ein **Konto** ist, wem die Daten gehören: einem Unternehmen, einem Team oder einfach Ihnen. Es
  hat Projekte und Mitglieder.
- Ein **Projekt** ist eine Sache, die Sie messen: eine Website oder eine Browsererweiterung. Es
  gehört zu einem Konto.

Ein Login kann zu mehreren Konten gehören, mit einer anderen [Rolle](/de/guide/members-and-roles)
in jedem. Die freiberufliche Entwicklerin, die die Erweiterungen von drei Kunden instrumentiert,
hat ein Login und drei Konten und sieht nie die Zahlen des einen Kunden, während sie im Konto
eines anderen arbeitet.

## Registrieren {#signing-up}

Jeder kann sich auf analyticstrend.com registrieren. Sie wählen eine E-Mail-Adresse, ein Passwort
mit mindestens 12 Zeichen und einen Namen für Ihr erstes Konto. Sie werden dessen Admin.

Danach folgt eine Bestätigungs-E-Mail. Bis Sie ihren Link öffnen und **Bestätigen** wählen,
können Sie alles außer dem Einladen anderer nutzen. Kommt sie nicht an, bietet das Dashboard an,
eine weitere zu senden: zwei weitere am Tag, drei mit der ersten.

Wer in ein bestehendes Konto eingeladen wird, registriert sich über den
[Einladungslink](/de/guide/members-and-roles#accepting-an-invitation), der beim Beitritt das Login
anlegt. Auch dann folgt eine Bestätigungs-E-Mail, denn wer die Einladung gesendet hat, hat den
Link ebenfalls gesehen.

## Anmelden und abmelden {#signing-in-and-out}

Jedes Login meldet sich mit seinem Passwort und einem 6-stelligen Code aus einer
Authenticator-App an, etwa Google Authenticator, 1Password oder Authy. Sie richten sie bei der
Registrierung oder beim Annehmen einer Einladung ein; ein Login, das vor der Zwei-Faktor-Anmeldung
angelegt wurde, richtet sie bei der nächsten Anmeldung ein. Die Einrichtung zeigt einen QR-Code
und denselben Schlüssel als Text, sodass eine App oder ein Passwortmanager beides übernehmen
kann, und danach zehn **Wiederherstellungscodes**: Bewahren Sie sie sicher auf, denn jeder
meldet Sie einmal an, wenn Sie die App verlieren. Ein Passwortmanager, der den Schlüssel hat,
kann den Code ausfüllen, und das Formular sendet sich selbst ab.

Wenn Sie **Diesem Browser 30 Tage lang vertrauen** ankreuzen, kann dieser Browser den Code bis
dahin überspringen. Ein Passwortwechsel, der Umzug zu einem neuen Authenticator oder
**Vertrauenswürdige Browser vergessen** unter **Konto → Allgemein** beendet dieses Vertrauen
überall. Lassen Sie es an einem gemeinsam genutzten Computer leer.

Unter **Konto → Allgemein** zeigt der Bereich **Zwei-Faktor-Anmeldung**, wie viele
Wiederherstellungscodes noch übrig sind, erstellt neue und zieht Sie zu einem neuen
Authenticator um; jede Aktion verlangt einen aktuellen Code. Die Zwei-Faktor-Anmeldung lässt sich
nicht abschalten.

**Authenticator verloren?** Verwenden Sie einen Wiederherstellungscode. Sind auch die
aufgebraucht, kann ein Admin Ihres Kontos sie unter **Mitglieder** zurücksetzen, und Sie richten
sie bei der nächsten Anmeldung neu ein. Ohne einen Admin, den Sie fragen können, wählen Sie
**Authenticator verloren?** nach Ihrem Passwort: Wir senden Ihnen einen Link per E-Mail, und
sobald Sie ihn bestätigen, wird die Zwei-Faktor-Anmeldung nach 7 Tagen entfernt. Jeder Admin
Ihrer Konten wird informiert und kann es abbrechen, und Sie ebenfalls, indem Sie sich mit einem
Code anmelden. Die Wartezeit ist es, die jemanden aufhält, der nur Ihr Passwort und Ihr
Postfach hat. Kommen Sie auch nicht mehr an Ihre E-Mails, stellen Sie zuerst Ihre
E-Mail-Adresse wieder her.

Eine Sitzung dauert 24 Stunden ab der Anmeldung, egal wie viel sie genutzt wird. Nach 10 falschen
Passwörtern für eine E-Mail-Adresse oder 30 von einer Adresse wartet die Anmeldung 15 Minuten.

Wenn Sie Ihr Passwort vergessen, wählen Sie auf der Anmeldeseite **Passwort vergessen?**. Die
E-Mail enthält einen Link, der einmal funktioniert, eine Stunde lang. An eine Adresse werden
höchstens drei Links pro Stunde gesendet, und die Seite antwortet gleich, ob zur Adresse ein
Login gehört oder nicht, sodass sich damit nicht herausfinden lässt, wer eines hat.

Ein auf diesem Weg gesetztes neues Passwort meldet jede Sitzung ab, die sich mit dem alten
angemeldet hat, und ist damit auch der Weg, einen verlorenen Laptop auszusperren.

## In mehreren Konten arbeiten {#working-in-several-accounts}

Das Konto, in dem Sie arbeiten, steht oben in der Seitenleiste. Wählen Sie es, um zu einem
anderen zu wechseln oder ein neues Konto anzulegen. Ein Konto mit bestätigter E-Mail-Domain ist
dort als **Organisation** markiert; siehe [Organisationen und Domains](/de/guide/organizations).

Ein neues Konto beginnt leer, mit Ihnen als Admin. Auf einer Installation, auf der die
Registrierung per Einladungscode läuft, braucht auch das Anlegen eines Kontos einen Code.

Ein Link zu einem Projekt öffnet sich im Konto dieses Projekts, sodass ein Link, den Ihnen eine
Kollegin schickt, auch dann funktioniert, wenn Sie gerade in einem anderen Konto gearbeitet
haben, solange Sie Mitglied ihres Kontos sind.

## E-Mail-Benachrichtigungen {#email-notifications}

Drei E-Mails können Ihnen Neues über Ihre Projekte bringen, jede von Ihnen für jedes Konto
gewählt, zu dem Sie gehören, unter **Konto → Benachrichtigungen**:

- **Der Wochenbericht.** Eine kurze Zusammenfassung jedes Projekts, das Sie im Konto sehen, montags morgens in
  der Zeitzone des Kontos: Besucher oder Nutzer im Vergleich zur Vorwoche, Ereignisse und die drei
  häufigsten, Installationen und Deinstallationen bei einer Erweiterung, die wichtigsten Quellen
  bei einer Website und ein Link zu jedem Projekt. Er ist aus, bis Sie ihn einschalten, und die
  Projektseite bietet ihn an.
- **Die Warnung bei ausbleibenden Ereignissen.** Eine E-Mail, wenn ein Projekt, das Ereignisse
  empfangen hat, 24 Stunden lang keine mehr bekommt, was meist heißt, dass ein Release das Senden
  kaputt gemacht hat, und eine weitere, wenn wieder Ereignisse ankommen. Sie ist für Admins und
  Mitglieder mit der Rolle Schreiben an und für Leser aus, bis Sie wählen.
- **Die Warnung bei Traffic-Spitzen.** Eine E-Mail an dem Tag, an dem die Besucher eines
  Projekts, oder seine Nutzer, das Doppelte seines üblichen Tages der letzten vier Wochen
  erreichen, mindestens aber 100, stündlich in UTC-Tagen geprüft. Bei einer Website sagt sie,
  woher sie kamen und wo sie landeten. Höchstens eine pro Tag und Projekt, und keine für ein
  Projekt mit weniger als einer Woche Verlauf. An für Admins und Mitglieder mit Schreiben, aus für
  Leser, bis Sie wählen.

Alle drei gehen nur an eine bestätigte Adresse und enthalten Zahlen und Projektnamen, nichts über
die Menschen, die Ihre Projekte messen. Jede hat einen Link, der diese E-Mail für dieses Konto
abschaltet, ohne Anmeldung, und Mail-Apps, die ihren eigenen Abmelde-Button zeigen, verwenden
denselben Link.

## Umbenennen, verlassen und löschen {#renaming-leaving-and-deleting}

Das alles finden Sie unter **Konto → Allgemein**.

- **Umbenennen** des Kontos. Nur Admins. Mitglieder sehen den neuen Namen sofort.
- **Verlassen** des Kontos. Das kann jeder, außer dem letzten Admin, der zuerst jemand anderen
  zum Admin machen muss. Ein Konto ist nie ohne einen.
- **Löschen** des Kontos. Nur Admins, und Sie geben zur Bestätigung seinen Namen ein. Jedes
  Projekt geht mit, mit all seinen Ereignissen und seinem Verlauf. Mitglieder behalten ihre Logins
  und ihre anderen Konten. Jeder Admin erhält eine E-Mail, sobald es gelöscht ist. Das lässt sich
  nicht rückgängig machen.

## Was AnalyticsTrend über Sie speichert {#what-analyticstrend-keeps-about-you}

Ihre E-Mail-Adresse, einen Hash Ihres Passworts, den Schlüssel Ihres Authenticators,
verschlüsselt, Ihre Wiederherstellungscodes, gehasht, die Konten, zu denen Sie gehören, und die
Sprache, in der Sie das Dashboard und seine E-Mails lesen. Nichts über die Menschen, die Ihre
Projekte messen, identifiziert sie; siehe [was es
erfasst](/de/guide/what-is-analyticstrend#what-it-collects).
