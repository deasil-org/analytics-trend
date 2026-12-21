---
description: "Was Sie dem Chrome Web Store und Mozilla Add-ons über AnalyticsTrend sagen: kein Remote-Code, was erfasst wird, wo die Daten liegen und was es nie tut."
source: 2cca246c7cddb062
---

# Store-Richtlinien und Datenschutz

Analytics für eine Erweiterung ist eine Compliance-Frage, bevor es eine Produktfrage ist. Diese
Seite sagt, was Sie jedem Store angeben, und warum eine Integration von AnalyticsTrend sich ohne
Umstände genehmigen lässt.

## Chrome Web Store {#chrome-web-store}

Zwei Richtlinien zählen.

**Kein entfernter Code.** Manifest V3 verlangt, dass der gesamte ausführbare Code im Paket der
Erweiterung ausgeliefert wird. Ein herkömmliches Analytics-Snippet lädt sein eigenes Skript zur
Laufzeit nach, was entfernter Code und ein Grund zur Ablehnung ist. Dieses SDK ist eine gebündelte
Abhängigkeit. Nichts wird nachgeladen und ausgeführt; der einzige Netzwerkverkehr sind Daten, an
eine dokumentierte Adresse gesendet.

**Die User Data Policy** verlangt, dass Sie angeben, was Sie erheben, es nur wie angegeben nutzen
und sich auf das beschränken, was die beworbene Funktion braucht. Was eine Integration von
AnalyticsTrend erhebt:

| Erhoben | Wie Sie es angeben |
| --- | --- |
| Eine zufällige Kennung, beim ersten Start erzeugt und im eigenen Speicher Ihrer Erweiterung aufbewahrt | Nicht personenbezogen und weder vom Gerät noch von der Person abgeleitet |
| Die Ereignisnamen und Eigenschaften, die Sie senden | Was Sie tatsächlich senden, und das liegt bei Ihnen |
| Ein Land und in 21 Ländern eine Region (ein Bundesstaat, eine Provinz oder ein Territorium), aus der Adresse der Anfrage ermittelt, die danach verworfen wird | Standort, ungefähr: nie genauer als ein Bundesstaat oder eine Provinz |
| Die Browserfamilie, die Betriebssystemfamilie und der Gerätetyp, aus dem User-Agent der Anfrage gelesen, der danach verworfen wird | Nicht personenbezogen; nie eine Version oder ein Modell |
| Die Hauptsprache des Browsers, etwa de, aus dem Accept-Language-Header der Anfrage gelesen, der danach verworfen wird | Nicht personenbezogen; nie eine Region oder die vollständige Liste der Präferenzen |
| Die Version Ihrer Erweiterung, aus ihrem Manifest | Betrifft nicht die Person: Ihre eigene Versionsnummer |

Nichts davon ist personenbezogen, **es sei denn, Sie machen es dazu**, indem Sie Ihre eigenen
Nutzerdaten an Ereigniseigenschaften hängen. Die [Benennungsanleitung](/de/guide/naming) bittet
Sie, das nicht zu tun, und das ist der Grund: Ihre Angaben beschreiben, was das SDK erhebt, und sie
stimmen nicht mehr, sobald Sie eine E-Mail-Adresse in eine Eigenschaft schreiben.

Im Abschnitt zur Datenerhebung des Store-Eintrags gibt eine Integration, die diesen Hinweisen
folgt, **Location** an, für Land und Region, und **User activity**, weil die Ereignisse, die Sie
senden, festhalten, was Menschen in Ihrer Erweiterung tun, und Chromes Beispiele für dieses Feld
Klicks einschließen. Sonst trifft nichts auf der Liste zu: keine personenbezogenen Informationen,
keine Gesundheitsdaten, keine Finanzdaten, keine Authentifizierungsinformationen, keine
persönliche Kommunikation, kein Webverlauf und keine Website-Inhalte. Die
[Hilfe für die Store-Angaben](https://analyticstrend.com/tools/store-disclosure) liefert dieselben
Antworten und den Block für das Firefox-Manifest, für alles, was Ihre Erweiterung sonst noch erhebt.

## Mozilla-Add-ons {#mozilla-add-ons}

Mozilla prüft von Hand, und ein Mensch liest Ihren Quellcode. Das spricht hier für Sie: Eine
gebündelte Abhängigkeit, die eine einzige dokumentierte Anfrage stellt, ist schnell beurteilt,
während ein verschleiertes Snippet, das entferntes Skript nachlädt, genau das ist, was ein Add-on
wochenlang festhält.

Drei Dinge sollten Sie bereithalten.

**Die URL einer Datenschutzerklärung**, Pflicht für jedes Add-on, das Daten übermittelt. Sie muss
sagen, was erhoben wird und wohin es geht.

**Quellcode für die Prüfung.** Liefern Sie einen gebündelten oder minifizierten Build aus, kann
Mozilla nach dem Originalquellcode und Build-Anweisungen fragen. Nichts in diesem SDK steht dem im
Weg. Es gibt keine Verschleierung und kein Nachladen von Code zur Laufzeit.

**Eine Erklärung zur Datenerhebung.** Pflicht für neue Add-ons seit November 2025 und für jedes
Add-on im Laufe des Jahres 2026. Analytics ist `technicalAndInteraction`, die Sprache des Browsers
eingeschlossen, was Mozilla nur als optionale Berechtigung akzeptiert, die als Schalter angezeigt
wird, wenn jemand Ihr Add-on installiert.

Mozilla zählt Land und Region als `locationInfo`, eine eigene Kategorie, also deklarieren Sie sie
ebenfalls als optional. Ab SDK 0.4.0 ist das ein eigener Schalter, der befolgt wird: Wer den
Standort ausschaltet und Analytics eingeschaltet lässt, wird weiter gezählt, ohne Land und Region.

Dieser Schalter ist eine echte Wahl, und Firefox setzt sie nicht für Sie durch: Es speichert die
Antwort und überlässt den Rest Ihrer Erweiterung. Das SDK befolgt sie: Bei Ablehnung wird nichts
gespeichert und nichts gesendet. Auf Firefox ist dieses Produkt für die Person, die Ihr Add-on
installiert, also abwählbar, und Ihre Zahlen dort zählen nur die Menschen, die es eingeschaltet
gelassen haben. Die [Firefox-Installationsanleitung](/de/guide/install-firefox) enthält das
Manifest und den Code, um es später erneut anzubieten.

## Speicherort der Daten {#data-residency}

Die Daten werden in Kanada gespeichert.

## Was das nie tut {#what-this-never-does}

- Keine Cookies.
- Kein Fingerprinting, weder per Canvas noch anders.
- Keine Identität über Erweiterungen oder Websites hinweg. Die Kennung gilt nur für die eine
  Erweiterung oder Website, die sie erzeugt hat, sodass dieselbe Person, die zwei Ihrer Produkte
  nutzt, zwei unverbundene Kennungen ist. Das ist eine Eigenschaft der Bauweise, kein Versprechen
  einer Richtlinie.
- Keine Speicherung von Netzwerkadressen. Eine Adresse wird kurzzeitig verwendet, um ein Land und
  eine Region zu ermitteln, und dann verworfen.
- Keine Zählung eines Firefox-Nutzers, der Analytics in den Einstellungen des Add-ons ausgeschaltet
  hat, und standardmäßig auch nicht eines Browsers, der Global Privacy Control sendet, wo der
  Browser die Erweiterung das sehen lässt. Firefox und Brave tun das; Chrome zeigt das Signal dem
  Hintergrund einer Erweiterung nicht.
- Kein Verkauf und keine Weitergabe von Daten an irgendjemanden.
