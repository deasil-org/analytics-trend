---
source: a8d02e8e3e71c25f
---

# Instalar no Webflow

O Webflow só roda código personalizado com um plano de site pago ou um plano de workspace pago,
pelo app ou à mão. Num plano gratuito, nenhum dos dois caminhos funciona. Você precisa da chave de
escrita do seu projeto, na página de instalação dele no AnalyticsTrend.

## Instalar {#install}

**Com o app do AnalyticsTrend.** No Webflow, abra o painel **Apps**, encontre o AnalyticsTrend no
Marketplace e instale. Escolha o site onde adicioná-lo e permita o acesso. O Webflow então leva
você ao AnalyticsTrend:

1. Cole sua chave de escrita e escolha **Adicionar a todas as páginas**. O script vai para o head
   de todas as páginas do site.
2. Publique seu site. O código personalizado só roda no site publicado, e o app nunca publica por
   você, então nada mais que você tenha em rascunho vai ao ar.

O AnalyticsTrend não precisa de login para isso. O acesso que o Webflow dá ao app só fica guardado
até o script ser adicionado, e por uma hora no máximo, e depois é excluído. É por isso que mudar
ou remover o script mais tarde começa de novo pelo app.

**À mão.** Se o Marketplace não encontrar o app, vá em **Site settings → Custom code**, cole isto
em **Head code** com a sua própria chave, salve e publique:

```html
<script
  src="https://cdn.jsdelivr.net/npm/@analyticstrend/web@0.9.0/dist/script.js"
  integrity="sha384-IHJD1pTVx0egmy3kUmvYCynQK4QwU/095nmWv4UZrnroN07OF0hnlRNk2ITpEE74"
  crossorigin="anonymous"
  data-write-key="wk_your_key_here"
  defer
></script>
```

A página de instalação do seu projeto dá a mesma tag com a chave já preenchida. O que significa
carregá-la do jsDelivr, e como hospedar o arquivo você mesmo, está no
[guia para sites](/pt/guide/install-web#without-a-build-step).

## Contar cliques em links e downloads {#count-link-clicks-and-downloads}

Na página do app, abaixo da chave, **Contar cliques em links para outros sites e downloads de
arquivos** fica desligada até você marcá-la. Ela envia `outbound_click` com o nome do outro site
e `file_download` com o nome do arquivo; veja [os eventos de links](/pt/reference/web-sdk#link-events),
e diga isso onde o seu site descreve o que mede. Para ligá-la ou desligá-la depois, abra o app de
novo, escolha **Trocar**, marque ou desmarque, adicione e publique.

Uma tag colocada à mão os liga com `data-outbound-links="true"` e
`data-file-downloads="true"`.

## Deixar você de fora {#leave-yourself-out}

O Designer e a pré-visualização dele não rodam código personalizado, então o seu trabalho de
edição nunca é contado. O seu endereço `webflow.io`, esse sim, roda depois de publicado: para
deixá-lo de fora, indique só o seu próprio domínio no projeto; veja
[Limitar quais sites podem enviar eventos](/pt/guide/projects#limit-which-sites-can-send-events).

Um navegador que envia Global Privacy Control também nunca é contado; veja
[a opção](/pt/reference/web-sdk#global-privacy-control).

## Enviar um evento {#send-an-event}

O script dá a cada página `window.analyticsTrend`. Para contar um clique num botão, dê ao botão
um ID nas **Element settings** dele, como `signup-button`, e adicione isto ao código **Before
`</body>` tag** das configurações da página:

```html
<script>
  document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("signup-button")?.addEventListener("click", () => {
      window.analyticsTrend?.track("signup_click");
    });
  });
</script>
```

Depois crie uma [meta](/pt/guide/goals) com `signup_click`. Nomes de eventos são palavras em
minúsculas unidas por sublinhados; veja [como nomear](/pt/guide/naming).

## Conferir se funciona {#check-it-works}

Abra seu site publicado numa janela anônima e depois a página de instalação do seu projeto no
AnalyticsTrend: assim que a visualização de página chega, a etapa de instalação mostra que está
recebendo eventos. Nada chega enquanto o site não for publicado.

## Atualizar {#update}

Para trocar a chave, ou passar o script para a versão atual, abra de novo o app do AnalyticsTrend
no painel **Apps** do seu site e permita o acesso. A página mostra a chave que o script leva, com
**Trocar** e **Remover**. Escolha **Trocar**, cole a chave e adicione, depois publique.

Uma tag colocada à mão se atualiza trocando-a pela do
[guia para sites](/pt/guide/install-web#without-a-build-step) e publicando.

## Remover {#remove}

Abra de novo o app do AnalyticsTrend no painel **Apps** do seu site, permita o acesso e escolha
**Remover**, depois publique. O resto do seu código personalizado continua como está.

Faça isso antes de desinstalar o app no Webflow, para que o script não fique nas suas páginas sem
ele. Uma tag colocada à mão se remove apagando-a de **Head code** e publicando.
