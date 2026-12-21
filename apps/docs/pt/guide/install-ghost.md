---
description: "Adicione o AnalyticsTrend a um site Ghost pelo Code injection: cole a tag script com sua chave de escrita no cabeçalho do site para contar todas as páginas."
source: 608b10c28c89c22f
---

# Instalar no Ghost

O Ghost adiciona a tag do AnalyticsTrend a todas as páginas do seu site pela injeção de código.
Você precisa da chave de escrita do seu projeto, na página de instalação dele no AnalyticsTrend.

## Instalar {#install}

No Ghost Admin, vá em **Settings → Code injection**, cole isto em **Site header** com a sua
própria chave e salve:

```html
<script
  src="https://cdn.jsdelivr.net/npm/@analyticstrend/web@0.10.0/dist/script.js"
  integrity="sha384-5QS+miBy7721HtPI3ukijwJsNF84f2N+wFIS2TOgLSsV5l8d45RKicW1EHqDFp4i"
  crossorigin="anonymous"
  data-write-key="wk_your_key_here"
  defer
></script>
```

A página de instalação do seu projeto dá a mesma tag com a chave já preenchida. Ela conta todas as
páginas, posts e páginas igualmente. O que significa carregá-la do jsDelivr, e como hospedar o
arquivo você mesmo, está no [guia para sites](/pt/guide/install-web#without-a-build-step).

## Deixar você de fora {#leave-yourself-out}

O Ghost Admin é um app à parte, então trabalhar nele nunca é contado. As suas próprias visitas ao
site são, a não ser que o seu navegador envie Global Privacy Control; veja
[a opção](/pt/reference/web-sdk#global-privacy-control). Uma cópia de staging do site fica de fora
indicando só o seu domínio de verdade no projeto; veja
[Limitar quais sites podem enviar eventos](/pt/guide/projects#limit-which-sites-can-send-events).

## Enviar um evento {#send-an-event}

Quando alguém se cadastra como membro, o Ghost envia um link por e-mail, e quando a pessoa o
segue, o Ghost a traz de volta ao seu site com `?action=signup&success=true` no endereço. Isso
acontece com o cadastro do Portal e com um formulário de cadastro do seu tema, então conta os
membros que entraram de verdade. Adicione isto em **Site footer** em
**Settings → Code injection**:

```html
<script>
  document.addEventListener("DOMContentLoaded", () => {
    const query = new URLSearchParams(location.search);
    if (query.get("action") === "signup" && query.get("success") === "true") {
      window.analyticsTrend?.track("member_signup");
    }
  });
</script>
```

Depois crie uma [meta](/pt/guide/goals) com `member_signup`. Membros que entram de novo voltam com
`action=signin`, então não são contados como novos.

## Conferir se funciona {#check-it-works}

Abra seu site numa janela anônima e depois a página de instalação do seu projeto no
AnalyticsTrend: assim que a visualização de página chega, a etapa de instalação mostra que está
recebendo eventos.

## Atualizar {#update}

A página de instalação do seu projeto sempre dá a tag atual. Para passar a ela, troque por ela a
tag de **Site header** e salve.

## Remover {#remove}

Apague a tag de **Site header**, e o script de cadastro de **Site footer** se você o adicionou, e
salve. Nada fica nas suas páginas.
