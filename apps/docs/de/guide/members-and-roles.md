---
description: Menschen in ein Konto einladen, was jede Rolle darf und wie der letzte Admin geschützt ist.
source: 08b110464c41754f
---

# Mitglieder und Rollen

In der kostenlosen Testphase fasst ein Konto 5 Personen, offene Einladungen mitgezählt: Sie und vier weitere.
Eine Einladung zu widerrufen oder ein Mitglied zu entfernen macht einen Platz frei. Ein Konto
mit einem bezahlten Tarif hat unbegrenzt viele Mitglieder.

Ein Login kann zu mehreren Konten gehören. Wechseln Sie zwischen ihnen über den Kontonamen oben in
der Seitenleiste.

## Rollen {#roles}

Jedes Mitglied hat in jedem Konto, zu dem es gehört, eine von drei Rollen.

| Aktion | Lesen | Schreiben | Admin |
|---|---|---|---|
| Jeden Bericht und jede Projekteinstellung ansehen | ✓ | ✓ | ✓ |
| Den Schreibschlüssel eines Projekts sehen | ✓ | ✓ | ✓ |
| Mitglieder und offene Einladungen sehen | ✓ | ✓ | ✓ |
| Ein Projekt anlegen; einen Schreibschlüssel erneuern | | ✓ | ✓ |
| Ein Projekt löschen | | | ✓ |
| Menschen einladen; Rollen ändern; Mitglieder entfernen | | | ✓ |
| Domains hinzufügen und bestätigen | | | ✓ |
| Das Konto umbenennen oder löschen | | | ✓ |

Auch die Abrechnung wird nur Admins vorbehalten sein, wenn sie kommt. Bis dahin ist jedes Konto in
der kostenlosen Testphase.

