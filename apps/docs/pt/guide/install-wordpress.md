---
description: "Adicione o AnalyticsTrend ao WordPress com o plugin: o script carrega do seu próprio site, não usa cookies e conta todas as páginas públicas."
source: f49109eb83070557
---

# Instalar no WordPress

O plugin do AnalyticsTrend adiciona o script a todas as páginas públicas do seu site WordPress. O
script vem dentro do plugin e carrega do seu próprio site, então os navegadores dos seus
visitantes não buscam nada de mais ninguém, e ele não grava nenhum cookie. Você precisa da chave
de escrita do seu projeto, na página de instalação dele no AnalyticsTrend.

## Instalar {#install}

**Pelo diretório de plugins.** No WordPress, vá em **Plugins → Adicionar novo plugin**, procure
AnalyticsTrend e escolha **Instalar agora** e **Ativar**. O WordPress procura no
[diretório de plugins do WordPress.org](https://wordpress.org/plugins/).

**À mão.** Se a busca não o encontrar, baixe o zip do plugin na
[versão mais recente](https://github.com/deasil-org/analytics-trend-integrations/releases/latest)
no GitHub. No WordPress, vá em **Plugins → Adicionar novo plugin → Enviar plugin**, escolha o
arquivo e depois **Instalar agora** e **Ativar**.

Depois vá em **Configurações → AnalyticsTrend**, cole sua chave de escrita e salve. Enquanto não
houver uma chave salva, o plugin não adiciona nada.

A mesma página tem mais uma opção: **Contar cliques em links para outros sites e downloads de
arquivos**, desligada até você ligá-la. Ela envia `outbound_click` com o nome do outro site e
`file_download` com o nome do arquivo; veja [os eventos de links](/pt/reference/web-sdk#link-events),
e diga isso onde o seu site descreve o que mede.

## Deixar você de fora {#leave-yourself-out}

**Não contar administradores e editores conectados** vem ligada desde o início, então suas
próprias visitas com o WordPress conectado não são contadas. É também por isso que você confere
numa janela anônima.

Um navegador que envia Global Privacy Control nunca é contado, conectado ou não; veja
[a opção](/pt/reference/web-sdk#global-privacy-control).

## Enviar um evento {#send-an-event}

O script dá a cada página `window.analyticsTrend`. Para contar algo que a página faz, como o
envio de um formulário de newsletter, adicione um bloco **HTML personalizado** a essa página:

```html
<script>
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelector("#newsletter")?.addEventListener("submit", () => {
      window.analyticsTrend?.track("newsletter_join");
    });
  });
</script>
```

Dê ao formulário o id `newsletter` em **Avançado → Âncora HTML** do bloco dele, ou mude o seletor
para que corresponda a ele. Depois crie uma [meta](/pt/guide/goals) com `newsletter_join`. Nomes
de eventos são palavras em minúsculas unidas por sublinhados; veja
[como nomear](/pt/guide/naming).

## Conferir se funciona {#check-it-works}

Abra seu site numa janela anônima e depois a página de instalação do seu projeto no
AnalyticsTrend: assim que a visualização de página chega, a etapa de instalação mostra que está
recebendo eventos. O plugin nunca contata o AnalyticsTrend a partir do seu servidor, então é ali
que se confere.

Um plugin de cache ou de otimização que junta scripts pode quebrar a tag. Se nada chegar, exclua
dele o script do AnalyticsTrend.

## Atualizar {#update}

Cada versão do plugin traz o script atual. Ele se atualiza como qualquer plugin, em **Plugins** ou
pelas atualizações automáticas do WordPress. Uma cópia instalada à mão se atualiza do mesmo jeito
quando o diretório já o lista; até lá, envie o zip mais novo e escolha **Substituir o atual pelo
enviado**.

## Remover {#remove}

Vá em **Plugins**, escolha **Desativar** sob AnalyticsTrend e depois **Excluir**. Excluí-lo também
apaga as configurações dele. Nada fica nas suas páginas.

O plugin sugere um parágrafo para a sua política de privacidade no guia de política de
privacidade do WordPress (**Configurações → Privacidade**). Se você o usou, tire-o também da sua
política.
