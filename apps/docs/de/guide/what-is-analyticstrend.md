---
description: "Was AnalyticsTrend ist: datenschutzfreundliche Produktanalyse für Websites, Erweiterungen und Apps, mit Ereignissen, Funnels und Retention, ohne Cookies."
source: 71cb03ca89b55af4
---

# Was ist AnalyticsTrend?

Datenschutzfreundliche Produktanalyse für Websites, Browsererweiterungen sowie mobile, Desktop-
und Server-Apps. Sie beantwortet, was Menschen in Ihrem Produkt tatsächlich tun, welche Wege sie
gehen und wie viele von ihnen wiederkommen, ohne etwas darüber zu erfassen, wer sie sind. Eine
Website installiert das Web-SDK oder ein einziges Script-Tag, eine Browsererweiterung das
Erweiterungs-SDK, und eine iOS-, Android-, Desktop-, Server- oder Spiele-App sendet dieselben
Ereignisse per HTTP, ganz ohne SDK: siehe [In einer App installieren](/de/guide/install-app). Alle
melden an dasselbe Dashboard, sodass ein Produkt und die Website, die es verkauft, in einem Konto
liegen können.

## Warum kein allgemeines Analysetool {#why-not-a-general-analytics-tool}

Zwei Gründe, und der erste betrifft nur Erweiterungen. Ein herkömmliches Analyse-Snippet lädt
zur Laufzeit weiteres JavaScript von den Servern des Anbieters nach, und das ist die Ausführung
von Remote-Code. Das Manifest V3 von Chrome verbietet es grundsätzlich, und die Prüfer der
Mozilla-Add-ons lehnen es von Hand ab. Eine Erweiterung, die eines enthält, wird nicht nur
langsamer freigegeben: Sie wird abgelehnt, und der Grund wird oft in Worten genannt, die die
Ursache nicht benennen.

Dieses SDK ist ein Paket, das Sie mitbündeln. Zur Laufzeit wird nichts nachgeladen.

Der zweite Grund gilt für beide. Allgemeine Analysetools identifizieren Menschen — mit einem
Cookie, einem Geräte-Fingerprint oder beidem —, und genau das bringt einer Website ein
Cookie-Banner ein und sorgt dafür, dass Prüfer die Datenschutzangaben einer Erweiterung zweimal
lesen. Hier identifiziert nichts irgendjemanden, und es gibt keine Cookies. Standardmäßig
speichert eine Website sogar gar nichts auf dem Gerät. Eine Erweiterung oder eine App, oder eine
Website mit eingeschalteter Speicherung, hält die unten beschriebene zufällige Kennung, und an
manchen Orten, darunter in der EU, kann das für sich genommen eine Einwilligung erfordern; siehe
[Wann Sie die Speicherung einschalten](/de/guide/storage) und [Analyse ohne
Cookies](/de/articles/cookieless-analytics).

## Was es erfasst {#what-it-collects}

- Auf einer Website standardmäßig gar keine Kennung: Jeder Besucher wird über einen Hash aus dem
  Geheimnis des Tages, dem Projekt, der IP-Adresse und dem User-Agent gezählt. Das Geheimnis
  wird am Ende des Tages gelöscht, ein Besucher ist also nur einen Tag lang bekannt und lässt
  sich weder zu einem anderen Tag noch zu einer anderen Website verfolgen. Siehe [Wann Sie die
  Speicherung einschalten](/de/guide/storage).
- In einer Erweiterung oder einer App, oder auf einer Website mit eingeschalteter Speicherung,
  eine zufällige Kennung, beim ersten Start erzeugt und im eigenen Speicher gehalten. Sie wird
  aus nichts abgeleitet, was das Gerät oder die Person betrifft, und gilt nur für Sie, sodass
  sie mit keiner anderen Erweiterung und keiner anderen Website verknüpft werden kann.
- Die Ereignisnamen, die Sie senden möchten, mit den Eigenschaften, die Sie anhängen.
- Ein Land, ermittelt aus der IP-Adresse der Anfrage, wonach die Adresse verworfen statt
  gespeichert wird. In 21 Ländern erfasst es außerdem die Region: einen Bundesstaat, eine
  Provinz oder ein Territorium aus einer festen Liste. Nie eine Stadt. Die einzigen Städte, die
  erscheinen, sind die wenigen, die selbst Bundesstaaten oder Provinzen sind, etwa
  Washington, D.C., Berlin oder Mexiko-Stadt. Die Länder sind Argentinien, Australien,
  Österreich, Belgien, Brasilien, Kanada, Dänemark, Frankreich, Deutschland, Indien, Irland,
  Italien, Japan, Mexiko, die Niederlande, Norwegen, Polen, Spanien, Schweden, das Vereinigte
  Königreich und die Vereinigten Staaten. Überall sonst nur das Land.
- Die Browserfamilie, die Betriebssystemfamilie und der Gerätetyp, etwa Firefox auf Android auf
  einem Smartphone, gelesen aus dem User-Agent der Anfrage, der danach verworfen wird. Eine native
  App, deren User-Agent keines davon nennt, gibt ihre Betriebssystemfamilie und ihren Gerätetyp
  selbst an, aus denselben Listen. Nie eine Version: Jedes weitere Detail würde einen Browser
  leichter herausfinden lassen.
