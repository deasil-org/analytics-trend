---
description: "Adicione o AnalyticsTrend a um site com o SDK web pelo npm ou com uma única tag script, e conte visualizações de página, links, formulários e seus próprios eventos."
source: 35668721e250bf0c
---

# Instalar em um site

Para um site comum: a página de apresentação da sua extensão, a sua documentação, o seu site de
marketing. Se você está instrumentando uma extensão, use o guia do [Chrome](/pt/guide/install-chrome)
ou do [Firefox](/pt/guide/install-firefox).

O SDK é leve: cerca de 4 KB comprimido com gzip como tag script, e menos de 4 KB com `init` e
`track` empacotados a partir do npm.

## 1. Instale o pacote {#_1-install-the-package}

```bash
npm install @analyticstrend/web
```

## 2. Inicialize uma vez {#_2-initialise-once}

```js
import { init } from "@analyticstrend/web";

const analytics = init({ writeKey: "wk_your_key_here", pageViews: "history" });
```

`pageViews: "history"` envia uma visualização de página agora e a cada mudança de caminho, então um
site que faz o roteamento no cliente também conta cada página. Se você já envia `page_view` por
conta própria, deixe essa opção de fora; veja [aplicações de página única](#single-page-applications).

`init` registra os próprios handlers para `pagehide` e para quando a aba fica oculta, então os
eventos na fila são enviados quando alguém sai. Ele também envia, assim que começa, o que tiver
sobrado de uma visita anterior.

Essa é a integração inteira. As origens de tráfego e os caminhos das páginas são registrados para
você: veja [o que é capturado automaticamente](/pt/reference/web-sdk#what-is-captured-automatically),
e `init({ autoCapture: false })` se preferir que não sejam. Navegadores que enviam Global Privacy
Control não são contados; veja [a opção](/pt/reference/web-sdk#global-privacy-control).

## Sem etapa de build {#without-a-build-step}

No WordPress, no Google Tag Manager, no Webflow ou no Ghost, siga o guia da plataforma:
[WordPress](/pt/guide/install-wordpress), [Google Tag Manager](/pt/guide/install-gtm),
[Webflow](/pt/guide/install-webflow) ou [Ghost](/pt/guide/install-ghost). Para Squarespace ou
qualquer outro site em que você não consiga rodar `npm install`, adicione uma única tag a cada
página, no `<head>`:

```html
<script
  src="https://cdn.jsdelivr.net/npm/@analyticstrend/web@0.10.0/dist/script.js"
  integrity="sha384-5QS+miBy7721HtPI3ukijwJsNF84f2N+wFIS2TOgLSsV5l8d45RKicW1EHqDFp4i"
  crossorigin="anonymous"
  data-write-key="wk_your_key_here"
  defer
></script>
```

Ela envia uma visualização de página quando a página carrega e a cada mudança de caminho, incluindo
aplicações de página única, e dá à página `window.analyticsTrend` para registrar os próprios
eventos, como `window.analyticsTrend.track("signup")`. As outras opções são atributos data, entre
elas cliques em links e downloads; veja [a tag script](/pt/reference/web-sdk#the-script-tag).

A versão no endereço é exata de propósito. Uma versão publicada nunca pode mudar, e o valor
`integrity` faz o navegador recusar qualquer coisa que não seja exatamente este arquivo. O unpkg
serve o mesmo caminho como alternativa: `https://unpkg.com/@analyticstrend/web@0.10.0/dist/script.js`.

**O que o jsDelivr vê.** Carregar o arquivo do jsDelivr significa que o navegador de cada
visitante o pede ao jsDelivr, então o jsDelivr vê essa requisição como qualquer CDN veria. Se isso
importar para o seu site, hospede o arquivo você mesmo.

**Hospede você mesmo.** Baixe o arquivo do endereço acima, sirva-o a partir do seu próprio site,
mude `src` para apontar para a sua cópia e mantenha o valor `integrity`. Aí nada mais carrega do
servidor de ninguém.

**A sua Content Security Policy**, se o seu site enviar uma, precisa de `script-src
https://cdn.jsdelivr.net` (ou da sua própria origem, se você hospedar o arquivo) e de `connect-src
https://analyticstrend.com`.

**Não serve para extensões.** O Manifest V3 proíbe código remoto, e uma tag script é código remoto.
Instale o pacote; veja os guias do [Chrome](/pt/guide/install-chrome) e do
[Firefox](/pt/guide/install-firefox).

## Aplicações de página única {#single-page-applications}

`init` roda uma vez por carregamento de documento. Se o seu site faz o roteamento no cliente (React
Router, Vue Router, SvelteKit, qualquer coisa que mude a URL sem recarregar a página inteira),
passar de uma página para outra não dispara absolutamente nada, a menos que você diga, e os seus
números de visualizações de página vão contar só os primeiros carregamentos.

A solução mais simples é `init({ writeKey, pageViews: "history" })`, como no passo 2: o SDK então
envia uma visualização de página a cada mudança de caminho. A tag script faz isso por padrão.

Ou registre você mesmo na mudança de rota e deixe `pageViews` de fora. (Com os dois, nada conta
duas vezes: uma visualização de página para a página que acabou de ser contada não é enviada de
novo.)

```js
// React Router
import { useLocation } from "react-router";

useEffect(() => {
  analytics.track("page_view");
}, [location.pathname]);
```

Esse é, de longe, o jeito mais comum de uma integração web acabar errada sem ninguém perceber,
porque os números parecem plausíveis. Eles só estão contando algo mais estreito do que você
imagina.

Você não precisa passar o caminho. O SDK o lê no momento em que você chama `track`, o que também
permite que ele registre a página *de onde* você veio e monte o relatório de fluxo.

## Armazenamento que se recusa a funcionar {#storage-that-refuses-to-work}

A navegação privada do Safari, um frame de terceiros bloqueado e um site acima da cota de
armazenamento fazem o armazenamento do navegador lançar erros. O SDK passa então a usar uma fila
em memória em vez de falhar: os eventos continuam sendo enviados durante aquela visita, só não
sobrevivem a um recarregamento. O nosso script nunca derruba a sua página.

## Limitar quais sites podem enviar eventos {#limit-which-sites-can-send-events}

Depois que estiver funcionando, você pode listar os domínios autorizados a enviar eventos para este
projeto, para que uma cópia do seu snippet no site de outra pessoa não conte. Veja
[Limitar quais sites podem enviar eventos](/pt/guide/projects#limit-which-sites-can-send-events).

## Confira {#verify-it}

Carregue uma página e confira a tela Eventos do seu painel.
