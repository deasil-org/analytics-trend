---
description: "Referência do @analyticstrend/web: init, a tag script, o que é capturado automaticamente, links e formulários, aplicativos de página única e Global Privacy Control."
source: 63497657ee244676
---

# Referência do SDK web

`@analyticstrend/web`. Para sites comuns.

Cerca de 4 KB comprimido com gzip como tag script; `init` e `track` ficam abaixo de 4 KB quando o
seu bundler os inclui.

## `init(options)` {#init-options}

Chame uma vez por carregamento de página. Devolve um cliente.

```js
const analytics = init({ writeKey: "wk_..." });
```

| Opção | Tipo | Padrão | Observações |
| --- | --- | --- | --- |
| `writeKey` | `string` | obrigatória | Na tela Configurações do seu painel. Pública por design. |
| `endpoint` | `string` | `https://analyticstrend.com` | Um coletor diferente do próprio AnalyticsTrend. |
| `appVersion` | `string` | nenhum | A versão do seu site, para comparar versões. |
| `onError` | `(error) => void` | nenhum | Só para diagnóstico. Não tem padrão de propósito, porque roda na sua página e não cabe a nós decidir o que aparece no seu console. |
| `autoCapture` | `boolean` | `true` | Registra de onde a visita veio e entre quais páginas ela circula. Veja abaixo. |
| `engagement` | `boolean` | `true` | A partir da 0.6.0. Registra quanto tempo cada página ficou visível, enquanto `autoCapture` estiver ligado. Veja [o tempo visível](#visible-time). |
| `respectGlobalPrivacyControl` | `boolean` | `true` | Um navegador que envia Global Privacy Control não envia nada e não guarda nada. Use `false` só a partir de uma posição jurídica bem pensada. Veja [abaixo](#global-privacy-control). |
| `clearDataOnGlobalPrivacyControl` | `boolean` | `false` | Também apaga um identificador e uma fila guardados antes de o sinal aparecer. Ignorado quando o sinal não é respeitado. |
| `countAutomatedBrowsers` | `boolean` | `false` | A partir da 0.8.0. Conta um navegador controlado por automação, que de outro modo não é contado. Para testes de ponta a ponta que verificam os seus eventos. Veja [navegadores automatizados](#automated-browsers). |
| `pageViews` | `"history"` | nenhum | A partir da 0.5.0. Envia um `page_view` agora e a cada mudança de caminho, incluindo a navegação dentro do app. Deixe de fora se você mesmo envia `page_view`. Veja [aplicações de página única](#single-page-applications). |
| `outboundLinks` | `boolean` | `false` | A partir da 0.5.0. Envia `outbound_click` quando um link para outro site é seguido. Veja [eventos de links](#link-events). |
| `fileDownloads` | `boolean` | `false` | A partir da 0.5.0. Envia `file_download` quando um link para um arquivo é seguido. |
| `contactLinks` | `boolean` | `false` | A partir da 0.5.0. Envia `email_click` ou `phone_click` quando um link de e-mail ou telefone é seguido. |
| `formSubmissions` | `boolean` | `false` | A partir da 0.7.0. Envia `form_submit` quando um formulário é enviado, só com o id ou o nome do formulário. Veja [envios de formulários](#form-submissions). |

Devolve `{ track, flush, enabled }`. `enabled` é false quando nada está sendo contado: o navegador
enviou Global Privacy Control, ou é controlado por automação.

`init` também registra handlers para `pagehide` e para quando a aba fica oculta, e envia, assim que
começa, o que tiver sobrado de uma visita anterior.

## A tag script {#the-script-tag}

`dist/script.js`, para sites sem etapa de build, é o mesmo SDK em um único arquivo. O
[guia de instalação](/pt/guide/install-web#without-a-build-step) tem a tag exata. Ele lê estes
atributos do próprio elemento `<script>`:

| Atributo | Em `analyticsTrendConfig` | Significado |
| --- | --- | --- |
| `data-write-key` | `writeKey` | Obrigatório. Sem ele, o script avisa uma vez no console e não faz nada. |
| `data-endpoint` | `endpoint` | Um coletor diferente do próprio AnalyticsTrend, como `init({ endpoint })`. |
| `data-auto-capture="false"` | `autoCapture` | Como `init({ autoCapture: false })`. |
| `data-engagement="false"` | `engagement` | Como `init({ engagement: false })`. |
| `data-respect-gpc="false"` | `respectGpc` | Como `init({ respectGlobalPrivacyControl: false })`. |
| `data-clear-on-gpc="true"` | `clearOnGpc` | Como `init({ clearDataOnGlobalPrivacyControl: true })`. |
| `data-count-automated="true"` | `countAutomated` | A partir da 0.8.0, como `init({ countAutomatedBrowsers: true })`. |
| `data-page-views` | `pageViews` | A partir da 0.5.0, um `page_view` no carregamento e a cada mudança de caminho, como `init({ pageViews: "history" })`. `"load"` envia um só quando a página carrega, como fazia a 0.4; `"false"` não envia nenhum. |
| `data-outbound-links="true"` | `outboundLinks` | Como `init({ outboundLinks: true })`. |
| `data-file-downloads="true"` | `fileDownloads` | Como `init({ fileDownloads: true })`. |
| `data-contact-links="true"` | `contactLinks` | Como `init({ contactLinks: true })`. |
| `data-form-submissions="true"` | `formSubmissions` | A partir da 0.7.0, como `init({ formSubmissions: true })`. |

O cliente é `window.analyticsTrend`, com os mesmos `track` e `flush` descritos abaixo. Carregado
como `type="module"`, o script não consegue encontrar a própria tag e não inicia nada, então use um
`<script>` comum. Um adicionado depois por um gerenciador de tags funciona, desde que mantenha os
atributos.

Antes da 0.9.0, o cliente era `window.analyticstrend`, que não existe mais. Ao atualizar a tag,
troque o nome em cada chamada das suas páginas.

## Opções a partir de uma variável global da página {#options-from-a-page-global}

A partir da 0.8.0, o script também lê as opções de `window.analyticsTrendConfig`, definida antes de
o script carregar. Serve para uma instalação que não consegue pôr atributos na tag que adiciona,
como o [modelo do Google Tag Manager](/pt/guide/install-gtm). As chaves estão na tabela acima, cada
atributo em camelCase sem `data-`, e os valores são as mesmas strings:

```html
<script>
  window.analyticsTrendConfig = { writeKey: "wk_your_key_here", outboundLinks: "true" };
</script>
```

Um atributo na tag vale mais que a mesma chave na variável global. Um script adicionado depois
de a página carregar também inicia, desde que a variável global lhe dê uma chave de escrita.

## Eventos enviados antes de o script carregar {#events-sent-before-the-script-loads}

A partir da 0.8.0, os eventos adicionados a `window.analyticsTrendQueue` antes de o script
carregar são enviados assim que ele inicia, cada um uma vez e na ordem. O que for adicionado
depois é enviado na hora, então as mesmas linhas funcionam nos dois casos:

```html
<script>
  window.analyticsTrendQueue = window.analyticsTrendQueue || [];
  window.analyticsTrendQueue.push(["signup", { plan: "free" }]);
</script>
```

Cada entrada é `[name, props]`, como `track` recebe.

## Global Privacy Control {#global-privacy-control}

A partir da 0.3.0, um navegador que envia [Global Privacy Control](https://globalprivacycontrol.org)
não é contado: `init` devolve um cliente que não envia nada, não guarda nada e não registra nenhum
listener. O sinal é lido uma vez por carregamento de página.

Os seus números caem na proporção dos visitantes que o enviam. Nenhum relatório consegue mostrar
quantos são, porque mostrar isso significaria coletar dados deles.

Por padrão, um identificador ou uma fila guardados antes de o sinal aparecer ficam no dispositivo,
sem ser enviados. Nenhuma lei de privacidade exige apagá-los, já que o sinal não pede nenhum
tratamento adicional. Use `clearDataOnGlobalPrivacyControl: true` para apagá-los mesmo assim.

```js
const analytics = init({
  writeKey: "wk_...",
  respectGlobalPrivacyControl: true, // the default
  clearDataOnGlobalPrivacyControl: true,
});
```

## Navegadores automatizados {#automated-browsers}

A partir da 0.8.0, um navegador controlado por automação, como Puppeteer, Playwright ou Selenium,
também não é contado: nele `navigator.webdriver` é true, e `init` devolve o mesmo cliente que não
envia nada, não guarda nada e não registra nenhum listener. Um navegador assim é um rastreador
muito mais vezes do que uma pessoa, e um que roda um Chrome de verdade envia um User-Agent comum,
então o coletor não consegue distingui-lo de um visitante. O indicador é lido no navegador e nunca
é enviado.

Um rastreador que esconde o indicador continua sendo contado. Nada mais do navegador é examinado
para encontrá-lo, porque é aí que começa a impressão digital.

Se os seus próprios testes de ponta a ponta verificam os eventos que o seu site envia, conte-os
mesmo assim:

```js
const analytics = init({ writeKey: "wk_...", countAutomatedBrowsers: true });
```

## O que é capturado automaticamente {#what-is-captured-automatically}

A partir da 0.2.0, o SDK anexa algumas propriedades próprias para que os relatórios Origens e
Páginas funcionem sem que você escreva código. Elas levam o prefixo `$` para nunca colidir com uma
propriedade sua.

O coletor acrescenta por conta própria um país (com uma região em alguns países), as famílias de
navegador, sistema operacional e dispositivo, e o idioma principal do navegador, deduzidos da
requisição em vez de enviados pelo SDK: veja
[o que o coletor deduz de cada requisição](/pt/reference/collector-api#what-the-collector-works-out-from-each-request).

| Propriedade | De onde vem |
| --- | --- |
| `$referrer` | o nome de host do site de referência, quando não é o seu próprio site |
| `$utm_source`, `$utm_medium`, `$utm_campaign`, `$utm_content`, `$utm_term` | a URL de chegada |
| `$ref` | o parâmetro `ref`, ou `source` se não houver `ref` |
| `$click_id` | o *nome* de um parâmetro `gclid`, `msclkid` ou `fbclid`, nunca o valor |
| `$path` | o caminho atual, em todo evento |
| `$from_path` | o caminho anterior, só nas visualizações de página |
| `$engaged_ms` | quanto tempo uma página ficou visível, em milissegundos, só em `page_engagement` (a partir da 0.6.0) |

Três coisas que vale saber sobre como isso funciona:

- **Só esses nomes de parâmetros são lidos.** O resto da query string nunca é olhado. Query strings
  costumam levar endereços de e-mail e tokens de redefinição de senha, e uma ferramenta que os
  recolhesse não poderia afirmar com honestidade que não coleta nada sobre quem as pessoas são.
- **A origem é resolvida uma vez por documento.** `document.referrer` não muda quando uma aplicação
  de página única muda de rota, então lê-lo de novo a cada evento creditaria cada mudança de rota
  ao site de onde a visita veio no início.
- **`$from_path` funciona nos dois tipos de site.** Em uma aplicação de página única, o próprio SDK
  lembra o caminho anterior. Em um carregamento completo de página, ele recorre a um referenciador
  da mesma origem, cujo caminho se mantém onde o de outra origem teria sido reduzido a um nome de
  host.

Para desligar tudo isso:

```js
const analytics = init({ writeKey: "wk_...", autoCapture: false });
```

O namespace `$` é reservado. Enviar uma propriedade sua com o prefixo `$` é recusado, para que nada
seu seja confundido com algo que nós capturamos.

## O tempo visível {#visible-time}

A partir da 0.6.0, com a captura automática ligada, o SDK registra quanto tempo uma página ficou
visível. Quando a página é ocultada ou fechada, ou uma aplicação de página única vai para outro
caminho, ele envia um evento `page_engagement` cujo `$engaged_ms` diz quanto tempo a página ficou
visível desde o anterior. O tempo em uma aba em segundo plano não é contado. Menos de um segundo
não é enviado e espera o próximo; um evento diz no máximo 30 minutos, então uma aba deixada aberta
durante a noite não consegue esticar uma visita.

É a partir disso que são calculadas
[a duração da visita e a taxa de rejeição](/pt/guide/reports#visits-bounce-rate-and-visit-duration).
Ele não leva nenhuma identidade além do identificador aleatório que todo evento tem, e não aparece
em nenhum outro lugar dos seus relatórios.

É um novo tipo de coleta **ligado por padrão**, então confira se o seu próprio texto sobre
privacidade cobre quanto tempo as páginas são vistas. Desligue-o sozinho com
`init({ engagement: false })` ou `data-engagement="false"`; `autoCapture: false` o desliga junto
com o resto. O nome `page_engagement` é reservado: um evento seu com esse nome é lido como um
destes.

## Eventos de links {#link-events}

A partir da 0.5.0, três opções registram o que os visitantes seguem nas suas páginas. Cada uma fica
desligada até você ligá-la, porque cada uma é um tipo de coleta que o seu próprio texto sobre
privacidade deveria mencionar antes.

| Opção | Evento | Propriedades |
| --- | --- | --- |
| `outboundLinks` | `outbound_click` | `$host`: o nome de host do outro site, nunca o caminho nem a query |
| `fileDownloads` | `file_download` | `$file`: o nome do arquivo, como `guide.pdf`, e `$host` quando o arquivo está em outro site |
| `contactLinks` | `email_click`, `phone_click` | nenhuma: o endereço de e-mail ou o número de telefone nunca são lidos |

Um download é um link com um atributo `download`, ou um cujo nome termina em uma extensão de
arquivo comum: pdf, zip, rar, 7z, gz, dmg, exe, msi, pkg, apk, doc, docx, xls, xlsx, ppt, pptx, csv,
txt, epub, mp3, wav, mp4, mov ou webm. Um link para o mesmo site, com ou sem `www.`, não é de saída.
Cliques com o botão do meio contam; o clique em si nunca é atrasado nem impedido, e um clique que
sai da página é enviado enquanto a página é descarregada.

Cada evento também leva a página em que aconteceu, `$path`, como todo evento.

Se você ligar uma, diga isso onde descreve o que o seu site mede. Por exemplo:

- *Links de saída:* "Quando você segue um link para outro site, registramos o nome desse site, não
  o endereço da página."
- *Downloads:* "Quando você baixa um arquivo, registramos o nome do arquivo."
- *Links de e-mail e telefone:* "Quando você toca em um link de e-mail ou telefone, registramos que
  você tocou, nunca o endereço nem o número."

## Envios de formulários {#form-submissions}

A partir da 0.7.0, `formSubmissions: true` envia `form_submit` a cada vez que um formulário da
página é enviado. Fica desligado até você ligar, porque é um tipo de coleta que o seu próprio texto
sobre privacidade deveria mencionar antes.

| Opção | Evento | Propriedades |
| --- | --- | --- |
| `formSubmissions` | `form_submit` | `$form`: o `id` do formulário, ou o `name` dele quando não tem id, até 64 caracteres; nenhuma quando não tem nenhum dos dois |

Ele nunca lê um campo, um valor nem o endereço para onde o formulário é enviado. Um formulário que o
navegador recusa como inválido não dispara envio, então não é contado, e o envio nunca é impedido
nem atrasado: um que sai da página é enviado enquanto a página é descarregada. Dê um `id` a cada
formulário que você quiser diferenciar, como `<form id="newsletter">`, e crie uma
[meta](/pt/guide/goals) de `form_submit` em que `$form` seja `newsletter`.

Se você ligar, diga isso onde descreve o que o seu site mede. Por exemplo: "Quando você envia um
formulário, registramos qual formulário foi, nunca o que você digitou."

## `client.track(name, props?)` {#client-track-name-props}

Coloca um evento na fila.

```js
analytics.track("page_view", { path: location.pathname });
```

O nome precisa corresponder a `^[a-z0-9_]{1,64}$`. Um nome inválido é informado por `onError` e
nunca entra na fila.

## `client.flush()` {#client-flush}

Envia tudo o que está na fila. Sempre se resolve, nunca é rejeitada.

Você raramente precisa dela: os handlers de descarregamento cobrem a saída da página, e a fila se
envia sozinha com 50 eventos.

## Aplicações de página única {#single-page-applications}

Uma aplicação de página única muda o endereço sem carregar um documento novo. A partir da 0.5.0,
`init({ pageViews: "history" })` envia um `page_view` quando começa e a cada mudança de caminho, via
`history.pushState`, `history.replaceState` ou os botões de voltar e avançar. Só um caminho novo
conta: uma mudança só na query string ou só no hash é a mesma página, e um roteador que substitui o
endereço inicial por ele mesmo, como a maioria faz ao carregar, não é uma segunda visualização. A
tag script faz isso por padrão.

Sem a opção, registre você mesmo as mudanças de rota, ou os seus números de visualizações de página
vão contar só os primeiros carregamentos. Veja [o guia de instalação](/pt/guide/install-web#single-page-applications).
Com a opção ligada, um `page_view` que você mesmo envia para a página que acabou de ser contada não
é enviado de novo, então um site que já registra as rotas não conta cada página duas vezes.

## Rodar mais de uma instância em uma página {#running-more-than-one-instance-on-a-page}

Suportado. Um gerenciador de tags e um snippet escrito no código podem conviver, e cada chave de
escrita tem a própria fila, então os eventos de um produto nunca são cobrados de outro. A partir da 0.8.0, uma segunda cópia da tag script com a mesma
chave de escrita não inicia nada e deixa o primeiro cliente no lugar, então um site com a tag
colocada à mão que também instala um plugin não é contado duas vezes.

## Armazenamento que se recusa a funcionar {#storage-that-refuses-to-work}

A navegação privada do Safari, um frame de terceiros bloqueado e um site acima da cota fazem o
armazenamento do navegador lançar erros, em alguns casos já no acesso à propriedade, antes de
qualquer leitura. O SDK passa a usar uma fila em memória. Os eventos continuam sendo enviados
durante aquela visita; eles não sobrevivem a um recarregamento. Este script nunca derruba a sua
página.

## Enviar enquanto a página é descarregada {#sending-as-the-page-unloads}

O envio final usa o mecanismo keep-alive do navegador para sobreviver à saída da página. Os
navegadores limitam essas requisições a 64 KB, então uma fila incomumente grande abre mão da
garantia nesse envio em vez de falhar: os eventos continuam na fila e saem no próximo carregamento
de página.

## O que o SDK garante {#what-the-sdk-guarantees}

- **Nada se perde em um recarregamento.** Os eventos são gravados antes de qualquer envio.
- **Nada é enviado duas vezes.** O progresso é registrado depois de cada lote.
- **A fila tem limite** de 500 eventos, descartando os mais antigos primeiro.
- **As novas tentativas se espaçam** 30 segundos depois de uma falha, então um visitante offline não
  faz uma requisição por evento.
