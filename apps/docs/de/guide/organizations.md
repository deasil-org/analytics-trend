---
description: Bestätigen Sie die E-Mail-Domain Ihres Unternehmens, um ein Konto zur Organisation zu machen und Mitglieder außerhalb davon als Extern zu kennzeichnen.
source: 935bb7a36badd561
---

# Organisationen und Domains

Ein Konto wird zur **Organisation**, sobald es eine bestätigte E-Mail-Domain hat. Sonst ändert
sich nichts daran: dieselben Projekte, dieselben Mitglieder, dieselben Rollen.

## Was eine bestätigte Domain bewirkt {#what-a-verified-domain-does}

- Mitglieder und offene Einladungen mit jeder anderen Adresse werden als **Extern · außerhalb von
  acme.com** gekennzeichnet, in Worten und nicht nur farbig.
- Eine Adresse außerhalb der Domain einzuladen verlangt zuerst eine Bestätigung, sodass die
  private Adresse eines Auftragnehmers immer eine Entscheidung ist und nie ein Tippfehler.
- Das Konto ist im Kontowechsler als **Organisation** markiert.

Was sie **nicht** bewirkt: Niemand tritt bei, nur weil er eine Adresse in der Domain hat, und es
ist kein Single Sign-on. Jedes Mitglied wird weiterhin von einem Admin eingeladen.

Eine Subdomain zählt als die Domain: `bob@eng.acme.com` liegt innerhalb von `acme.com`. Ein Konto
kann mehrere Domains bestätigen, etwa nach einer Umbenennung, und jeder in einer davon gehört
dazu.

## Eine Domain hinzufügen {#adding-a-domain}

Unter **Konto → Domains** wählt ein Admin **Domain hinzufügen** und gibt die Domain ein, etwa
`acme.com`. Sie beginnt als **Noch nicht bestätigt**, und es gibt zwei Wege, sie nachzuweisen.

Öffentliche E-Mail-Anbieter wie gmail.com, outlook.com und proton.me können nie beansprucht
werden. Eine Adresse dort sagt nichts darüber, zu welcher Organisation jemand gehört.

## Per DNS bestätigen {#verify-by-dns}

Das braucht keine Freigabe, und die Domain ist bestätigt, sobald der Eintrag gefunden wird.

1. Die Ansicht zeigt einen TXT-Eintrag, jeden Teil mit einem Kopieren-Button:
   - **Name:** `_analyticstrend.acme.com`
   - **Wert:** `analyticstrend-verify=` gefolgt von 32 Buchstaben und Ziffern
2. Fügen Sie bei Ihrem DNS-Anbieter der Domain einen TXT-Eintrag mit diesen Angaben hinzu.
3. Wählen Sie **DNS prüfen**.

::: tip Das Namensfeld will meist weniger als den vollen Namen
Die meisten DNS-Anbieter, darunter Cloudflare, Namecheap, GoDaddy und die Konsole von Route 53,
fügen die Domain für Sie hinzu. Geben Sie als Name oder Host nur `_analyticstrend` ein. Den
ganzen Namen `_analyticstrend.acme.com` einzugeben, endet oft als
`_analyticstrend.acme.com.acme.com`, das nie gefunden wird.
:::

Ein neuer Eintrag kann ein paar Minuten brauchen, bis er erscheint, gelegentlich länger. Findet
die Prüfung nichts, warten Sie und versuchen Sie es erneut; sie kann alle 10 Sekunden einmal
laufen. Um zu sehen, was der Rest der Welt sieht:

```bash
dig +short TXT _analyticstrend.acme.com
# or, on Windows
nslookup -type=TXT _analyticstrend.acme.com
```

Der Eintrag wird nur gelesen, wenn Sie **DNS prüfen** wählen, sodass ihn danach zu entfernen die
Bestätigung der Domain nicht aufhebt. Ihn stehen zu lassen kostet nichts.

## Per Freigabe bestätigen {#verify-by-approval}

Wenn Sie das DNS der Domain nicht ändern können, wählen Sie **Freigabe anfordern**. Ein Operator
von AnalyticsTrend prüft die Anfrage, zusammen damit, wie viele Ihrer Mitglieder bereits eine
Adresse in der Domain haben, das stärkste Zeichen dafür, dass sie wirklich Ihnen gehört. Sie
bekommen die Entscheidung per E-Mail.

Eine abgelehnte Anfrage zeigt den Grund in der Ansicht Domains. Sie können auch nach einer
Ablehnung per DNS bestätigen: Die Entscheidung betraf die Anfrage, und ein veröffentlichter
Eintrag belegt die Kontrolle über die Domain für sich allein.

## Eine Domain entfernen {#removing-a-domain}

**Entfernen** nimmt eine Domain jederzeit aus dem Konto, bestätigt oder nicht. War sie die
einzige bestätigte Domain, hört das Konto auf, eine Organisation zu sein, und die Kennzeichnungen
als Extern verschwinden.
