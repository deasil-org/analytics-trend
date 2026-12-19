---
description: A API HTTP do coletor, para enviar eventos de uma plataforma sem SDK.
source: c9b7768779f8641d
---

# API HTTP do coletor

Os SDKs são a forma suportada de enviar eventos, e cuidam para você da fila, das novas tentativas e
da deduplicação. Esta página é para todo o resto: um aplicativo mobile, desktop, de servidor ou de
jogo, ou conferir à mão se uma chave de escrita funciona.
[Instalar em um aplicativo](/pt/guide/install-app) mostra o envio a partir de cada plataforma, com
exemplos executáveis.

## `POST /v1/collect` {#post-v1-collect}

```
POST https://analyticstrend.com/v1/collect
Content-Type: application/json
```

Qualquer origem pode chamá-lo de um navegador; a chave de escrita é a única credencial, e ela só
pode [escrever](/pt/guide/projects#the-write-key).

```bash
curl https://analyticstrend.com/v1/collect \
  -H "content-type: application/json" \
  -d '{
    "writeKey": "wk_your_key_here",
    "client": "web",
    "clientVersion": "my-app-1.0.0",
    "anonymousId": "5f0c6c0e-7f7e-4a51-9d0b-1f9f3c1b2a77",
    "events": [
      { "id": "0b6f4c2e-1", "name": "settings_opened", "ts": "2026-09-28T14:03:11.000Z", "props": { "tab": "privacy" } }
    ]
  }'
```

### O lote {#the-batch}

| Campo | Obrigatório | O que é |
| --- | --- | --- |
| `writeKey` | sim | A chave de escrita do projeto. |
| `client` | sim | `"web"`, `"extension"` ou `"app"`: um aplicativo é qualquer coisa que envia sem SDK. |
| `clientVersion` | sim | O que está enviando: a sua própria string de versão serve. Até 64 caracteres. |
| `appVersion` | não | A versão do produto medido, do jeito que você a nomeia, para [Versões](/pt/guide/versions). Até 64 caracteres, guardada como enviada. |
| `anonymousId` | sim, exceto de `web` | Um identificador aleatório por instalação ou navegador, de até 64 caracteres. Um lote `web` pode omiti-lo, para ser contado sem guardar nada no dispositivo. |
| `location` | não | `false` para não guardar país nem região deste lote, como faz um servidor que envia em nome de um usuário. |
| `os` | não | Onde um aplicativo roda, já que o User-Agent de um aplicativo nativo não nomeia nada: `"iOS"`, `"Android"`, `"macOS"`, `"Windows"`, `"Linux"` ou `"ChromeOS"`. Usado só quando o User-Agent não nomeia nenhum sistema. |
| `deviceType` | não | `"mobile"`, `"tablet"` ou `"desktop"`. Usado só junto com `os`. |
| `events` | sim | De 1 a 100 eventos. |

`anonymousId` é como o AnalyticsTrend conta as pessoas, então gere-o uma vez, de forma aleatória,
guarde-o e envie sempre o mesmo. Nunca use um endereço de e-mail, um id de conta nem qualquer outra
coisa que identifique uma pessoa: isso tornaria os seus dados pessoais, e poderia ser cruzado com
outros dados de um jeito que um valor aleatório não pode.

Um lote `web` sem `anonymousId` é contado como um site com o armazenamento desativado: por um
hash do segredo do dia, do projeto, do endereço IP e do User-Agent, só para aquele dia. Veja
[Quando ativar o armazenamento](/pt/guide/storage).

### Cada evento {#each-event}

| Campo | Obrigatório | O que é |
| --- | --- | --- |
| `name` | sim | Corresponde a `^[a-z0-9_]{1,64}$`. Veja [os nomes](/pt/guide/naming). |
| `ts` | sim | Quando aconteceu, como um carimbo de data e hora ISO 8601, a menos de 7 dias de agora. |
| `id` | não | Um id único para este evento, de até 64 caracteres. Envie o mesmo id quando tentar de novo. |
| `props` | não | Um objeto com as suas próprias propriedades, de até 2.048 bytes em JSON. |

A entrega por uma rede é pelo menos uma vez: uma requisição pode dar certo e a resposta dela se
perder mesmo assim. Com um `id`, o coletor guarda o evento uma única vez, não importa quantas vezes
ele chegue, então sempre envie um e mantenha-o igual entre as tentativas.

As chaves que começam com `$` são reservadas para o que os próprios SDKs capturam. Só as
documentadas, como `$path` e `$referrer`, são aceitas; qualquer outra chave `$` faz o evento ser
recusado. Um aplicativo envia uma por conta própria: `$screen`, a tela que ele mostra, em um evento
`screen_view` (veja [Telas](/pt/guide/install-app#screens)).

`page_engagement` é o registro do SDK web de quanto tempo uma página ficou visível, com
`$engaged_ms`: um número inteiro de milissegundos de 1.000 a 1.800.000. Um `$engaged_ms` fora desse
intervalo, ou em qualquer outro evento, é descartado e o evento mantido. O evento é guardado, usado
para a duração das visitas e a taxa de rejeição, e não é contado em nenhum outro lugar: não é um
evento dos seus relatórios, nem uma etapa, nem uma meta, e nunca torna um visitante ativo.

`form_submit` é o registro do SDK web de que um formulário foi enviado, a partir da 0.7.0 e só
quando o site ativa `formSubmissions`, com `$form`: o `id` do formulário, ou o `name` dele quando
não tem id, até 64 caracteres. Nunca um campo, um valor nem o endereço para onde o formulário é
enviado. Veja [os envios de formulários](/pt/reference/web-sdk#form-submissions).

### Respostas {#responses}

| Status | Significado | Tentar de novo? |
| --- | --- | --- |
| `202` | Aceito. O corpo diz o que foi guardado e o que não foi. | Não |
| `400` | O próprio lote está malformado: sem chave de escrita, um `client` inválido, nenhum evento ou mais de 100. | Não |
| `401` | Chave de escrita desconhecida: errada ou trocada. | Não |
| `402` | A conta está há 30 dias sem plano desde o fim do teste ou da assinatura. Nada é guardado. Veja [Quando um teste termina](/pt/guide/plans-and-usage#when-a-trial-ends). | Não |
| `408`, `429`, `5xx` | Tente de novo mais tarde, com os mesmos ids de evento. Um `429` significa que o projeto enviou mais de 50 eventos por segundo, ou um mesmo endereço mais de 10; o cabeçalho `Retry-After` dele diz quantos segundos esperar. | Sim |

Um `202` não prova que todo evento foi guardado. Um evento ruim não faz o lote ser recusado:

```json
{
  "accepted": 1,
  "rejectedNames": ["event_number_201"],
  "invalidEvents": [{ "index": 2, "error": "event ts must be an ISO timestamp for event opened" }]
}
```

- `accepted` conta os eventos guardados por esta requisição. Uma duplicata reenviada não é contada
  de novo.
- `rejectedNames` são os nomes recusados porque o projeto já tem 200 distintos.
- `invalidEvents` são os eventos que falharam na validação, pela posição deles em `events`.
- `filtered: "bot"` significa que a requisição veio de um rastreador ou de um navegador headless, e
  nada nela foi guardado. Uma requisição de uma biblioteca HTTP como curl ou Node nunca é tratada
  como bot, já que enviar de um servidor é suportado; ela só não registra navegador nem
  dispositivo.
- `filtered: "origin"` significa que o projeto lista quem pode enviar eventos para ele, e o
  `Origin` desta requisição não está na lista, ou ela não tinha um. Nada nela foi guardado. Veja
  [Limitar quais sites podem enviar eventos](/pt/guide/projects#limit-which-sites-can-send-events).
- `filtered: "paused"` significa que a conta passou do ponto de pausa neste mês, e nada da
  requisição foi guardado até o dia primeiro do mês seguinte ou um plano maior, como em
  `{ "accepted": 0, "rejectedNames": [], "invalidEvents": [], "filtered": "paused" }`. Veja
  [Quando a coleta pausa](/pt/guide/plans-and-usage#when-collection-pauses).

## `GET /v1/uninstall` {#get-v1-uninstall}

Usado pelo SDK de extensões como a página que um navegador abre quando uma extensão é removida, com
`k` definido como a chave de escrita e `u` como o identificador anônimo. Ele responde `204`, seja o que for
que receba, a menos que o projeto tenha uma página de desinstalação: então, depois de contar a
desinstalação, responde `302` para essa página, exatamente como foi salva, sem levar nada da
consulta e sem referenciador. Veja [Abrir uma página depois de uma desinstalação](/pt/guide/projects#after-an-uninstall).

## O que o coletor deduz de cada requisição {#what-the-collector-works-out-from-each-request}

Além do lote, o coletor lê três coisas de uma requisição, guarda só o que deduz delas e descarta o
resto:

- **O endereço IP**, para um país, e em 21 países uma região: um estado, uma província ou um
  território de uma lista fixa, nunca uma cidade. O endereço em si não é guardado.
- **Os cabeçalhos `User-Agent` e `Sec-CH-UA`**, para uma família de navegador, uma família de
  sistema operacional e um tipo de dispositivo, nunca uma versão. Os cabeçalhos em si não são
  guardados. Quando eles não nomeiam nenhum sistema, como os de um aplicativo nativo, os `os` e
  `deviceType` do lote são usados no lugar, e nenhum navegador é registrado.
- **O cabeçalho `Accept-Language`**, para o idioma principal do navegador, como `pt` a partir de
  `pt-BR,pt;q=0.9`, de uma lista fixa de códigos. O cabeçalho em si não é guardado.

Nada mais da requisição é mantido. O log de requisições registra só o método e a rota. A lista
completa do que é coletado está em [O que ele coleta](/pt/guide/what-is-analyticstrend#what-it-collects).

## Limites {#limits}

Todo limite que o coletor aplica está na página de [limites](/pt/reference/limits).
