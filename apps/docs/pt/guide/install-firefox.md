---
description: "Adicione o AnalyticsTrend a uma extensão do Firefox: o manifesto, o ciclo de vida do segundo plano e o rastreamento de desinstalações que mudam em relação ao Chrome, passo a passo."
source: 429c9b2732388813
---

# Instalar em uma extensão do Firefox

::: tip Usa um framework?
Há guias para [WXT](/pt/guide/install-wxt), [Plasmo](/pt/guide/install-plasmo) e
[CRXJS](/pt/guide/install-crxjs), e um template inicial de WXT que já vem medido.
:::

O SDK é o mesmo que o Chrome usa. O que muda é o manifesto, o ciclo de vida do segundo plano e um
comportamento do rastreamento de desinstalações que quebra em silêncio se você seguir aqui o guia
do Chrome. Por isso esta página é separada.

## 1. Instale o pacote {#_1-install-the-package}

```bash
npm install @analyticstrend/extension
```

::: info Versões
O SDK ainda está abaixo de `1.0.0`, então uma mudança incompatível pode chegar em uma versão
menor. Fixe uma versão exata se isso importa para você.
:::

## 2. Inicialize no script de segundo plano {#_2-initialise-in-the-background-script}

```js
// background.js
import { initBackground } from "@analyticstrend/extension";

const analytics = initBackground({
  writeKey: "wk_your_key_here",
  uninstallTracking: true,
});

analytics.track("extension_started");
```

Idêntico ao Chrome, e isso é proposital. O SDK resolve sozinho o namespace `browser` do Firefox ou
o namespace `chrome` do Chromium, então você não precisa de polyfill nem escreve dois caminhos de
código. O Firefox toleraria aqui um `await` de nível superior, mas o Chrome não executa um service
worker que use um, então código compartilhado entre os dois não deve usá-lo.

A partir do `@analyticstrend/extension` 0.6.0, todo lote leva a `version` do seu manifesto, então
[Versões](/pt/guide/versions) funciona sem mais código.

## 3. Declare o manifesto {#_3-declare-the-manifest}

O Firefox suporta o Manifest V3, mas as páginas de segundo plano são páginas de eventos em vez de
service workers, e o Firefox exige um id de complemento explícito para várias APIs:

```json
{
  "manifest_version": 3,
  "background": { "scripts": ["background.js"], "type": "module" },
  "permissions": ["storage"],
  "browser_specific_settings": {
    "gecko": {
      "id": "your-extension@example.com",
      "strict_min_version": "140.0",
      "data_collection_permissions": {
        "required": ["none"],
        "optional": ["technicalAndInteraction", "locationInfo"]
      }
    }
  }
}
```

Repare em `background.scripts`, e não `background.service_worker`. Um manifesto que traz só a forma
do Chrome carrega no Firefox e nunca executa o seu código de segundo plano, o que aparece como
"nenhum evento" sem nada no console para explicar.

## 4. Declare o que você coleta e respeite a resposta {#_4-declare-what-you-collect-and-respect-the-answer}

Desde novembro de 2025, as novas extensões do Firefox precisam declarar a coleta de dados no
manifesto, e a partir de 2026 a Mozilla exige isso de toda extensão. Análise se enquadra em
`technicalAndInteraction`, que o esquema da Mozilla aceita **apenas como opcional**: o Firefox mostra
isso como uma chave durante a instalação, e a pessoa pode mudá-la depois nas configurações do
complemento.

O Firefox não impõe a resposta tecnicamente. Ele registra a escolha e deixa a extensão respeitá-la,
então um SDK que a ignorasse colocaria em silêncio toda extensão que o usa em desacordo com a
política. Este não ignora: quando a permissão é declarada e não concedida, `track` descarta o
evento em vez de colocá-lo na fila, e nada é guardado nem enviado. Se a pessoa ativá-la depois, o
envio volta sem reiniciar.

Nada disso afeta o Chrome, que não tem uma permissão assim. E só vale se você declarar a permissão:
uma extensão que não declara nada não ofereceu nenhuma chave, então não há o que respeitar e o SDK
envia normalmente.

O coletor também deduz um país, e em alguns países um estado ou uma província, a partir do endereço
de cada requisição. A Mozilla conta isso como `locationInfo`, então o manifesto acima também o
declara, como uma segunda chave opcional. A partir da 0.4.0 o SDK respeita isso sozinho: com a
localização desligada e a análise ligada, os eventos continuam sendo enviados, marcados para que o
coletor não deduza deles nenhum país nem região, e o link de desinstalação leva a mesma escolha.
Desligar a análise continua parando tudo.

Para oferecer um caminho de volta depois que alguém recusar, peça a permissão a partir de um
clique:

```js
import { getBrowserApi, hasDataConsent, ANALYTICS_DATA_PERMISSION } from "@analyticstrend/extension";

button.addEventListener("click", async () => {
  // Firefox refuses a permission request that did not come from a user action.
  await getBrowserApi().permissions.request({ data_collection: [ANALYTICS_DATA_PERMISSION] });
});

// Anywhere you want to show whether analytics are on:
const on = await hasDataConsent(getBrowserApi());
```

O [exemplo simples](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/plain)
faz exatamente isso, no popup dele.

## A diferença no rastreamento de desinstalações {#the-uninstall-tracking-difference}

É essa que pega.

O Chrome lembra uma URL de desinstalação entre reinícios do service worker. **O Firefox não.** A
página de eventos dele precisa chamar `setUninstallURL` de novo a cada execução do script de
segundo plano, ou o rastreamento de desinstalações para de funcionar na primeira vez que a página é
descarregada, o que acontece em cerca de um minuto após a instalação.

Passar `uninstallTracking: true` para `initBackground` resolve isso, porque `initBackground` roda a
cada início do segundo plano nos dois navegadores. Se em vez disso você chamar
`enableUninstallTracking` por conta própria, chame-o sem condição no nível superior:

```js
// Correct on both browsers.
enableUninstallTracking({ writeKey, anonymousId, endpoint });
```

```js
// Works on Chrome forever. Stops working on Firefox within the minute.
browser.runtime.onInstalled.addListener(() => {
  enableUninstallTracking({ writeKey, anonymousId, endpoint });
});
```

`onInstalled` dispara uma vez. No Chrome, a URL que ele definiu persiste, então o bug nunca
aparece. No Firefox, a página de eventos é descarregada, a URL é esquecida e as desinstalações param
de ser registradas em silêncio, com um painel que parece bem, só que errado.

## Antes de enviar à AMO {#before-you-submit-to-amo}

A Mozilla revisa os complementos à mão, e quem revisa lê o seu código-fonte. A
[página sobre a política das lojas](/pt/guide/store-policy) explica o que eles procuram e o que
escrever na sua declaração de coleta de dados.

## Confira {#verify-it}

Carregue o complemento temporariamente a partir de `about:debugging`, use-o e confira a tela
Eventos do seu painel. Depois remova-o e confirme que chega um evento `uninstall`, já que esse é o
caminho que esta página existe para proteger.

Uma pegadinha se você declarar `technicalAndInteraction`: um complemento temporário nunca passa
pelo fluxo de instalação, então começa com essa permissão **não** concedida, e o SDK, como deve,
não envia nada. Peça a permissão primeiro a partir de um clique, como faz o popup da extensão de
exemplo, ou você vai depurar um silêncio que está funcionando como previsto.