Den Schreibschlüssel zu sehen ist kein Vorrecht, das es zu schützen lohnt: Er ist [absichtlich
öffentlich](/de/guide/projects#the-write-key), und jeder, der Ihre Erweiterung installiert hat,
kann ihn lesen.

Ein Konto hat immer mindestens einen Admin. Der letzte Admin kann weder austreten noch entfernt
noch herabgestuft werden, bis jemand anderes zum Admin gemacht wurde.

## Jemanden einladen {#inviting-someone}

Unter **Konto → Mitglieder** wählt ein Admin **Jemanden einladen** und gibt eine E-Mail-Adresse und
eine Rolle ein. Lesen ist voreingestellt, weil es das Sicherste ist, was man versehentlich vergeben
kann.

Einladen wartet, bis Ihre eigene E-Mail-Adresse bestätigt ist. Bis dahin sagt das Dashboard das,
mit einem Button, der einen neuen Bestätigungslink sendet.

AnalyticsTrend schickt die Einladung per E-Mail an diese Adresse, mit dem Konto, der Rolle und
Ihnen, und eine Antwort darauf geht an Sie. Die Ansicht sagt, ob die E-Mail hinausging, und zeigt
den Link in jedem Fall einmal an, damit Sie ihn selbst senden können, falls die E-Mail im Spam
landet. Der Link:

- funktioniert einmal, 7 Tage lang;
- funktioniert nur für die Adresse, für die er erstellt wurde;
- hört auf zu funktionieren, sobald Sie **Widerrufen** wählen.

**Link erneuern** und **Widerrufen** stehen im Menü am Ende der Zeile jeder offenen Einladung.
**Link erneuern** erstellt einen neuen Link mit neuen 7 Tagen, sendet ihn per E-Mail und macht den
alten ungültig.

Damit Einladungen nicht zum Mittel werden, das Postfach eines Fremden zu füllen, schreibt
AnalyticsTrend aus einem Konto höchstens dreimal am Tag an eine Adresse, ein Konto insgesamt
höchstens 50-mal am Tag und alle Konten zusammen höchstens 200-mal am Tag. Über eine dieser
Grenzen hinaus wird der Link trotzdem erstellt und angezeigt, nur nicht per E-Mail gesendet.

Ist das Konto eine [Organisation](/de/guide/organizations), verlangt das Einladen einer Adresse
außerhalb ihrer bestätigten Domains zuerst eine Bestätigung, und das Mitglied wird als **Extern**
gekennzeichnet.

## Eine Einladung annehmen {#accepting-an-invitation}

Der Link zeigt das Konto, die Rolle und wer ihn gesendet hat.

- **Noch kein Login:** Wählen Sie ein Passwort, und Sie sind drin. Kein Einladungscode nötig.
  Eine Bestätigungs-E-Mail folgt, und das Einladen anderer wartet darauf, denn wer Sie eingeladen
  hat, hat den Link ebenfalls gesehen.
- **Bereits ein Login:** Melden Sie sich an, und die Einladung fügt das Konto zu Ihren bisherigen
  hinzu.
- **Als jemand anderes angemeldet:** Die Seite sagt, für welche Adresse die Einladung ist. Melden
  Sie sich ab und mit dieser Adresse wieder an.

## Rollen ändern und Mitglieder entfernen {#changing-roles-and-removing-members}

Ein Admin ändert die Rolle von jedem mit **Bearbeiten** im Menü am Ende seiner Zeile und entfernt
ihn mit **Entfernen** im selben Menü, das vorher nachfragt. Ein entferntes Mitglied behält sein
Login und seine anderen Konten; es sieht nur dieses nicht mehr. Um selbst aus einem Konto
auszutreten, nutzen Sie **Konto → Allgemein**.

### Die Zwei-Faktor-Anmeldung eines Mitglieds zurücksetzen {#resetting-a-member-s-two-factor-sign-in}

Die Spalte **Zwei-Faktor** zeigt die Zwei-Faktor-Anmeldung jedes Mitglieds: **Eingeschaltet**,
**Noch nicht eingerichtet** bei jemandem, der sich seit ihrer Einführung nicht angemeldet hat, oder
**Zurückgesetzt am** und ein Datum, solange ein per E-Mail angefordertes Zurücksetzen wartet. Für
ein Mitglied, das seinen Authenticator und seine Wiederherstellungscodes verloren hat, wählt ein
Admin in seinem Menü **Zwei-Faktor-Anmeldung zurücksetzen** und bestätigt: Das Mitglied wird überall
abgemeldet und richtet bei der nächsten Anmeldung einen neuen Authenticator ein. Sein Passwort ist
weiterhin nötig, sodass ein Zurücksetzen nie jemand anderen hereinlässt. Ein Login ist in jedem
Konto, zu dem es gehört, dieselbe Person, also gilt das Zurücksetzen überall, wo sie sich anmeldet.

Wenn ein Mitglied per E-Mail ein Zurücksetzen anfordert, erhält jeder Admin seiner Konten eine
E-Mail, und das Zurücksetzen wartet 7 Tage. Kommt es Ihnen nicht richtig vor, wählen Sie in seinem
Menü **Zurücksetzung abbrechen**. Ihre eigene Zwei-Faktor-Anmeldung finden Sie unter
**Konto → Allgemein**. Siehe [Anmelden und abmelden](/de/guide/accounts#signing-in-and-out).

## Zugriffstokens {#access-tokens}

Ein persönliches Zugriffstoken lässt einen KI-Assistenten die Berichte dieses Kontos per MCP lesen
und, wenn sein Besitzer es so wählt, Projekte anlegen sowie Ziele und Funnels anlegen und ändern.
Admins können jederzeit eines erstellen. Alle anderen können es, sobald ein Admin es ihnen erlaubt:
Unter **Konto → Mitglieder** zeigt die Spalte **Zugriffstokens**, ob jedes Mitglied sie verwenden
darf, und **Bearbeiten** im Menü des Mitglieds hat den Schalter **Zugriffstokens erlauben**.

Ausschalten löscht sofort die Tokens dieses Mitglieds in diesem Konto, wie es auch das Entfernen
tut. Ebenso, wenn ein Admin auf Schreiben oder Lesen gesetzt wird; erlauben Sie ihm danach
Zugriffstokens, damit er neue erstellen kann. Ein Admin sieht die Tokens jedes Mitglieds unter
**Konto → Zugriffstokens** und kann jedes davon widerrufen. Ein Token kann nie mehr als die Rolle
seines Besitzers: Das Token eines Mitglieds mit Lesen liest nur. Siehe
[einen KI-Assistenten verbinden](/de/guide/connect-ai).
