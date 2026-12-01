---
description: Como registrar seus próprios eventos de um site ou de uma extensão de navegador, com propriedades, e como conferir que eles chegaram.
source: d7b04994bdb792a1
---

# Registrando eventos

Um evento é uma coisa que aconteceu, com um nome e, se você quiser, algumas propriedades: um
cadastro na newsletter, uma receita salva, uma exportação que falhou. As visualizações de página
e, se você ativar, os cliques em links são enviados por você. Todo o resto é uma linha de código.

## O que é enviado sem código {#what-is-sent-without-code}

- **Visualizações de página.** A tag script envia um `page_view` quando a página carrega e a cada
  mudança de caminho. No pacote, `init({ pageViews: "history" })` faz o mesmo; veja
  [aplicações de página única](/pt/guide/install-web#single-page-applications).
- **Cliques em links e downloads**, depois que você os ativa: `outbound_click`, `file_download`,
  `email_click` e `phone_click`. Veja [os eventos de link](/pt/reference/web-sdk#link-events).
- **De onde veio uma visita e em que página ela está**, como propriedades de todo evento. Veja
  [o que é capturado automaticamente](/pt/reference/web-sdk#what-is-captured-automatically).

Em uma extensão, as instalações, os usuários ativos e, com `uninstallTracking: true`, as
desinstalações são contados para você. Tudo o que uma pessoa faz nela cabe a você dar nome.

## Em um site, pelo pacote {#on-a-website-from-the-package}

`init` devolve o cliente. Chame `track` com o nome do evento e um objeto de propriedades, se o
evento tiver alguma:

```js
import { init } from "@analyticstrend/web";

const analytics = init({ writeKey: "wk_your_key_here", pageViews: "history" });

document.querySelector("#newsletter").addEventListener("submit", () => {
  analytics.track("newsletter_signup", { placement: "footer" });
});
```

`track` nunca lança exceção, então pode ficar em qualquer handler sem `try`, e não é preciso fazer
`await`: um nome inválido é informado ao `onError` e descartado. Os eventos entram em uma fila e são
enviados em lotes, e o que sobrar é enviado quando o visitante sai da página.

## Em um site, pela tag script {#on-a-website-from-the-script-tag}

A [tag script](/pt/guide/install-web#without-a-build-step) coloca o mesmo cliente na página como
`window.analyticsTrend`:

```html
<button id="save-recipe">Save this recipe</button>

<script>
  document.getElementById("save-recipe").addEventListener("click", () => {
    window.analyticsTrend?.track("recipe_saved", { category: "dessert" });
  });
</script>
```

O `?.` mantém o botão funcionando quando a tag não carregou, por exemplo com um bloqueador de
conteúdo.

## Em uma extensão de navegador {#in-a-browser-extension}

O background é dono da fila, então registre lá com o cliente que `initBackground` devolve:

```js
// background.js
import { initBackground } from "@analyticstrend/extension";

const analytics = initBackground({ writeKey: "wk_your_key_here", uninstallTracking: true });

chrome.contextMenus.onClicked.addListener((info) => {
  analytics.track("selection_saved", { menu: info.menuItemId });
});
```

Um popup ou um content script envia os eventos para o background com `trackFromContentScript`:

```js
// popup.js
import { trackFromContentScript } from "@analyticstrend/extension";

document.getElementById("export").addEventListener("click", () => {
  trackFromContentScript("export_started", { format: "csv" });
});
```

Se o background não estiver rodando naquele momento, o evento de um content script é descartado
em vez de entrar na fila; veja o [guia do Chrome](/pt/guide/install-chrome#_4-track-from-a-popup-or-content-script).

## Nomes e propriedades {#names-and-properties}

- **Os nomes** são letras minúsculas, dígitos e sublinhados, com até 64 caracteres, como
  `newsletter_signup`. Dê nome ao que aconteceu, no passado quando soar natural.
- **As propriedades** são até 2048 bytes de JSON por evento. Mantenha-as em poucos valores pelos
  quais você vai agrupar, como um plano ou um formato, em vez de texto livre.
- **Nunca dados pessoais**: nada de endereços de e-mail, nomes ou ids do seu próprio sistema.
- **Um nome por ação**, com a parte que varia como propriedade. Um projeto pode ter 200 nomes de
  evento distintos, e um nome montado a partir de um id os esgota em uma hora.

O [guia de nomes](/pt/guide/naming) tem as regras completas, com exemplos de cada uma.

## Conferir que chegou {#check-that-it-arrived}

Abra o relatório **Eventos** do projeto. Todo nome de evento que o projeto recebeu é listado com a
contagem, e os eventos mais recentes aparecem abaixo conforme chegam. Se um evento não está lá, ele
não chegou: procure a requisição para `analyticstrend.com` no painel de rede do navegador, e a opção
`onError` para um nome recusado.

## Depois, transforme em uma meta {#then-make-it-a-goal}

Um evento que importa, como `newsletter_signup`, pode virar uma [meta](/pt/guide/goals), com a taxa
de conversão por origem, página, país e dispositivo, e metas em ordem formam um
[funil](/pt/guide/funnels).