- Die Sprache, in der der Browser Seiten anfordert, als Hauptsprache wie Portugiesisch, gelesen
  aus dem Accept-Language-Header der Anfrage, der danach verworfen wird. Nie der Regionsteil
  (das BR in pt-BR) oder der Rest der Präferenzliste.
- Die Version Ihrer Erweiterung, Website oder App, wenn eine gesendet wird: Eine Erweiterung
  sendet die Version ihres Manifests. Das ist Ihre eigene Versionsnummer, nie etwas über das
  Gerät oder die Person.

Aus einer App der Name jedes Bildschirms, den sie zeigt, so wie die App ihn nennt, wenn sie ein
`screen_view` sendet: nie etwas über die Person.

Datenverkehr von Suchmaschinen-Crawlern und Headless-Browsern wird verworfen, bevor er
gespeichert wird, sodass er nie als Besucher zählt. Auf Websites wird ein Browser, der Global
Privacy Control sendet, überhaupt nicht gezählt, es sei denn, Sie schalten das aus.
Erweiterungen beachten es ebenfalls, wo der Browser eine Erweiterung das Signal sehen lässt.

Auf Websites erfasst das SDK ab `@analyticstrend/web` 0.2.0 außerdem, woher ein Besuch kam und
zwischen welchen Seiten er wechselte, damit Traffic-Quellen und Seitenfluss funktionieren, ohne
dass Sie Code schreiben:

- Den **Hostnamen** der verweisenden Website — `thatblog.com`, nie eine vollständige URL.
  Browser senden zwischen Origins ohnehin nur den Hostnamen.
- Die Kampagnenparameter der Einstiegs-URL: `utm_source`, `utm_medium`, `utm_campaign`,
  `utm_content`, `utm_term` sowie `ref` oder `source`.
- Den **Namen** eines Werbeklick-Parameters (`gclid`, `msclkid`, `fbclid`), wenn einer vorhanden
  ist — nie seinen Wert, ein Token je Klick, das nichts Nützliches über die Quelle aussagt.
- Den Pfad der aktuellen Seite und bei einem Seitenaufruf den Pfad der vorigen Seite.
- Ab 0.6.0, wie lange eine Seite sichtbar war: eine Anzahl Millisekunden, gesendet, wenn die
  Seite verborgen oder geschlossen wird oder eine Single-Page-App zu einer anderen Seite
  wechselt. Sie trägt keine Identität über das hinaus, was jedes Ereignis schon hat, und aus ihr
  werden Besuchsdauer und Absprungrate gezählt. Nie aus einer Erweiterung.

