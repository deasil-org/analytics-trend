---
description: "Como nomear eventos e propriedades no AnalyticsTrend: os caracteres permitidos, o limite de nomes distintos, os carimbos de data e hora e por que nunca dados pessoais."
source: 381b28ff890b349d
---

# Nomear eventos e propriedades

## Nomes de eventos {#event-names}

Letras minúsculas, dígitos e sublinhados, até 64 caracteres: `^[a-z0-9_]{1,64}$`.

```js
analytics.track("popup_opened");
analytics.track("session_saved");
analytics.track("export_failed");
```

Um evento cujo nome não corresponde é recusado e informado de volta, e o resto do lote é aceito
mesmo assim. Nada mais se perde porque um nome tinha um espaço.

Dê aos eventos o nome do **que aconteceu**, no passado, e não de onde o código fica. Um nome como
`popup_opened` ainda vai fazer sentido daqui a seis meses. `handleClick`, não.

## O limite de nomes distintos {#the-distinct-name-limit}

Um projeto pode acumular **200 nomes de eventos distintos**. É um teto proposital, e chegar a ele
quase sempre significa que um nome está sendo gerado em vez de escolhido:

```js
// Wrong. Every user creates a new event name, and the budget is gone in an hour.
analytics.track(`saved_session_${sessionId}`);

// Right. One name, with the varying part as a property.
analytics.track("session_saved", { sessionId });
```

Os nomes que deixam de ser usados liberam a sua cota quando passam da janela de 90 dias de
retenção dos dados brutos. Mas o limite existe para pegar esse erro cedo, não para ser contornado.

## Propriedades {#properties}

Até 2.048 bytes de JSON por evento, depois da serialização.

```js
analytics.track("export_failed", {
  format: "csv",
  rowCount: 1200,
  reason: "timeout",
});
```

Prefira um punhado de valores de baixa cardinalidade pelos quais você vai de fato agrupar. Uma
propriedade com uma mensagem de erro em texto livre é uma propriedade que você nunca vai conseguir
agregar.

## Nunca coloque dados pessoais em propriedades {#never-put-personal-data-in-properties}

Nada de endereços de e-mail, nomes, identificadores de usuário do seu próprio sistema nem URLs que
contenham qualquer um deles. Não é só uma posição sobre privacidade. É o que mantém a sua extensão
dentro da User Data Policy da Chrome Web Store e do equivalente da Mozilla, tratados na
[página sobre a política das lojas](/pt/guide/store-policy).

O identificador que o SDK gera é aleatório e restrito à sua extensão. No momento em que você anexa
o seu próprio identificador de conta a um evento, você ligou esse identificador a uma pessoa, e a
declaração que você enviou à loja deixa de estar correta.

```js
// Never.
analytics.track("signed_in", { email: user.email });

// Fine: a fact about the account, not a way to identify it.
analytics.track("signed_in", { plan: user.plan });
```

## Carimbos de data e hora {#timestamps}

O SDK registra a hora de cada evento quando você chama `track`, não quando ele é enviado, então um
evento enfileirado offline mantém a hora em que de fato aconteceu.

Os eventos são aceitos com até **sete dias** de diferença do relógio do servidor, para qualquer
lado. Essa janela cobre um notebook offline, um service worker suspenso e um relógio de
dispositivo muito errado. Além disso, um evento é recusado em vez de ser arquivado em silêncio no
dia errado.
