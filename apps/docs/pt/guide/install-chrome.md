---
description: "Adicione o AnalyticsTrend a uma extensão do Chrome, Edge, Brave, Opera ou Arc: instale o SDK, inicie-o no service worker, declare as permissões e verifique."
source: 7e3249c3e6ec28a6
---

# Instalar em uma extensão do Chrome

::: tip Usa um framework?
Há guias para [WXT](/pt/guide/install-wxt), [Plasmo](/pt/guide/install-plasmo) e
[CRXJS](/pt/guide/install-crxjs), e um template inicial de WXT que já vem medido.
:::

Para navegadores Chromium: Chrome, Edge, Brave, Opera, Arc. O Firefox tem
[o próprio guia](/pt/guide/install-firefox): o SDK é o mesmo, mas o manifesto e o ciclo de vida do
segundo plano diferem o bastante para que seguir a página errada produza uma falha que não se
explica.

## 1. Instale o pacote {#_1-install-the-package}

```bash
npm install @analyticstrend/extension
```

::: info Versões
O SDK ainda está abaixo de `1.0.0`, então uma mudança incompatível pode chegar em uma versão
menor. Fixe uma versão exata se isso importa para você.
:::

## 2. Inicialize no service worker de segundo plano {#_2-initialise-in-the-background-service-worker}

O Manifest V3 executa o seu código de segundo plano como um service worker que o navegador suspende
depois de uns trinta segundos de inatividade e reinicia quando precisa. Chame `initBackground` no
nível superior desse arquivo, para que ele rode a cada início.

::: danger Não use `await`
O Chrome não executa um service worker que usa `await` de nível superior. A extensão é instalada, o
segundo plano nunca roda e nada é enviado, sem nenhum erro em lugar algum onde você olharia. É
exatamente por isso que `initBackground` devolve o cliente na hora.
:::

```js
// background.js
import { initBackground } from "@analyticstrend/extension";

const analytics = initBackground({
  writeKey: "wk_your_key_here",
  uninstallTracking: true,
});

analytics.track("extension_started");
```

A partir do `@analyticstrend/extension` 0.6.0, todo lote leva a `version` do seu manifesto, então
[Versões](/pt/guide/versions) funciona sem mais código.

A sua chave de escrita fica na tela Configurações do seu painel. Ela é pública por design e pode ir
dentro da sua extensão sem risco: autoriza escrever eventos e nada mais. Ela não consegue ler os
seus dados.

## 3. Declare as permissões {#_3-declare-the-permissions}

```json
{
  "manifest_version": 3,
  "background": { "service_worker": "background.js", "type": "module" },
  "permissions": ["storage"]
}
```

`storage` é a única permissão de que o SDK precisa: é onde ficam a fila e o identificador anônimo.
Nenhuma entrada `host_permissions` é necessária para chegar ao coletor, porque o próprio coletor
responde a requisições de outras origens. Deixá-la de fora poupa o aviso de instalação de um alerta
de "ler e alterar seus dados", que revisores e usuários notam.

## 4. Registre a partir de um popup ou content script {#_4-track-from-a-popup-or-content-script}

Só o contexto de segundo plano tem a fila durável. Um popup ou content script envia o evento para
lá:

```js
import { trackFromContentScript } from "@analyticstrend/extension";

trackFromContentScript("popup_opened", { source: "toolbar" });
```

Se o segundo plano não estiver rodando naquele momento, o evento é descartado em vez de ir para a
fila, porque um content script não tem onde guardá-lo de forma durável. É a troca certa para uma
página que você não controla, mas significa que os eventos de content scripts são enviados quando
possível, e os do segundo plano não.

## O seu próprio botão de consentimento {#your-own-opt-in-switch}

O Chrome não tem uma opção embutida para análise, então uma extensão que pergunta antes guarda a
resposta ela mesma. Passe-a como `consent` e chame `consentChanged()` quando a pessoa mudar de
ideia:

```js
const analytics = initBackground({
  writeKey: "wk_your_key_here",
  uninstallTracking: true,
  consent: async () => (await chrome.storage.local.get("shareUsage")).shareUsage === true,
});

chrome.storage.onChanged.addListener((changes) => {
  if ("shareUsage" in changes) analytics.consentChanged();
});
```

Enquanto a resposta for não, nada é enviado nem guardado e o link de desinstalação é apagado. A
[referência](/pt/reference/extension-sdk#your-own-consent-switch) tem os detalhes.

## O que acontece quando o service worker é suspenso {#what-happens-when-the-service-worker-is-suspended}

Nada se perde. Os eventos são gravados em `chrome.storage.local` antes de qualquer tentativa de
envio, então um encerramento no meio do envio deixa a fila intacta e o próximo início a esvazia. Os
lotes que o servidor já aceitou nunca são enviados duas vezes.

## Limitar quais extensões podem enviar eventos {#limit-which-extensions-can-send-events}

Depois que estiver funcionando, você pode listar os IDs da sua extensão, para que cópias dela, ou
alguém que reutilize a sua chave de escrita, não contem. Os eventos de content scripts passam pelo
segundo plano, então também levam o ID da sua extensão. Veja
[Limitar quais sites podem enviar eventos](/pt/guide/projects#limit-which-sites-can-send-events).

## Confira {#verify-it}

Carregue a extensão sem empacotar, abra-a e olhe a tela Eventos do seu painel. Os eventos aparecem
na hora na tabela de dados brutos; os totais da Visão geral se atualizam com a consolidação de
hora em hora, então os usuários ativos diários podem atrasar até uma hora em um projeto novinho.
