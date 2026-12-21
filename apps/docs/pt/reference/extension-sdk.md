---
description: "Referência do @analyticstrend/extension, o SDK para extensões do Chrome e do Firefox: initBackground, track, flush, consentimento e rastreamento de desinstalações."
source: 3c066fb4c3dfa82f
---

# Referência do SDK de extensões

`@analyticstrend/extension`. Chromium e Firefox, um único pacote.

## `initBackground(options)` {#initbackground-options}

Chame no nível superior do seu script de segundo plano, a cada início. Devolve um cliente na hora.
Não use `await` nele: o Chrome não executa um service worker que usa `await` de nível superior, e a
extensão então não envia nada.

```js
const analytics = initBackground({
  writeKey: "wk_...",
  uninstallTracking: true,
});
```

| Opção | Tipo | Padrão | Observações |
| --- | --- | --- | --- |
| `writeKey` | `string` | obrigatória | Na tela Configurações do seu painel. Pública por design. |
| `endpoint` | `string` | `https://analyticstrend.com` | Um coletor diferente do próprio AnalyticsTrend. |
| `appVersion` | `string` | a `version` do manifesto | A versão da sua extensão, para [Versões](/pt/guide/versions). A partir da 0.6.0, a do manifesto é enviada quando você não informa nenhuma. |
| `uninstallTracking` | `boolean` | `false` | Registra a URL de desinstalação a cada início. Necessário para funcionar direito no Firefox: veja abaixo. A página que o navegador abre em seguida é escolhida nas configurações do projeto. |
| `onError` | `(error) => void` | nenhum | Só para diagnóstico. Nunca lança erro, nunca muda o comportamento. |
| `respectGlobalPrivacyControl` | `boolean` | `true` | Enquanto o navegador envia Global Privacy Control, nada é enviado nem guardado. Use `false` só a partir de uma posição jurídica bem pensada. Veja [abaixo](#global-privacy-control). |
| `clearDataOnGlobalPrivacyControl` | `boolean` | `false` | Também apaga o identificador e a fila guardados quando o sinal aparece. Ignorado quando o sinal não é respeitado. |
| `consent` | `() => boolean \| Promise<boolean>` | nenhum | A chave liga/desliga da sua própria extensão. Consultada antes de cada evento e de cada envio; qualquer coisa que não seja `true`, um erro ou uma promise rejeitada conta como desligado. Veja [abaixo](#your-own-consent-switch). |

Devolve `{ track, flush, enabled, consentChanged }`, de forma síncrona. O listener de mensagens dele
é conectado antes de a função retornar, então um evento de um content script que acorda um segundo
plano suspenso não se perde. Os eventos são enviados cerca de cinco segundos depois de registrados,
espaçando as tentativas enquanto o coletor está falhando, e o que ainda estiver na fila é enviado
no próximo início do segundo plano.

### Por que `uninstallTracking` fica aqui {#why-uninstalltracking-belongs-here}

O Chrome lembra uma URL de desinstalação entre reinícios do service worker; o Firefox a esquece
quando a página de eventos é descarregada. Registrá-la a partir de `initBackground` significa que
isso acontece a cada início do segundo plano nos dois navegadores, então a diferença deixa de
importar. Registrá-la em vez disso a partir de um handler `onInstalled` funciona para sempre no
Chrome e para de funcionar no Firefox em menos de um minuto.

## Global Privacy Control {#global-privacy-control}

A partir da 0.3.0, o SDK verifica o Global Privacy Control antes de cada evento, junto com o
consentimento de coleta de dados do Firefox, e não envia nada enquanto ele estiver presente. É na
base do melhor esforço: o sinal é pensado para sites, e nem todo navegador o expõe ao segundo plano
de uma extensão.

O identificador só é criado quando a coleta é permitida. A URL de desinstalação é apagada no
momento em que a coleta deixa de ser permitida, pelo sinal ou por um consentimento retirado, e
registrada de novo quando a coleta volta. `await client.enabled()` diz se algo está sendo contado.
As duas opções funcionam como no [SDK web](/pt/reference/web-sdk#global-privacy-control).

## A chave de localização do Firefox {#firefox-s-location-toggle}

A partir da 0.4.0, se o seu manifesto declara `locationInfo` como permissão opcional de coleta de
dados e a pessoa a desligou, os eventos continuam sendo enviados, cada lote marcado com
`location: false`, e o coletor não deduz nenhum país nem região da requisição. O link de
desinstalação leva a mesma escolha. Isso é verificado a cada envio, então uma mudança de ideia vale
sem reiniciar, e `hasLocationConsent(api)` diz a resposta atual. Uma extensão que não a declara, e
toda extensão do Chrome, não é afetada. Veja o [guia de instalação no Firefox](/pt/guide/install-firefox)
para o manifesto.

## O seu próprio botão de consentimento {#your-own-consent-switch}

A partir da 0.5.0, `consent` deixa a configuração da sua própria extensão decidir, em qualquer
navegador. O Chrome não tem uma opção embutida para análise, então é assim que uma extensão
pergunta antes lá.

```js
const analytics = initBackground({
  writeKey: "wk_...",
  uninstallTracking: true,
  consent: async () => (await chrome.storage.local.get("shareUsage")).shareUsage === true,
});

// After the person changes the setting:
analytics.consentChanged();
```

Ela é consultada antes de cada evento e de cada envio, junto com o consentimento do Firefox e o
Global Privacy Control, e todos precisam permitir. Enquanto a resposta for não, os eventos são
descartados em vez de irem para a fila, nenhum identificador é criado e o link de desinstalação é
apagado. Qualquer coisa que não seja `true`, um erro ou uma promise rejeitada conta como não.
`consentChanged()` faz o link de desinstalação seguir uma mudança na hora; não envia nada.

## `client.track(name, props?)` {#client-track-name-props}

Coloca um evento na fila. Devolve uma promise que se resolve quando o evento é gravado.

```js
analytics.track("session_saved", { itemCount: 12 });
```

Não use `await` nisso em um caminho em que uma pessoa está esperando. As operações da fila são
serializadas, então um `track` chamado durante um envio lento espera esse envio terminar. Ele foi
feito para ser chamado e esquecido.

O nome precisa corresponder a `^[a-z0-9_]{1,64}$`. Um nome inválido é informado por `onError` e
nunca entra na fila, então não consegue afetar os eventos que estão na fila ao lado dele.

## `client.flush()` {#client-flush}

Envia tudo o que está na fila. Sempre se resolve, nunca é rejeitada, mesmo com a rede fora do ar, e
é isso que torna seguro chamá-la de um timer sem `catch`.

Você raramente precisa dela. `initBackground` esvazia a fila no início, e a fila se envia sozinha
quando chega a 50 eventos.

## `trackFromContentScript(name, props?)` {#trackfromcontentscript-name-props}

Envia um evento de um content script ou popup para o contexto de segundo plano, que é o dono da
fila.

```js
trackFromContentScript("popup_opened", { source: "toolbar" });
```

Retorna na hora e nunca lança erro. Se nenhum listener de segundo plano estiver ativo (o service
worker ainda está iniciando, ou a extensão está recarregando), o evento é descartado em vez de ir
para a fila, porque um content script não tem onde guardá-lo de forma durável.

## `enableUninstallTracking(options)` {#enableuninstalltracking-options}

Registra a URL de desinstalação diretamente. Prefira `uninstallTracking: true` em
`initBackground`.

```js
enableUninstallTracking({ writeKey, anonymousId, endpoint });
```

Se você mesmo chamá-lo, chame-o sem condição a cada início do segundo plano, nunca dentro de
`onInstalled`.

## `getBrowserApi()` {#getbrowserapi}

Devolve o namespace `browser` do Firefox ou `chrome` do Chromium, o que existir. Lança um erro com
uma mensagem clara fora de um contexto de extensão.

## `getOrCreateAnonymousId(api)` {#getorcreateanonymousid-api}

Lê o identificador guardado, gerando e gravando um na primeira chamada.

É uma verificação seguida de uma ação. Chamá-lo ao mesmo tempo de dois contextos pode gerar dois
identificadores, dos quais um vence. No uso normal não há disputa, porque só `initBackground` o
chama e um navegador roda um único contexto de segundo plano por vez.

## O que o SDK garante {#what-the-sdk-guarantees}

- **Nada se perde em um encerramento.** Os eventos são gravados antes de qualquer envio, então um
  service worker suspenso no meio de um envio não custa nada.
- **Nada é enviado duas vezes.** O progresso é registrado depois de cada lote, então um reinício
  continua em vez de repetir.
- **A fila tem limite.** Com 500 eventos, os mais antigos são descartados, mantendo o comportamento
  mais recente em vez de um começo desatualizado.
- **As novas tentativas se espaçam.** Depois de um envio que falhou, a nova tentativa automática
  espera 30 segundos, então um navegador offline não faz uma requisição por evento.