Nur diese Parameternamen werden gelesen. Der Rest des Query-Strings wird nie angesehen, was
wichtig ist, weil Query-Strings regelmäßig E-Mail-Adressen und Einmal-Tokens enthalten. Wenn Sie
lieber nichts davon haben möchten, schaltet `init({ autoCapture: false })` das Ganze ab; siehe
die [Web-SDK-Referenz](/de/reference/web-sdk#what-is-captured-automatically).

Ab 0.5.0 kann eine Website außerdem Link-Ereignisse einschalten, jedes aus, bis sie es tut: den
**Hostnamen** einer anderen Website, zu der ein Besucher einem Link folgt, nie die Adresse der
Seite; den **Namen** einer Datei, die er herunterlädt; und dass er einen E-Mail- oder
Telefonlink angetippt hat, nie die Adresse oder Nummer. Siehe
[Link-Ereignisse](/de/reference/web-sdk#link-events).

Ab 0.7.0 kann eine Website außerdem Formularübermittlungen einschalten, aus, bis sie es tut: ein
Ereignis `form_submit` bei jedem Absenden eines Formulars, mit `$form`, der eigenen `id` oder dem
`name` des Formulars. Nie ein Feld, was eingegeben wurde oder wohin das Formular gesendet wird.
Siehe [Formularübermittlungen](/de/reference/web-sdk#form-submissions).

Ziele und Funnels zählen, was ohnehin erfasst wird, und erfassen nichts weiter. Ein Funnel zeigt
nur Summen je Schritt und hält jeden Schritt zurück, den weniger als 5 Besucher erreicht haben.

Jede Berichtstabelle lässt sich als CSV herunterladen. Ein Admin kann außerdem die
Rohereignisse der letzten 90 Tage herunterladen, wobei die Kennung jedes Besuchers durch ein
Token ersetzt ist, das nur innerhalb dieser Datei übereinstimmt.

Ein KI-Assistent kann die Berichte per MCP lesen, verbunden per Anmeldung oder mit einem
persönlichen Zugriffstoken, beides von einem Admin erlaubt und mit Ablauf innerhalb von 6 Monaten:
Er erhält die Summen, die die Ansichten zeigen, nie Rohereignisse oder eine Kennung. Ein
Eigenschaftswert wird ihm nur genannt, wenn mindestens 5 Besucher ihn gesendet haben, und er kann
fragen, ob in den letzten Minuten Ereignisse eingegangen sind, wobei die Antwort nur
Ereignisnamen und Anzahlen enthält. Für eine per Anmeldung verbundene App speichert
AnalyticsTrend den Namen der App und den Host, an den sie zurückleitet, die Hashes ihrer Zugriffs-
und Aktualisierungs-Tokens, den gewählten Zugriff, den Ablauf und die letzte Verwendung, bis Sie oder ein Admin sie widerrufen, dieselbe App sich erneut verbindet, Zugriffstokens für Sie abgeschaltet werden oder Sie das Konto verlassen. Eine abgelaufene Verbindung bleibt als abgelaufen aufgeführt, bis sie entfernt wird. Siehe [einen KI-Assistenten verbinden](/de/guide/connect-ai).

Keine Cookies. Kein dauerhaftes Fingerprinting. Keine gespeicherten IP-Adressen. Nichts darüber,
wer jemand ist, es sei denn, Sie schreiben es selbst in eine Ereigniseigenschaft, worum der
[Leitfaden zur Benennung](/de/guide/naming) Sie bittet, es nicht zu tun.

## Was diese Website misst {#what-this-site-measures}

analyticstrend.com zählt seine eigenen Besuche mit AnalyticsTrend, nach denselben Regeln wie die
Website jedes Kunden: keine Cookies bei Besuchern, nichts, was irgendjemanden identifiziert, und
Seitenpfade, in denen jede ID und jedes Token durch seinen Namen ersetzt ist. Zusätzlich zu den
Seitenaufrufen sendet es diese Ereignisse, von denen keines ein Konto, ein Projekt, eine
E-Mail-Adresse oder etwas Eingegebenes enthält:

- `signed_up`: Ein Konto wurde angelegt.
- `signup_failed`: Das Registrierungsformular wurde zurückgewiesen, nur mit einem groben Grund: ungültige Angaben, eine bereits verwendete Adresse, das Tageslimit oder ein Fehler auf unserer Seite. Ein Formular, in dem das Feld für Bots ausgefüllt ist, wird nicht gezählt.
- `signed_in`: Jemand hat sich angemeldet.
- `sign_in_failed`: Eine Anmeldung wurde zurückgewiesen, nur mit einem groben Grund: falsche Adresse oder falsches Passwort (nie, welches von beiden), zu viele Versuche oder das Feld für Bots. Es verrät nie, ob zur Adresse ein Konto gehört.
- `password_reset_requested`: Das Formular für ein vergessenes Passwort wurde abgeschickt. Ein Formular, in dem das Feld für Bots ausgefüllt ist, wird nicht gezählt.
- `password_reset_completed`: Ein Passwort wurde über einen Link zum Zurücksetzen geändert.
- `email_confirmed`: Die E-Mail-Adresse eines Logins wurde bestätigt.
- `project_created`: Ein Projekt wurde angelegt, mit seiner Art, Website oder Erweiterung.
- `install_code_copied`: Der Installationsbefehl, der Code oder der Schreibschlüssel wurde kopiert, mit der Art des Projekts.
- `first_event_received`: Das erste Ereignis eines Projekts kam an, während seine Übersicht geöffnet war.
- `cta_clicked`: Ein Registrierungs- oder Demo-Button wurde geklickt, mit seiner Position.
- `disclosure_copied`: Das Manifest, der Entwurf oder der Link des Helfers für die Store-Angaben wurde kopiert.
- `outbound_link_clicked`: Einem Link zu einer anderen Website wurde gefolgt; die Website wird nur genannt, wenn sie auf einer kurzen Liste steht.
- `docs_code_copied`: Ein Codeblock in dieser Dokumentation wurde kopiert.
- `article_finished`: Das Ende eines Artikels wurde erreicht.

Registrieren, Anmelden oder ein Projekt anlegen setzt ein Cookie, `at_just`, das sagt, was davon
gerade passiert ist. Es hält eine Minute und wird entfernt, sobald die nächste Seite es gelesen
hat.

## Im Team arbeiten {#working-as-a-team}

Ein Konto enthält Ihre Projekte und die Menschen, die sie sehen dürfen, jeweils mit der Rolle
Lesen, Schreiben oder Admin, und ein Login kann zu mehreren Konten gehören. Bestätigen Sie die
E-Mail-Domain Ihres Unternehmens, und das Konto wird zu einer Organisation, in der jeder
außerhalb der Domain als Extern gekennzeichnet ist. Siehe [Ihr Konto](/de/guide/accounts),
[Mitglieder und Rollen](/de/guide/members-and-roles) und [Organisationen](/de/guide/organizations).

## Was es kostet {#what-it-costs}

Eine kostenlose Testphase von drei Monaten für jedes neue Konto, ohne Karte. Die Tarife beginnen bei
9 $, 12 CA$ oder 9 € im Monat; siehe [Tarife und Nutzung](/de/guide/plans-and-usage).

## Wo die Daten liegen {#where-the-data-lives}

In Kanada, auf einer Infrastruktur, die wir selbst betreiben.
