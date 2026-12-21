---
description: "Adicione o AnalyticsTrend a um site do Webflow com o app AnalyticsTrend: cole sua chave de escrita e o script vai para todas as páginas, e sai quando você o remove."
source: f2101b1afc5c8bcd
---

# Instalar no Webflow

O app AnalyticsTrend adiciona o script a todas as páginas de um site do Webflow, e o tira de
novo quando você o remove ou desinstala o app. O Webflow só roda o código personalizado de um
app com um plano de site pago ou um plano de workspace pago; com um plano gratuito, o app não
consegue adicioná-lo. Você precisa da chave de escrita do seu projeto, na página de instalação
dele no AnalyticsTrend.

## Instalar {#install}

No Webflow, abra o painel **Apps**, encontre o AnalyticsTrend no Marketplace e instale. Escolha
o site onde adicioná-lo e permita o acesso. O Webflow então envia você ao AnalyticsTrend:

1. Cole sua chave de escrita e escolha **Adicionar a todas as páginas**. O script vai para o
   head de todas as páginas do site.
2. Publique seu site. O código personalizado só roda no site publicado, e o app nunca publica
   por você, então nada mais que você tenha em rascunho entra no ar.

O AnalyticsTrend não precisa de login para isso. O acesso que o Webflow dá ao app fica guardado
criptografado enquanto o script está no seu site, e só é usado quando você abre o app de novo
para alterá-lo ou removê-lo. Ele é excluído quando você escolhe **Remover**, e assim que o
Webflow o encerra, quando você desinstala o app ou revoga o acesso dele.

## Contar cliques em links e downloads {#count-link-clicks-and-downloads}

Na página do app, abaixo da chave, **Contar cliques em links para outros sites e downloads de
arquivos** fica desligada até você marcá-la. Ela envia `outbound_click` com o nome do outro site
e `file_download` com o nome do arquivo; veja [os eventos de links](/pt/reference/web-sdk#link-events),
e diga isso onde o seu site descreve o que mede. Para ligá-la ou desligá-la depois, abra o app de
novo, escolha **Trocar**, marque ou desmarque, adicione e publique.

## Deixar você de fora {#leave-yourself-out}

O Designer e a pré-visualização dele não rodam código personalizado, então o seu trabalho de
edição nunca é contado. O seu endereço `webflow.io`, esse sim, roda depois de publicado: para
deixá-lo de fora, indique só o seu próprio domínio no projeto; veja
[Limitar quais sites podem enviar eventos](/pt/guide/projects#limit-which-sites-can-send-events).

Um navegador que envia Global Privacy Control também nunca é contado; veja
[a opção](/pt/reference/web-sdk#global-privacy-control).

## Contar um cadastro {#send-an-event}

Toda visualização de página é contada, então uma página que só se alcança depois de uma ação
conta essa ação, sem código para adicionar. Para contar os cadastros de um formulário, abra as
configurações dele no Designer, coloque no **Redirect URL** uma página como `/obrigado` e
publique. No AnalyticsTrend, crie uma [meta](/pt/guide/goals) que conte **Uma página**,
`/obrigado`.

Com cliques em links e downloads marcados, uma meta também pode contar `file_download` ou
`outbound_click`, como os downloads da sua tabela de preços.

## Conferir se funciona {#check-it-works}

Abra seu site publicado numa janela anônima e depois a página de instalação do seu projeto no
AnalyticsTrend: assim que a visualização de página chega, a etapa de instalação mostra que está
recebendo eventos. Nada chega enquanto o site não for publicado.

## Atualizar {#update}

Para trocar a chave, ou passar o script para a versão atual, abra o app AnalyticsTrend pelo
painel **Apps** do seu site. A página mostra a chave que o script leva, com **Trocar** e
**Remover**. Escolha **Trocar**, cole a chave e adicione, depois publique.

## Remover {#remove}

Abra o app AnalyticsTrend pelo painel **Apps** do seu site e escolha **Remover**, depois
publique. O resto do seu código personalizado continua como está, e o AnalyticsTrend exclui o
acesso que o Webflow deu a ele.

Desinstalar o app no Webflow também tira o script, na próxima vez que você publicar.
